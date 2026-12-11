mod commands;
mod ftp;
mod state;

use commands::{
    albums::{create_album, delete_album, list_albums},
    connection::{ftp_connect, ftp_disconnect, ftp_status},
    info::{get_info, save_info},
    photos::{delete_photo, read_photo},
    upload::upload_photo,
};
use state::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::new())
        .invoke_handler(tauri::generate_handler![
            ftp_connect,
            ftp_status,
            ftp_disconnect,
            list_albums,
            create_album,
            delete_album,
            read_photo,
            delete_photo,
            get_info,
            save_info,
            upload_photo,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
