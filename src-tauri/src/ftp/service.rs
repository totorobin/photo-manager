use base64::{engine::general_purpose::STANDARD as B64, Engine};
use regex::Regex;
use futures_lite::AsyncReadExt;
use serde::{Deserialize, Serialize};
use suppaftp::AsyncFtpStream;

use crate::state::FtpCredentials;

use super::client::with_ftp;

// ─── Types ───────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Album {
    pub id: String,
    pub title: String,
    pub info: String,
    pub thumbnail: Option<String>,
    pub thumbnail_thumb: Option<String>,
    pub images: Vec<String>,
    pub image_names: Vec<String>,
    pub image_sizes: Vec<u64>,
    pub thumbs: Vec<Option<String>>,
    pub has_thumbs: bool,
    pub date: Option<String>,
    pub author: Option<String>,
    pub lieu: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InfoMd {
    pub title: String,
    pub date: String,
    pub author: String,
    pub lieu: String,
    pub thumbnail: String,
    pub raw: String,
}

static IMAGE_EXT: &[&str] = &["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg"];

fn is_image(name: &str) -> bool {
    let lower = name.to_lowercase();
    IMAGE_EXT.iter().any(|ext| lower.ends_with(&format!(".{}", ext)))
}

// ─── Info parsing ─────────────────────────────────────────────────────────────

/// Extracts the value of a `- **Key** : value` line.
/// Tolerates `*`/`+` bullets or none, `**Key :**`, and missing bold. Only spaces/tabs
/// are skipped, so an empty value never spills over onto the next line.
fn info_field(src: &str, keys: &str) -> String {
    let pattern = format!(
        r"(?mi)^[ \t]*(?:[-*+][ \t]*)?(?:\*\*)?(?:{keys})[ \t]*(?:\*\*)?[ \t]*:[ \t]*(?:\*\*)?[ \t]*([^\n]*)$"
    );
    Regex::new(&pattern)
        .ok()
        .and_then(|re| re.captures(src))
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string())
        .unwrap_or_default()
}

fn parse_info_md(raw: &str, fallback_title: &str) -> InfoMd {
    // Strip UTF-8 BOM and normalize line endings
    let src = raw
        .trim_start_matches('\u{feff}')
        .replace("\r\n", "\n")
        .replace('\r', "\n");

    let title = Regex::new(r"(?m)^[ \t]*#[ \t]+([^\n]+)$")
        .ok()
        .and_then(|re| re.captures(&src))
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string())
        .filter(|t| !t.is_empty())
        .unwrap_or_else(|| fallback_title.to_string());

    InfoMd {
        title,
        date: info_field(&src, "Date"),
        author: info_field(&src, "Auteur|Author"),
        lieu: info_field(&src, "Lieu"),
        thumbnail: info_field(&src, "thumbnail"),
        raw: raw.to_string(),
    }
}

pub fn serialize_info_md(title: &str, date: &str, author: &str, lieu: &str, thumbnail: &str) -> String {
    format!(
        "# {title}\n\n- **Date** : {date}\n- **Auteur** : {author}\n- **Lieu** : {lieu}\n- **thumbnail** : {thumbnail}\n\n"
    )
}

// ─── FTP helpers ──────────────────────────────────────────────────────────────

async fn download_to_bytes(ftp: &mut AsyncFtpStream, path: &str) -> Result<Vec<u8>, String> {
    let mut stream = ftp
        .retr_as_stream(path)
        .await
        .map_err(|e| format!("FTP download '{}' failed: {e}", path))?;
    let mut buf = Vec::new();
    stream
        .read_to_end(&mut buf)
        .await
        .map_err(|e| format!("FTP download '{}' failed: {e}", path))?;
    ftp.finalize_retr_stream(stream)
        .await
        .map_err(|e| format!("FTP download '{}' failed: {e}", path))?;
    Ok(buf)
}

async fn list_safe(ftp: &mut AsyncFtpStream, path: &str) -> Vec<suppaftp::list::File> {
    list_entries(ftp, path).await.unwrap_or_default()
}

async fn list_entries(ftp: &mut AsyncFtpStream, path: &str) -> Result<Vec<suppaftp::list::File>, String> {
    let lines = ftp
        .list(Some(path))
        .await
        .map_err(|e| format!("FTP list '{}' failed: {e}", path))?;
    Ok(lines
        .into_iter()
        .filter_map(|line| {
            suppaftp::list::File::from_posix_line(&line)
                .or_else(|_| suppaftp::list::File::from_dos_line(&line))
                .ok()
        })
        // Many servers include "." and ".." in LIST output: following them recurses forever.
        .filter(|f| {
            let n = f.name();
            !n.is_empty() && n != "." && n != ".."
        })
        .collect())
}

/// Safety net against symlink loops or pathological trees.
const MAX_ALBUM_DEPTH: usize = 16;

// ─── Recursive album scan ─────────────────────────────────────────────────────

/// Picks the album cover, same rules as the website (photos/api.php):
/// 1. `thumbnail` from _info.md: a photo of the album (`photo.jpg`) or of a
///    sub-album, as a path relative to the album (`sub/dir/photo.jpg`);
/// 2. otherwise the album's first photo;
/// 3. otherwise the first photo of the first sub-album (by name, depth-first) that has one.
/// Returns (thumbnail, thumbnail_thumb) as FTP-relative paths.
fn resolve_thumbnail(
    album_id: &str,
    configured: &str,
    images: &[String],
    image_names: &[String],
    thumbs: &[Option<String>],
    descendants: &[Album],
) -> (Option<String>, Option<String>) {
    let configured = configured.trim().trim_start_matches("./");
    if !configured.is_empty() {
        if let Some(i) = image_names.iter().position(|n| n == configured) {
            return (Some(images[i].clone()), thumbs[i].clone());
        }
        if let Some((dir, file)) = configured.rsplit_once('/') {
            let target = format!("{}/{}", album_id, dir.trim_matches('/'));
            if let Some(sub) = descendants.iter().find(|a| a.id == target) {
                if let Some(j) = sub.image_names.iter().position(|n| n == file) {
                    return (Some(sub.images[j].clone()), sub.thumbs[j].clone());
                }
            }
        }
    }
    if let Some(first) = images.first() {
        return (Some(first.clone()), thumbs[0].clone());
    }
    descendants
        .iter()
        .find(|a| !a.images.is_empty())
        .map(|a| (Some(a.images[0].clone()), a.thumbs[0].clone()))
        .unwrap_or((None, None))
}

pub async fn scan_albums_recursive(
    ftp: &mut AsyncFtpStream,
    dir_path: &str,
    base_path: &str,
    prefix: &str,
    depth: usize,
) -> Result<Vec<Album>, String> {
    if depth > MAX_ALBUM_DEPTH {
        return Ok(Vec::new());
    }
    let entries = list_safe(ftp, dir_path).await;
    // Sorted by name, like PHP's scandir() on the website
    let mut dirs: Vec<_> = entries
        .iter()
        .filter(|e| e.is_directory() && e.name() != "thumbs")
        .collect();
    dirs.sort_by(|a, b| a.name().cmp(b.name()));

    let mut albums = Vec::new();

    for dir in dirs {
        let name = dir.name();
        let album_id = if prefix.is_empty() {
            name.to_string()
        } else {
            format!("{}/{}", prefix, name)
        };
        let album_path = if dir_path == "." {
            name.to_string()
        } else {
            format!("{}/{}", dir_path, name)
        };

        // List files first: tells whether an info file really exists
        let album_listing = list_entries(ftp, &album_path).await;
        let has_file = |n: &str| {
            album_listing
                .as_ref()
                .map(|files| files.iter().any(|f| !f.is_directory() && f.name() == n))
                .unwrap_or(false)
        };
        let (has_info, has_legacy_info) = (has_file("_info.md"), has_file("info.md"));
        let listing_ok = album_listing.is_ok();
        let mut album_files = album_listing.unwrap_or_default();
        album_files.sort_by(|a, b| a.name().cmp(b.name()));

        // Read _info.md (fallback: info.md)
        let default_content =
            format!("# {name}\n\n- **Date** : \n- **Auteur** : \n- **Lieu** : \n- **thumbnail** : \n\n");
        let mut info_raw = None;
        for candidate in ["_info.md", "info.md"] {
            if let Ok(bytes) = download_to_bytes(ftp, &format!("{}/{}", album_path, candidate)).await {
                info_raw = Some(String::from_utf8_lossy(&bytes).into_owned());
                break;
            }
        }
        let info_raw = info_raw.unwrap_or_else(|| {
            default_content.clone()
        });
        // Only create a default _info.md when the listing proves there is none:
        // a transient read error must never overwrite the user's file.
        if listing_ok && !has_info && !has_legacy_info {
            let mut reader = default_content.as_bytes();
            let _ = ftp.put_file(&format!("{}/_info.md", album_path), &mut reader).await;
        }

        let parsed = parse_info_md(&info_raw, name);
        let thumb_files = list_safe(ftp, &format!("{}/thumbs", album_path)).await;
        let thumb_names: std::collections::HashSet<_> = thumb_files.iter().map(|f| f.name().to_string()).collect();
        let has_thumbs = !thumb_files.is_empty();

        let mut images: Vec<String> = Vec::new();
        let mut image_names: Vec<String> = Vec::new();
        let mut image_sizes: Vec<u64> = Vec::new();
        let mut thumbs: Vec<Option<String>> = Vec::new();

        for f in &album_files {
            if !f.is_directory() && is_image(f.name()) {
                // Store FTP-relative path (not HTTP URL)
                images.push(format!("{}/{}", album_id, f.name()));
                image_names.push(f.name().to_string());
                image_sizes.push(f.size() as u64);
                thumbs.push(if has_thumbs && thumb_names.contains(f.name()) {
                    Some(format!("{}/thumbs/{}", album_id, f.name()))
                } else {
                    None
                });
            }
        }

        // Sub-albums are scanned first: the thumbnail may come from one of them
        let sub = Box::pin(scan_albums_recursive(ftp, &album_path, base_path, &album_id, depth + 1)).await?;

        let (thumbnail, thumbnail_thumb) =
            resolve_thumbnail(&album_id, &parsed.thumbnail, &images, &image_names, &thumbs, &sub);

        albums.push(Album {
            id: album_id.clone(),
            title: parsed.title,
            info: info_raw,
            thumbnail,
            thumbnail_thumb,
            images,
            image_names,
            image_sizes,
            thumbs,
            has_thumbs,
            date: if parsed.date.is_empty() { None } else { Some(parsed.date) },
            author: if parsed.author.is_empty() { None } else { Some(parsed.author) },
            lieu: if parsed.lieu.is_empty() { None } else { Some(parsed.lieu) },
        });
        albums.extend(sub);
    }

    Ok(albums)
}

// ─── Public service functions ─────────────────────────────────────────────────

pub async fn list_albums(creds: &FtpCredentials) -> Result<Vec<Album>, String> {
    with_ftp(creds, |ftp| {
        Box::pin(async move {
            scan_albums_recursive(ftp, ".", "", "", 0).await
        })
    })
    .await
}

pub async fn get_info(creds: &FtpCredentials, album_id: &str) -> Result<InfoMd, String> {
    let album_id = album_id.to_string();
    with_ftp(creds, move |ftp| {
        let album_id = album_id.clone();
        Box::pin(async move {
            let raw = {
                match download_to_bytes(ftp, &format!("{}/_info.md", album_id)).await {
                    Ok(b) => String::from_utf8_lossy(&b).into_owned(),
                    Err(_) => match download_to_bytes(ftp, &format!("{}/info.md", album_id)).await {
                        Ok(b) => String::from_utf8_lossy(&b).into_owned(),
                        Err(_) => {
                            let name = album_id.split('/').last().unwrap_or(&album_id).to_string();
                            format!("# {name}\n\n- **Date** : \n- **Auteur** : \n- **Lieu** : \n- **thumbnail** : \n\n")
                        }
                    },
                }
            };
            let name = album_id.split('/').last().unwrap_or(&album_id).to_string();
            Ok(parse_info_md(&raw, &name))
        })
    })
    .await
}

pub async fn save_info(
    creds: &FtpCredentials,
    album_id: &str,
    title: &str,
    date: &str,
    author: &str,
    lieu: &str,
    thumbnail: &str,
) -> Result<(), String> {
    let content = serialize_info_md(title, date, author, lieu, thumbnail);
    let path = format!("{}/_info.md", album_id);
    let content_clone = content.clone();
    with_ftp(creds, move |ftp| {
        let path = path.clone();
        let content = content_clone.clone();
        Box::pin(async move {
            let mut reader = content.as_bytes();
            ftp.put_file(&path, &mut reader)
                .await
                .map(|_| ())
                .map_err(|e| format!("FTP upload info failed: {e}"))
        })
    })
    .await
}

pub async fn upload_photo(
    creds: &FtpCredentials,
    album_id: &str,
    filename: &str,
    data: Vec<u8>,
) -> Result<String, String> {
    let path = format!("{}/{}", album_id, filename);
    let ftp_path = format!("{}/{}", album_id, filename);
    let expected = data.len() as u64;
    with_ftp(creds, move |ftp| {
        let path = path.clone();
        let data = data.clone();
        Box::pin(async move {
            let mut reader = data.as_slice();
            let copied = ftp
                .put_file(&path, &mut reader)
                .await
                .map_err(|e| format!("FTP upload failed: {e}"))?;
            // The server must report the size that was sent, otherwise the file is incomplete
            let stored = ftp
                .size(path.as_str())
                .await
                .map_err(|e| format!("FTP size check failed: {e}"))?;
            eprintln!("[upload] {path}: {expected} bytes sent, {copied} copied, {stored} stored");
            if copied as u64 != expected || stored as u64 != expected {
                return Err(format!(
                    "FTP upload incomplete for {path}: {expected} bytes sent, {copied} copied, {stored} stored"
                ));
            }
            Ok(())
        })
    })
    .await?;
    Ok(ftp_path)
}

/// Content type served for a photo, from its extension (case-insensitive).
fn mime_for(ext: &str) -> &'static str {
    match ext.to_lowercase().as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        "svg" => "image/svg+xml",
        _ => "application/octet-stream",
    }
}

pub async fn read_photo(creds: &FtpCredentials, ftp_path: &str) -> Result<String, String> {
    let mime = mime_for(ftp_path.rsplit('.').next().unwrap_or("jpg"));

    let ftp_path_clone = ftp_path.to_string();
    let bytes = with_ftp(creds, move |ftp| {
        let path = ftp_path_clone.clone();
        Box::pin(async move {
            download_to_bytes(ftp, &path).await
        })
    })
    .await?;

    let encoded = B64.encode(&bytes);
    Ok(format!("data:{};base64,{}", mime, encoded))
}

pub async fn delete_photo(
    creds: &FtpCredentials,
    album_id: &str,
    filename: &str,
) -> Result<(), String> {
    let path = format!("{}/{}", album_id, filename);
    with_ftp(creds, move |ftp| {
        let path = path.clone();
        Box::pin(async move {
            ftp.rm(&path)
                .await
                .map_err(|e| format!("FTP delete failed: {e}"))
        })
    })
    .await
}

/// Removes an album folder with everything in it: photos, thumbs, _info.md and sub-albums.
pub async fn delete_album(creds: &FtpCredentials, album_id: &str) -> Result<(), String> {
    check_album_path(album_id)?;
    let album_id = album_id.to_string();
    with_ftp(creds, move |ftp| {
        let album_id = album_id.clone();
        Box::pin(async move { remove_tree(ftp, &album_id, 0).await })
    })
    .await
}

/// Refuses any path that is not a plain album id: removing the root would delete every album.
fn check_album_path(album_id: &str) -> Result<(), String> {
    let plain = album_id
        .split('/')
        .all(|part| !part.is_empty() && part != "." && part != "..");
    if plain {
        Ok(())
    } else {
        Err(format!("Invalid album id: '{album_id}'"))
    }
}

/// FTP only removes empty folders, so each folder is emptied before it is removed.
async fn remove_tree(ftp: &mut AsyncFtpStream, path: &str, depth: usize) -> Result<(), String> {
    if depth > MAX_ALBUM_DEPTH {
        return Err(format!("FTP delete '{}': folders nested too deeply", path));
    }
    for entry in list_entries(ftp, path).await? {
        let child = format!("{}/{}", path, entry.name());
        if entry.is_directory() {
            Box::pin(remove_tree(ftp, &child, depth + 1)).await?;
        } else {
            ftp.rm(&child)
                .await
                .map_err(|e| format!("FTP delete '{}' failed: {e}", child))?;
        }
    }
    ftp.rmdir(path)
        .await
        .map_err(|e| format!("FTP delete folder '{}' failed: {e}", path))
}

/// Id of a new album: `parent/name`, or `name` at the root.
fn new_album_id(parent_id: Option<&str>, name: &str) -> String {
    match parent_id {
        Some(p) if !p.is_empty() => format!("{}/{}", p, name),
        _ => name.to_string(),
    }
}

pub async fn create_album(
    creds: &FtpCredentials,
    parent_id: Option<&str>,
    name: &str,
    title: &str,
) -> Result<String, String> {
    let album_id = new_album_id(parent_id, name);
    let content = serialize_info_md(title, "", "", "", "");
    let info_path = format!("{}/_info.md", album_id);
    let album_id_clone = album_id.clone();

    with_ftp(creds, move |ftp| {
        let album_id = album_id_clone.clone();
        let info_path = info_path.clone();
        let content = content.clone();
        Box::pin(async move {
            // mkdir may fail if dir exists — ignore that error
            let _ = ftp.mkdir(&album_id).await;
            let mut reader = content.as_bytes();
            ftp.put_file(&info_path, &mut reader)
                .await
                .map_err(|e| format!("FTP create album info failed: {e}"))?;
            Ok(album_id)
        })
    })
    .await
}

pub async fn test_connection(creds: &FtpCredentials) -> Result<(), String> {
    with_ftp(creds, |ftp| {
        Box::pin(async move {
            // list root to verify connection works
            ftp.list(None).await.map_err(|e| format!("FTP list failed: {e}"))?;
            Ok(())
        })
    })
    .await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_standard_format() {
        let raw = "# Mon album\r\n\r\n- **Date** : 20 Juin 2020\r\n- **Auteur** : Bob\r\n- **Lieu** : Paris\r\n- **thumbnail** : a.jpg\r\n";
        let i = parse_info_md(raw, "x");
        assert_eq!(i.title, "Mon album");
        assert_eq!(i.date, "20 Juin 2020");
        assert_eq!(i.author, "Bob");
        assert_eq!(i.lieu, "Paris");
        assert_eq!(i.thumbnail, "a.jpg");
    }

    #[test]
    fn empty_value_does_not_spill_to_next_line() {
        let raw = "# T\n\n- **Date** : \n- **Auteur** : Bob\n- **Lieu** :\n- **thumbnail** : \n";
        let i = parse_info_md(raw, "x");
        assert_eq!(i.date, "");
        assert_eq!(i.author, "Bob");
        assert_eq!(i.lieu, "");
        assert_eq!(i.thumbnail, "");
    }

    #[test]
    fn tolerates_variants() {
        let raw = "\u{feff}# T\n* **Date :** 2021\n**Auteur**: Alice\n- Lieu : Lyon\n";
        let i = parse_info_md(raw, "x");
        assert_eq!(i.title, "T");
        assert_eq!(i.date, "2021");
        assert_eq!(i.author, "Alice");
        assert_eq!(i.lieu, "Lyon");
    }

    #[test]
    fn roundtrip_serialize() {
        let i = parse_info_md(&serialize_info_md("T", "d", "a", "l", "t.jpg"), "x");
        assert_eq!((i.title, i.date, i.author, i.lieu, i.thumbnail),
                   ("T".into(), "d".into(), "a".into(), "l".into(), "t.jpg".into()));
    }

    fn album(id: &str, names: &[&str], with_thumbs: bool) -> Album {
        Album {
            id: id.into(),
            title: id.into(),
            info: String::new(),
            thumbnail: None,
            thumbnail_thumb: None,
            images: names.iter().map(|n| format!("{id}/{n}")).collect(),
            image_names: names.iter().map(|n| n.to_string()).collect(),
            image_sizes: vec![0; names.len()],
            thumbs: names
                .iter()
                .map(|n| with_thumbs.then(|| format!("{id}/thumbs/{n}")))
                .collect(),
            has_thumbs: with_thumbs,
            date: None,
            author: None,
            lieu: None,
        }
    }

    fn resolve(a: &Album, configured: &str, subs: &[Album]) -> (Option<String>, Option<String>) {
        resolve_thumbnail(&a.id, configured, &a.images, &a.image_names, &a.thumbs, subs)
    }

    #[test]
    fn thumbnail_rules() {
        let a = album("A", &["1.jpg", "2.jpg"], false);
        let empty = album("E", &[], false);
        let subs = vec![album("E/s1", &[], false), album("E/s1/deep", &["d.jpg"], true), album("E/s2", &["x.jpg"], true)];

        // configured photo of the album
        assert_eq!(resolve(&a, "2.jpg", &[]).0.as_deref(), Some("A/2.jpg"));
        // unknown → first photo
        assert_eq!(resolve(&a, "nope.jpg", &[]).0.as_deref(), Some("A/1.jpg"));
        // empty album → first photo of first sub-album having one (depth-first)
        assert_eq!(resolve(&empty, "", &subs), (Some("E/s1/deep/d.jpg".into()), Some("E/s1/deep/thumbs/d.jpg".into())));
        // configured relative path into a sub-album
        assert_eq!(resolve(&empty, "s2/x.jpg", &subs).0.as_deref(), Some("E/s2/x.jpg"));
        assert_eq!(resolve(&empty, "s1/deep/d.jpg", &subs).0.as_deref(), Some("E/s1/deep/d.jpg"));
        // nothing at all
        assert_eq!(resolve(&empty, "", &[]), (None, None));
    }

    #[test]
    fn falls_back_to_folder_name() {
        assert_eq!(parse_info_md("- **Date** : 2020\n", "dossier").title, "dossier");
    }
}

#[cfg(test)]
mod pure_tests {
    use super::*;

    #[test]
    fn mime_follows_the_extension_whatever_its_case() {
        assert_eq!(mime_for("jpg"), "image/jpeg");
        assert_eq!(mime_for("JPEG"), "image/jpeg");
        assert_eq!(mime_for("Png"), "image/png");
        assert_eq!(mime_for("gif"), "image/gif");
        assert_eq!(mime_for("webp"), "image/webp");
        assert_eq!(mime_for("bmp"), "image/bmp");
        assert_eq!(mime_for("svg"), "image/svg+xml");
    }

    #[test]
    fn unknown_extension_is_served_as_binary() {
        assert_eq!(mime_for("tiff"), "application/octet-stream");
        assert_eq!(mime_for(""), "application/octet-stream");
    }

    #[test]
    fn new_album_is_at_the_root_or_under_its_parent() {
        assert_eq!(new_album_id(None, "vacances"), "vacances");
        assert_eq!(new_album_id(Some(""), "vacances"), "vacances");
        assert_eq!(new_album_id(Some("2024"), "vacances"), "2024/vacances");
        assert_eq!(new_album_id(Some("2024/ete"), "plage"), "2024/ete/plage");
    }

    #[test]
    fn only_image_files_are_photos() {
        assert!(is_image("photo.jpg"));
        assert!(is_image("PHOTO.JPEG"));
        assert!(is_image("scan.v2.png"));
        assert!(!is_image("_info.md"));
        assert!(!is_image("notes.txt"));
        assert!(!is_image("jpg"));
        assert!(!is_image("photo.jpg.txt"));
    }

    #[test]
    fn info_fields_accept_the_variants_written_by_hand() {
        let raw = "# Titre\n* **Date :** 2020\n+ Auteur: Bob\n-  **Lieu** :   \n";
        let info = parse_info_md(raw, "dossier");
        assert_eq!(info.title, "Titre");
        assert_eq!(info.date, "2020");
        assert_eq!(info.author, "Bob");
        assert_eq!(info.lieu, "");
    }

    #[test]
    fn a_utf8_bom_and_crlf_do_not_break_the_title() {
        let info = parse_info_md("\u{feff}# Été\r\n- **Date** : 1\r\n", "x");
        assert_eq!(info.title, "Été");
        assert_eq!(info.date, "1");
    }

    #[test]
    fn info_file_round_trips_special_characters() {
        let raw = serialize_info_md("Noël à Lyon", "24 déc.", "Zoé", "Côte d'Or", "a b.jpg");
        let info = parse_info_md(&raw, "x");
        assert_eq!(info.title, "Noël à Lyon");
        assert_eq!(info.date, "24 déc.");
        assert_eq!(info.author, "Zoé");
        assert_eq!(info.lieu, "Côte d'Or");
        assert_eq!(info.thumbnail, "a b.jpg");
    }

    #[test]
    fn cover_is_the_first_photo_when_none_is_configured() {
        let images = vec!["a/1.jpg".to_string(), "a/2.jpg".to_string()];
        let names = vec!["1.jpg".to_string(), "2.jpg".to_string()];
        let thumbs = vec![None, Some("a/thumbs/2.jpg".to_string())];
        let (cover, cover_thumb) = resolve_thumbnail("a", "", &images, &names, &thumbs, &[]);
        assert_eq!(cover.as_deref(), Some("a/1.jpg"));
        assert_eq!(cover_thumb, None);
    }

    #[test]
    fn an_album_without_photos_has_no_cover() {
        let (cover, cover_thumb) = resolve_thumbnail("a", "missing.jpg", &[], &[], &[], &[]);
        assert_eq!(cover, None);
        assert_eq!(cover_thumb, None);
    }

    #[test]
    fn only_plain_album_paths_can_be_deleted() {
        assert!(check_album_path("demo_1").is_ok());
        assert!(check_album_path("demo_1/voyage").is_ok());
        // Anything else could reach the root or leave the photos folder
        for bad in ["", "/", "a/", "/a", "a//b", ".", "./a", "a/..", "../a"] {
            assert!(check_album_path(bad).is_err(), "accepted '{bad}'");
        }
    }
}

