use crate::ftp::service::{self, InfoMd};
use crate::state::AppState;

#[tauri::command]
pub async fn get_info(
    state: tauri::State<'_, AppState>,
    album_id: String,
) -> Result<InfoMd, String> {
    let creds = state
        .creds
        .lock()
        .unwrap()
        .clone()
        .ok_or("Not connected to FTP")?;
    service::get_info(&creds, &album_id).await
}

#[tauri::command]
pub async fn save_info(
    state: tauri::State<'_, AppState>,
    album_id: String,
    title: String,
    date: String,
    author: String,
    lieu: String,
    thumbnail: String,
) -> Result<(), String> {
    let creds = state
        .creds
        .lock()
        .unwrap()
        .clone()
        .ok_or("Not connected to FTP")?;
    service::save_info(&creds, &album_id, &title, &date, &author, &lieu, &thumbnail).await
}
