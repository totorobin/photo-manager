use suppaftp::AsyncFtpStream;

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

pub async fn with_ftp<F, T>(creds: &FtpCredentials, f: F) -> Result<T, String>
where
    F: for<'a> FnOnce(&'a mut AsyncFtpStream) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<T, String>> + Send + 'a>>,
{
    let mut client = open_ftp(creds).await?;
    let result = f(&mut client).await;
    let _ = client.quit().await;
    result
}
