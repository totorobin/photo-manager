//! Tests against the FTP test server (docker/ftp: ProFTPD seeded with the demo albums).
//!
//! They run only when `FTP_TEST_HOST` is set (the CI `rust` job starts the server).
//! `FTP_TEST_PORT` (default 2121) and `FTP_TEST_PASSWORD` (default `ftppass`) override the
//! defaults of the container. Without `FTP_TEST_HOST`, each test prints a message and passes.
//!
//! The tests share the files of the server, so they run one at a time. They use one
//! runtime only: the FTP connections kept in the pool belong to the runtime that opened them.

use std::sync::{LazyLock, Mutex, MutexGuard};

use base64::{engine::general_purpose::STANDARD as B64, Engine};
use tokio::runtime::Runtime;

use super::client::{open_ftp, reset_pool};
use super::service;
use crate::state::FtpCredentials;

static RUNTIME: LazyLock<Runtime> = LazyLock::new(|| Runtime::new().expect("tokio runtime"));
static SERIAL: Mutex<()> = Mutex::new(());

/// Same 1x1 PNG as the seed data of the FTP server.
const PIXEL_PNG: &str =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";

/// Credentials of the test server, or None when it is not configured.
fn server() -> Option<FtpCredentials> {
    let Ok(host) = std::env::var("FTP_TEST_HOST") else {
        eprintln!("skipped: FTP_TEST_HOST is not set");
        return None;
    };
    Some(FtpCredentials {
        host,
        port: std::env::var("FTP_TEST_PORT")
            .ok()
            .and_then(|p| p.parse().ok())
            .unwrap_or(2121),
        user: "www-data".to_string(),
        password: std::env::var("FTP_TEST_PASSWORD").unwrap_or_else(|_| "ftppass".to_string()),
        root: "/var/www/html/photos".to_string(),
    })
}

/// Held for the whole test: the tests change the same files.
fn serial() -> MutexGuard<'static, ()> {
    SERIAL.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

#[test]
fn connects_with_the_seed_credentials() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    RUNTIME.block_on(async {
        let mut ftp = open_ftp(&creds).await.expect("connection");
        let _ = ftp.quit().await;
    });
}

#[test]
fn refuses_a_wrong_password() {
    let Some(mut creds) = server() else { return };
    creds.password = "mauvais".to_string();
    let _guard = serial();
    let err = RUNTIME.block_on(service::test_connection(&creds)).unwrap_err();
    assert!(err.contains("FTP login failed"), "{err}");
}

#[test]
fn refuses_a_root_that_does_not_exist() {
    let Some(mut creds) = server() else { return };
    creds.root = "/dossier/inexistant".to_string();
    let _guard = serial();
    let err = RUNTIME.block_on(service::test_connection(&creds)).unwrap_err();
    assert!(err.contains("chdir to root"), "{err}");
}

#[test]
fn reports_an_unreachable_server() {
    let Some(mut creds) = server() else { return };
    // Port 1 is never open: the connection is refused at once
    creds.port = 1;
    let _guard = serial();
    let err = RUNTIME.block_on(service::test_connection(&creds)).unwrap_err();
    assert!(err.contains("FTP connect failed"), "{err}");
}

#[test]
fn lists_the_seeded_albums_with_their_photos() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    let albums = RUNTIME.block_on(service::list_albums(&creds)).expect("list");

    let ids: Vec<&str> = albums.iter().map(|a| a.id.as_str()).collect();
    for expected in ["demo_1", "demo_1/voyage", "demo_2"] {
        assert!(ids.contains(&expected), "missing {expected} in {ids:?}");
    }

    let demo = albums.iter().find(|a| a.id == "demo_1").expect("demo_1");
    assert_eq!(demo.title, "Demo 1");
    assert_eq!(demo.date.as_deref(), Some("20 Juin 2020"));
    assert_eq!(demo.lieu.as_deref(), Some("Paris"));
    assert_eq!(demo.image_names, vec!["photo-1.png", "photo-2.png"]);
    // The cover is the thumbnail named in _info.md
    assert_eq!(demo.thumbnail.as_deref(), Some("demo_1/photo-1.png"));
    // Photos of the sub-album belong to the sub-album only
    assert!(demo.images.iter().all(|p| !p.contains("voyage")));

    let voyage = albums.iter().find(|a| a.id == "demo_1/voyage").expect("voyage");
    assert_eq!(voyage.title, "Voyage");
    assert_eq!(voyage.images, vec!["demo_1/voyage/photo-3.png"]);
}

#[test]
fn reads_the_info_of_an_album() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    let info = RUNTIME
        .block_on(service::get_info(&creds, "demo_1"))
        .expect("info");
    assert_eq!(info.title, "Demo 1");
    assert_eq!(info.author, "Bob");
    assert_eq!(info.thumbnail, "photo-1.png");
    assert!(info.raw.contains("# Demo 1"));
}

#[test]
fn an_album_without_info_file_gets_a_default_info() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    // Nothing is written for a read: the default is only returned
    let info = RUNTIME
        .block_on(service::get_info(&creds, "it-absent"))
        .expect("info");
    assert_eq!(info.title, "it-absent");
    assert_eq!(info.date, "");
}

#[test]
fn creates_an_album_and_saves_its_info() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    RUNTIME.block_on(async {
        let id = service::create_album(&creds, None, "it-album", "Intégration")
            .await
            .expect("create");
        assert_eq!(id, "it-album");

        let info = service::get_info(&creds, &id).await.expect("info");
        assert_eq!(info.title, "Intégration");

        service::save_info(&creds, &id, "Intégration", "1 janvier 2026", "Alice", "Lyon", "")
            .await
            .expect("save");
        let info = service::get_info(&creds, &id).await.expect("info after save");
        assert_eq!(info.date, "1 janvier 2026");
        assert_eq!(info.author, "Alice");
        assert_eq!(info.lieu, "Lyon");
    });
}

#[test]
fn creates_a_sub_album_under_its_parent() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    let id = RUNTIME
        .block_on(service::create_album(&creds, Some("demo_2"), "it-sub", "Sous-album"))
        .expect("create");
    assert_eq!(id, "demo_2/it-sub");
}

#[test]
fn deletes_an_album_with_its_photos_thumbs_and_sub_albums() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    RUNTIME.block_on(async {
        service::create_album(&creds, None, "it-doomed", "À supprimer")
            .await
            .expect("album");
        service::create_album(&creds, Some("it-doomed"), "thumbs", "miniatures")
            .await
            .expect("thumbs folder");
        service::create_album(&creds, Some("it-doomed"), "sub", "Sous-album")
            .await
            .expect("sub-album");
        for folder in ["it-doomed", "it-doomed/thumbs", "it-doomed/sub"] {
            service::upload_photo(&creds, folder, "it.png", B64.decode(PIXEL_PNG).expect("test image"))
                .await
                .expect("photo");
        }

        service::delete_album(&creds, "it-doomed").await.expect("delete");

        let albums = service::list_albums(&creds).await.expect("list");
        assert!(albums.iter().all(|a| !a.id.starts_with("it-doomed")));
    });
}

#[test]
fn uploads_reads_lists_and_deletes_a_photo() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    RUNTIME.block_on(async {
        // Idempotent: the folder exists whatever the order of the tests
        service::create_album(&creds, None, "it-album", "Intégration")
            .await
            .expect("album");
        let png = B64.decode(PIXEL_PNG).expect("test image");
        let path = service::upload_photo(&creds, "it-album", "it.png", png.clone())
            .await
            .expect("upload");
        assert_eq!(path, "it-album/it.png");

        // The stored file has the uploaded size: an empty file is what the 0 KB bug produced
        let albums = service::list_albums(&creds).await.expect("list");
        let album = albums.iter().find(|a| a.id == "it-album").expect("it-album");
        let index = album
            .image_names
            .iter()
            .position(|n| n == "it.png")
            .expect("photo listed");
        assert_eq!(album.image_sizes[index], png.len() as u64);

        let data_url = service::read_photo(&creds, "it-album/it.png")
            .await
            .expect("read");
        assert!(data_url.starts_with("data:image/png;base64,"), "{data_url}");
        let decoded = B64
            .decode(data_url.trim_start_matches("data:image/png;base64,"))
            .expect("base64");
        assert_eq!(decoded, png);

        service::delete_photo(&creds, "it-album", "it.png")
            .await
            .expect("delete");
        assert!(service::read_photo(&creds, "it-album/it.png").await.is_err());
    });
}

#[test]
fn deleting_a_missing_photo_fails() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    let err = RUNTIME
        .block_on(service::delete_photo(&creds, "it-album", "absente.png"))
        .unwrap_err();
    assert!(err.contains("FTP delete failed"), "{err}");
}

#[test]
fn thumbnails_are_listed_next_to_their_photo() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    RUNTIME.block_on(async {
        service::create_album(&creds, None, "it-album", "Intégration")
            .await
            .expect("album");
        // The thumbs folder must exist before a file can be stored in it
        service::create_album(&creds, Some("it-album"), "thumbs", "miniatures")
            .await
            .expect("thumbs folder");
        let png = B64.decode(PIXEL_PNG).expect("test image");
        service::upload_photo(&creds, "it-album/thumbs", "it.png", png)
            .await
            .expect("thumbnail");
        service::upload_photo(
            &creds,
            "it-album",
            "it.png",
            B64.decode(PIXEL_PNG).expect("test image"),
        )
        .await
        .expect("photo");

        let albums = service::list_albums(&creds).await.expect("list");
        let album = albums.iter().find(|a| a.id == "it-album").expect("it-album");
        assert!(album.has_thumbs);
        let index = album
            .image_names
            .iter()
            .position(|n| n == "it.png")
            .expect("photo listed");
        assert_eq!(
            album.thumbs[index].as_deref(),
            Some("it-album/thumbs/it.png")
        );
        // The thumbs folder is not an album of its own
        assert!(albums.iter().all(|a| a.id != "it-album/thumbs"));

        service::delete_photo(&creds, "it-album/thumbs", "it.png")
            .await
            .expect("delete thumbnail");
        service::delete_photo(&creds, "it-album", "it.png")
            .await
            .expect("delete photo");
    });
}

#[test]
fn a_scan_recreates_a_missing_info_file() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    RUNTIME.block_on(async {
        service::create_album(&creds, None, "it-bare", "Bare")
            .await
            .expect("create");
        service::delete_photo(&creds, "it-bare", "_info.md")
            .await
            .expect("remove the info file");

        // Listing the albums writes the default _info.md back
        service::list_albums(&creds).await.expect("list");
        service::delete_photo(&creds, "it-bare", "_info.md")
            .await
            .expect("the scan should have recreated _info.md");
    });
}

#[test]
fn pool_connections_are_reused_between_calls() {
    let Some(creds) = server() else { return };
    let _guard = serial();
    RUNTIME.block_on(async {
        reset_pool().await;
        for _ in 0..3 {
            service::test_connection(&creds).await.expect("connection");
        }
    });
}
