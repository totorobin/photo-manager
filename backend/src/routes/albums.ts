import { Router, Request, Response } from 'express';
import { getActiveCreds } from './connection';
import { listAlbums, createAlbum } from '../ftp/ftpService';

export const albumsRouter = Router();

albumsRouter.get('/albums', async (_req: Request, res: Response) => {
  const creds = getActiveCreds();
  if (!creds) {
    res.status(503).json({ error: 'Not connected to FTP. Call POST /api/connect first.' });
    return;
  }
  try {
    const albums = await listAlbums(creds);
    res.json(albums);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

albumsRouter.post('/albums', async (req: Request, res: Response) => {
  const creds = getActiveCreds();
  if (!creds) {
    res.status(503).json({ error: 'Not connected to FTP.' });
    return;
  }
  const { parentId, name, title } = req.body as {
    parentId?: string;
    name: string;
    title: string;
  };
  if (!name || !title) {
    res.status(400).json({ error: 'Missing required fields: name, title' });
    return;
  }
  try {
    const albumId = await createAlbum(creds, parentId || null, name, title);
    res.json({ ok: true, albumId });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
