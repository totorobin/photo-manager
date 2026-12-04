pub mod client;
pub mod service;

// Needs the FTP test server: skipped unless FTP_TEST_HOST is set
#[cfg(test)]
mod integration_tests;
