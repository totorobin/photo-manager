use serde::{Deserialize, Serialize};
use std::sync::Mutex;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FtpCredentials {
    pub host: String,
    pub port: u16,
    pub user: String,
    pub password: String,
    pub root: String,
}

pub struct AppState {
    pub creds: Mutex<Option<FtpCredentials>>,
}

impl AppState {
    pub fn new() -> Self {
        Self {
            creds: Mutex::new(None),
        }
    }
}
