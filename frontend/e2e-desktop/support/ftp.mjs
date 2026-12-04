import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * FTP server started by docker/compose.yaml (ProFTPD, see docker/ftp/).
 * The values match the seed data of the container.
 */
export const FTP = {
  host: process.env.FTP_HOST ?? '127.0.0.1',
  port: process.env.FTP_PORT ?? '2121',
  user: 'www-data',
  password: process.env.FTP_PASSWORD ?? 'ftppass',
  root: '/var/www/html/photos',
};

// 1x1 PNG, written to the temp directory at run time (no binary file in the repository)
export const PIXEL_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';

// The file sent (PNG) and the name the app stores it under (WebP, see the upload format)
export const TEST_PHOTO_NAME = 'photo-manager-e2e.png';
export const STORED_PHOTO_NAME = 'photo-manager-e2e.webp';

export function testPhotoPath() {
  const file = path.join(os.tmpdir(), TEST_PHOTO_NAME);
  fs.writeFileSync(file, Buffer.from(PIXEL_PNG, 'base64'));
  return file;
}
