use crate::ftp::service::test_connection;
use crate::state::{AppState, FtpCredentials};

#[tauri::command]
pub async fn ftp_connect(
    state: tauri::State<'_, AppState>,
    creds: FtpCredentials,
) -> Result<(), String> {
    // Test the connection first
    test_connection(&creds).await?;
    // Store credentials on success
    *state.creds.lock().unwrap() = Some(creds);
    Ok(())
}

#[tauri::command]
pub async fn ftp_status(state: tauri::State<'_, AppState>) -> Result<bool, String> {
    Ok(state.creds.lock().unwrap().is_some())
}

#[tauri::command]
pub async fn ftp_disconnect(state: tauri::State<'_, AppState>) -> Result<(), String> {
    *state.creds.lock().unwrap() = None;
    Ok(())
}
