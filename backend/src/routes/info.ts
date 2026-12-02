import { Router, Request, Response } from 'express';
import { getActiveCreds } from './connection';
import { getInfo, saveInfo } from '../ftp/ftpService';

export const infoRouter = Router();

infoRouter.get('/info/*', async (req: Request, res: Response) => {
  const creds = getActiveCreds();
  if (!creds) {
    res.status(503).json({ error: 'Not connected to FTP.' });
    return;
  }
  const albumId = (req.params as any)[0] as string;
  try {
    const info = await getInfo(creds, albumId);
    res.json(info);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

infoRouter.put('/info/*', async (req: Request, res: Response) => {
  const creds = getActiveCreds();
  if (!creds) {
    res.status(503).json({ error: 'Not connected to FTP.' });
    return;
  }
  const albumId = (req.params as any)[0] as string;
  const { title, date, author, lieu, thumbnail } = req.body;
  try {
    await saveInfo(creds, albumId, { title, date, author, lieu, thumbnail });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
