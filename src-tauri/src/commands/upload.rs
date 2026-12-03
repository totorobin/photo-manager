use crate::ftp::service;
use crate::state::AppState;
use tauri::Emitter;

#[tauri::command]
pub async fn upload_photo(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    album_id: String,
    filename: String,
    data: Vec<u8>,
) -> Result<String, String> {
    let creds = state
        .creds
        .lock()
        .unwrap()
        .clone()
        .ok_or("Not connected to FTP")?;

    // Emit start event
    let _ = app.emit("upload_progress", serde_json::json!({ "pct": 0 }));

    let result = service::upload_photo(&creds, &album_id, &filename, data).await;

    // Emit completion
    let _ = app.emit("upload_progress", serde_json::json!({ "pct": 100 }));

    result
}
