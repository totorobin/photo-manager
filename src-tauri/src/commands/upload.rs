use crate::ftp::service;
use crate::state::AppState;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use tauri::ipc::{InvokeBody, Request};
use tauri::Emitter;

/// Reads a text header. The frontend sends album and file names base64-encoded
/// (UTF-8 bytes), because HTTP-style header values must be ASCII.
fn text_header(request: &Request<'_>, name: &'static str) -> Result<String, String> {
    let value = request
        .headers()
        .get(name)
        .ok_or_else(|| format!("missing `{name}` header"))?;
    let bytes = B64
        .decode(value.as_bytes())
        .map_err(|e| format!("invalid `{name}` header: {e}"))?;
    String::from_utf8(bytes).map_err(|e| format!("invalid `{name}` header: {e}"))
}

/// The image bytes travel as a raw IPC body, not as a JSON array of numbers:
/// a JSON array is several times bigger, and on Android large payloads were
/// arriving empty, which created 0-byte files on the server.
#[tauri::command]
pub async fn upload_photo(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    request: Request<'_>,
) -> Result<String, String> {
    let InvokeBody::Raw(data) = request.body() else {
        return Err("upload body must be raw bytes".into());
    };
    if data.is_empty() {
        return Err("empty image: nothing to upload".into());
    }
    let album_id = text_header(&request, "x-album-id")?;
    let filename = text_header(&request, "x-filename")?;

    let creds = state
        .creds
        .lock()
        .unwrap()
        .clone()
        .ok_or("Not connected to FTP")?;

    // Emit start event
    let _ = app.emit("upload_progress", serde_json::json!({ "pct": 0 }));

    let result = service::upload_photo(&creds, &album_id, &filename, data.to_vec()).await;

    // Emit completion
    let _ = app.emit("upload_progress", serde_json::json!({ "pct": 100 }));

    result
}
