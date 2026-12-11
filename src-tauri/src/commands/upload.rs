use crate::ftp::service;
use crate::state::AppState;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use tauri::Emitter;

/// Decodes the base64 image. An empty image is refused: it must never become an empty file.
fn decode_image(data: &str) -> Result<Vec<u8>, String> {
    let bytes = B64
        .decode(data)
        .map_err(|e| format!("invalid image data: {e}"))?;
    if bytes.is_empty() {
        return Err("empty image: nothing to upload".into());
    }
    Ok(bytes)
}

/// The image arrives base64-encoded in a regular JSON argument, like `read_photo`
/// returns its data. Raw IPC bodies and headers were not received by the desktop
/// runtime, and JSON arrays of numbers are several times bigger than base64.
#[tauri::command]
pub async fn upload_photo(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    album_id: String,
    filename: String,
    data: String,
) -> Result<String, String> {
    let bytes = decode_image(&data)?;
    eprintln!("[upload] {album_id}/{filename}: {} bytes received", bytes.len());

    let creds = state
        .creds
        .lock()
        .unwrap()
        .clone()
        .ok_or("Not connected to FTP")?;

    // Emit start event
    let _ = app.emit("upload_progress", serde_json::json!({ "pct": 0 }));

    let result = service::upload_photo(&creds, &album_id, &filename, bytes).await;

    // Emit completion
    let _ = app.emit("upload_progress", serde_json::json!({ "pct": 100 }));

    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_the_image_bytes() {
        assert_eq!(decode_image("AQID").unwrap(), vec![1, 2, 3]);
    }

    #[test]
    fn refuses_an_empty_image() {
        assert_eq!(decode_image("").unwrap_err(), "empty image: nothing to upload");
    }

    #[test]
    fn refuses_data_that_is_not_base64() {
        let err = decode_image("pas du base64 !").unwrap_err();
        assert!(err.starts_with("invalid image data"), "{err}");
    }
}

