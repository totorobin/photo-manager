use std::sync::LazyLock;

use suppaftp::AsyncFtpStream;
use tokio::sync::{Mutex, Semaphore};

use crate::state::FtpCredentials;

/// Resolves the host and tries each address in turn, IPv4 first.
/// `localhost` often resolves to `::1` first, and on Windows (Docker Desktop / WSL relay)
/// that socket may accept then immediately close, which suppaftp reports as `BadResponse`.
async fn connect_any(host: &str, port: u16) -> Result<AsyncFtpStream, String> {
    let mut addrs: Vec<std::net::SocketAddr> = tokio::net::lookup_host((host, port))
        .await
        .map_err(|e| format!("FTP connect failed: cannot resolve '{host}': {e}"))?
        .collect();
    addrs.sort_by_key(|a| !a.is_ipv4());

    let mut last_err = format!("FTP connect failed: no address found for '{host}'");
    for addr in addrs {
        match AsyncFtpStream::connect_timeout(addr, std::time::Duration::from_secs(10)).await {
            Ok(ftp) => return Ok(ftp),
            Err(e) => last_err = format!("FTP connect failed ({addr}): {e}"),
        }
    }
    Err(last_err)
}

pub async fn open_ftp(creds: &FtpCredentials) -> Result<AsyncFtpStream, String> {
    let mut ftp = connect_any(&creds.host, creds.port).await?;

    ftp.login(&creds.user, &creds.password)
        .await
        .map_err(|e| format!("FTP login failed: {e}"))?;

    // Force binary mode (TYPE I): many servers default to ASCII, which rewrites
    // line endings inside the data and corrupts images on download and upload.
    ftp.transfer_type(suppaftp::types::FileType::Binary)
        .await
        .map_err(|e| format!("FTP set binary mode failed: {e}"))?;

    ftp.cwd(&creds.root)
        .await
        .map_err(|e| format!("FTP chdir to root '{}' failed: {e}", creds.root))?;

    Ok(ftp)
}

// ─── Connection pool ──────────────────────────────────────────────────────────
//
// Shared hosts (e.g. OVH) cap simultaneous FTP connections per IP. Opening one
// connection per command (each thumbnail + the album info at the same time)
// gets requests rejected, so connections are limited and reused.

/// Maximum number of simultaneous FTP connections.
const MAX_CONNECTIONS: usize = 3;

struct Pool {
    /// Credentials the idle connections belong to.
    creds: Option<FtpCredentials>,
    idle: Vec<AsyncFtpStream>,
}

static POOL: LazyLock<Mutex<Pool>> = LazyLock::new(|| Mutex::new(Pool { creds: None, idle: Vec::new() }));
static PERMITS: LazyLock<Semaphore> = LazyLock::new(|| Semaphore::new(MAX_CONNECTIONS));

/// Drops every idle connection (on connect / disconnect / server switch).
pub async fn reset_pool() {
    let idle = {
        let mut pool = POOL.lock().await;
        pool.creds = None;
        std::mem::take(&mut pool.idle)
    };
    for mut ftp in idle {
        let _ = ftp.quit().await;
    }
}

/// Returns a live idle connection for these credentials, if any.
async fn take_idle(creds: &FtpCredentials) -> Option<AsyncFtpStream> {
    loop {
        let candidate = {
            let mut pool = POOL.lock().await;
            if pool.creds.as_ref() != Some(creds) {
                pool.creds = Some(creds.clone());
                pool.idle.clear();
            }
            pool.idle.pop()
        }?;
        // The server may have closed it after an idle timeout
        let mut ftp = candidate;
        if ftp.noop().await.is_ok() {
            return Some(ftp);
        }
    }
}

async fn put_back(creds: &FtpCredentials, mut ftp: AsyncFtpStream) {
    let mut pool = POOL.lock().await;
    if pool.creds.as_ref() == Some(creds) && pool.idle.len() < MAX_CONNECTIONS {
        pool.idle.push(ftp);
    } else {
        drop(pool);
        let _ = ftp.quit().await;
    }
}

pub async fn with_ftp<F, T>(creds: &FtpCredentials, f: F) -> Result<T, String>
where
    F: for<'a> FnOnce(&'a mut AsyncFtpStream) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<T, String>> + Send + 'a>>,
{
    let _permit = PERMITS
        .acquire()
        .await
        .map_err(|e| format!("FTP pool closed: {e}"))?;

    let mut client = match take_idle(creds).await {
        Some(c) => c,
        None => open_ftp(creds).await?,
    };
    let result = f(&mut client).await;
    if result.is_ok() {
        put_back(creds, client).await;
    } else {
        // The connection may be in an unknown state (e.g. aborted transfer): don't reuse it
        let _ = client.quit().await;
    }
    result
}
