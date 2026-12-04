use crate::ftp::service;
use crate::state::AppState;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use tauri::Emitter;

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
    let bytes = B64
        .decode(data)
        .map_err(|e| format!("invalid image data: {e}"))?;
    // Never create an empty file on the server
    if bytes.is_empty() {
        return Err("empty image: nothing to upload".into());
    }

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
