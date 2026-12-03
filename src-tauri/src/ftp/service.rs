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

fn parse_info_md(raw: &str, fallback_title: &str) -> InfoMd {
    // Normalize line endings
    let src = raw.replace("\r\n", "\n").replace('\r', "\n");

    let title = Regex::new(r"(?m)^#\s+(.+)$")
        .ok()
        .and_then(|re| re.captures(&src))
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string())
        .unwrap_or_else(|| fallback_title.to_string());

    let date = Regex::new(r"(?mi)^-\s*\*\*Date\*\*\s*:\s*([^\n]+)$")
        .ok()
        .and_then(|re| re.captures(&src))
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string())
        .unwrap_or_default();

    let author = Regex::new(r"(?mi)^-\s*\*\*Auteur\*\*\s*:\s*([^\n]+)$")
        .ok()
        .and_then(|re| re.captures(&src))
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string())
        .unwrap_or_default();

    let lieu = Regex::new(r"(?mi)^-\s*\*\*Lieu\*\*\s*:\s*([^\n]+)$")
        .ok()
        .and_then(|re| re.captures(&src))
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string())
        .unwrap_or_default();

    let thumbnail = Regex::new(r"(?mi)^-\s*\*\*thumbnail\*\*\s*:\s*([^\n]*)$")
        .ok()
        .and_then(|re| re.captures(&src))
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string())
        .unwrap_or_default();

    InfoMd {
        title,
        date,
        author,
        lieu,
        thumbnail,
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
    ftp.list(Some(path)).await
        .unwrap_or_default()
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
        .collect()
}

/// Safety net against symlink loops or pathological trees.
const MAX_ALBUM_DEPTH: usize = 16;

// ─── Recursive album scan ─────────────────────────────────────────────────────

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
    let dirs: Vec<_> = entries
        .iter()
        .filter(|e| e.is_directory() && e.name() != "thumbs")
        .collect();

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

        // Read _info.md
        let info_raw = {
            let primary = download_to_bytes(ftp, &format!("{}/_info.md", album_path)).await;
            match primary {
                Ok(bytes) => String::from_utf8_lossy(&bytes).into_owned(),
                Err(_) => {
                    match download_to_bytes(ftp, &format!("{}/info.md", album_path)).await {
                        Ok(bytes) => String::from_utf8_lossy(&bytes).into_owned(),
                        Err(_) => {
                            // Create default _info.md
                            let default_content = format!(
                                "# {name}\n\n- **Date** : \n- **Auteur** : \n- **Lieu** : \n- **thumbnail** : \n\n"
                            );
                            let mut reader = default_content.as_bytes();
                            let _ = ftp.put_file(&format!("{}/_info.md", album_path), &mut reader).await;
                            default_content
                        }
                    }
                }
            }
        };

        let parsed = parse_info_md(&info_raw, name);

        // List files
        let album_files = list_safe(ftp, &album_path).await;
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

        // Determine thumbnail (FTP-relative path)
        let thumbnail: Option<String> = if !parsed.thumbnail.is_empty() {
            image_names.iter().position(|n| n == &parsed.thumbnail)
                .map(|idx| images[idx].clone())
                .or_else(|| images.first().cloned())
        } else {
            images.first().cloned()
        };

        let thumbnail_thumb: Option<String> = thumbnail.as_ref().and_then(|t| {
            images.iter().position(|img| img == t)
                .and_then(|idx| thumbs[idx].clone())
        });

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

        // Recurse
        let sub = Box::pin(scan_albums_recursive(ftp, &album_path, base_path, &album_id, depth + 1)).await?;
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
    with_ftp(creds, move |ftp| {
        let path = path.clone();
        let data = data.clone();
        Box::pin(async move {
            let mut reader = data.as_slice();
            ftp.put_file(&path, &mut reader)
                .await
                .map(|_| ())
                .map_err(|e| format!("FTP upload failed: {e}"))
        })
    })
    .await?;
    Ok(ftp_path)
}

pub async fn read_photo(creds: &FtpCredentials, ftp_path: &str) -> Result<String, String> {
    let ext = ftp_path.rsplit('.').next().unwrap_or("jpg").to_lowercase();
    let mime = match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        "svg" => "image/svg+xml",
        _ => "application/octet-stream",
    };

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

pub async fn create_album(
    creds: &FtpCredentials,
    parent_id: Option<&str>,
    name: &str,
    title: &str,
) -> Result<String, String> {
    let album_id = match parent_id {
        Some(p) if !p.is_empty() => format!("{}/{}", p, name),
        _ => name.to_string(),
    };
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
