import { Router, Request, Response } from 'express';
import { openFtp, FtpCredentials } from '../ftp/ftpClient';
import { config } from '../config';

export const connectionRouter = Router();

// In-memory session: store the last validated credentials
let activeCreds: FtpCredentials | null = null;

export function getActiveCreds(): FtpCredentials | null {
  return activeCreds;
}

connectionRouter.post('/connect', async (req: Request, res: Response) => {
  const { host, port, user, password, root } = req.body as Partial<FtpCredentials>;
  if (!host || !user || !password || !root) {
    res.status(400).json({ error: 'Missing required fields: host, user, password, root' });
    return;
  }
  const creds: FtpCredentials = {
    host,
    port: port ?? 21,
    user,
    password,
    root,
  };
  try {
    const client = await openFtp(creds);
    client.close();
    activeCreds = creds;
    res.json({ ok: true });
  } catch (err: any) {
    res.status(503).json({ ok: false, error: `FTP connection failed: ${err.message}` });
  }
});

connectionRouter.get('/status', (_req: Request, res: Response) => {
  if (activeCreds) {
    res.json({ connected: true, host: activeCreds.host });
  } else {
    // Try env defaults as fallback info
    res.json({ connected: false, host: null, defaults: config.ftp });
  }
});
