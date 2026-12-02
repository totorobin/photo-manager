import { Client } from 'basic-ftp';

export interface FtpCredentials {
  host: string;
  port: number;
  user: string;
  password: string;
  root: string;
}

/** Opens a new FTP connection, navigates to root, and returns the client. */
export async function openFtp(creds: FtpCredentials): Promise<Client> {
  const client = new Client();
  client.ftp.verbose = false;
  await client.access({
    host: creds.host,
    port: creds.port,
    user: creds.user,
    password: creds.password,
    secure: false,
  });
  await client.cd(creds.root);
  return client;
}

/** Runs a function with a fresh FTP connection and closes it afterward. */
export async function withFtp<T>(
  creds: FtpCredentials,
  fn: (client: Client) => Promise<T>
): Promise<T> {
  const client = await openFtp(creds);
  try {
    return await fn(client);
  } finally {
    client.close();
  }
}
