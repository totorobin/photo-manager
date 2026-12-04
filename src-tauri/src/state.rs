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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn credentials_round_trip_through_json() {
        let creds = FtpCredentials {
            host: "ftp.exemple.fr".to_string(),
            port: 21,
            user: "www-data".to_string(),
            password: "secret".to_string(),
            root: "/var/www/html/photos".to_string(),
        };
        let json = serde_json::to_string(&creds).unwrap();
        assert!(json.contains("\"root\""));
        let back: FtpCredentials = serde_json::from_str(&json).unwrap();
        assert_eq!(back, creds);
    }
}

