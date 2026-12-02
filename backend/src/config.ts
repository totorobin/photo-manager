import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  port: parseInt(process.env.BACKEND_PORT || '3001', 10),
  ftp: {
    host: process.env.FTP_HOST || 'localhost',
    port: parseInt(process.env.FTP_PORT || '21', 10),
    user: process.env.FTP_USER || 'www-data',
    password: process.env.FTP_PASSWORD || 'ftppass',
    root: process.env.FTP_ROOT || '/var/www/html/photos',
  },
};
