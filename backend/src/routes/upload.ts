import { Router, Request, Response } from 'express';
import { getActiveCreds } from './connection';
import { uploadPhoto } from '../ftp/ftpService';
import { upload } from '../middleware/multer';

export const uploadRouter = Router();

uploadRouter.post('/upload/*', upload.single('file'), async (req: Request, res: Response) => {
  const creds = getActiveCreds();
  if (!creds) {
    res.status(503).json({ error: 'Not connected to FTP.' });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: 'No file provided.' });
    return;
  }
  const albumId = (req.params as any)[0] as string;
  const filename = (req.body.filename as string) || req.file.originalname;
  try {
    const path = await uploadPhoto(creds, albumId, filename, req.file.buffer);
    res.json({ ok: true, path });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
