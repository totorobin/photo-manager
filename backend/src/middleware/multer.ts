import multer from 'multer';

/** Stores uploaded files in memory as Buffer (req.file.buffer). */
export const upload = multer({ storage: multer.memoryStorage() });
