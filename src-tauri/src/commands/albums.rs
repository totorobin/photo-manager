use crate::ftp::service::{self, Album};
use crate::state::AppState;

#[tauri::command]
pub async fn list_albums(state: tauri::State<'_, AppState>) -> Result<Vec<Album>, String> {
    let creds = state
        .creds
        .lock()
        .unwrap()
        .clone()
        .ok_or("Not connected to FTP")?;
    service::list_albums(&creds).await
}

#[tauri::command]
pub async fn create_album(
    state: tauri::State<'_, AppState>,
    parent_id: Option<String>,
    name: String,
    title: String,
) -> Result<String, String> {
    let creds = state
        .creds
        .lock()
        .unwrap()
        .clone()
        .ok_or("Not connected to FTP")?;
    service::create_album(&creds, parent_id.as_deref(), &name, &title).await
}

#[tauri::command]
pub async fn delete_album(state: tauri::State<'_, AppState>, album_id: String) -> Result<(), String> {
    let creds = state
        .creds
        .lock()
        .unwrap()
        .clone()
        .ok_or("Not connected to FTP")?;
    service::delete_album(&creds, &album_id).await
}
