import { Router, Request, Response } from 'express';
import { getActiveCreds } from './connection';
import { deletePhoto } from '../ftp/ftpService';
import { openFtp } from '../ftp/ftpClient';

export const photosRouter = Router();
export const photoServeRouter = Router();

const MIME: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg',
  png: 'image/png', gif: 'image/gif',
  webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml',
};

photoServeRouter.get('/photos/*', async (req: Request, res: Response) => {
  const creds = getActiveCreds();
  if (!creds) { res.status(503).end(); return; }

  const rawPath = (req.params as any)[0] as string;
  const ftpPath = rawPath.split('/').map(decodeURIComponent).join('/');
  const ext = ftpPath.split('.').pop()?.toLowerCase() || '';

  const client = await openFtp(creds);
  try {
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    await client.downloadTo(res, ftpPath);
  } catch {
    if (!res.headersSent) res.status(404).end();
  } finally {
    client.close();
  }
});

photosRouter.delete('/albums/*/photos/:filename', async (req: Request, res: Response) => {
  const creds = getActiveCreds();
  if (!creds) {
    res.status(503).json({ error: 'Not connected to FTP.' });
    return;
  }
  const albumId = (req.params as any)[0] as string;
  const { filename } = req.params;
  try {
    await deletePhoto(creds, albumId, filename);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
