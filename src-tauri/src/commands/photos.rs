use crate::ftp::service;
use crate::state::AppState;

#[tauri::command]
pub async fn read_photo(
    state: tauri::State<'_, AppState>,
    ftp_path: String,
) -> Result<String, String> {
    let creds = state
        .creds
        .lock()
        .unwrap()
        .clone()
        .ok_or("Not connected to FTP")?;
    service::read_photo(&creds, &ftp_path).await
}

#[tauri::command]
pub async fn delete_photo(
    state: tauri::State<'_, AppState>,
    album_id: String,
    filename: String,
) -> Result<(), String> {
    let creds = state
        .creds
        .lock()
        .unwrap()
        .clone()
        .ok_or("Not connected to FTP")?;
    service::delete_photo(&creds, &album_id, &filename).await
}
