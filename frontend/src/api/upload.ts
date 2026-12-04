import { invoke } from './client';
import { listen } from '@tauri-apps/api/event';

/** Header values must be ASCII: names are sent base64-encoded (UTF-8 bytes). */
function encodeHeader(value: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(value)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export async function uploadPhoto(
  albumId: string,
  blob: Blob,
  filename: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  // Never send (and create on the server) an empty file
  if (blob.size === 0) throw new Error(`Empty image, nothing to upload: ${filename}`);

  // Raw body: the bytes are not converted to a JSON array
  const buffer = await blob.arrayBuffer();

  let unlisten: (() => void) | null = null;
  if (onProgress) {
    unlisten = await listen<{ pct: number }>('upload_progress', (e) => {
      onProgress(e.payload.pct);
    });
  }

  try {
    const ftpPath = await invoke<string>('upload_photo', buffer, {
      headers: {
        'x-album-id': encodeHeader(albumId),
        'x-filename': encodeHeader(filename),
      },
    });
    return ftpPath;
  } finally {
    unlisten?.();
  }
}

export async function deletePhoto(albumId: string, filename: string): Promise<void> {
  await invoke('delete_photo', { albumId, filename });
}
