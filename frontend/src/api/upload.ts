import { invoke } from './client';
import { listen } from '@tauri-apps/api/event';

/** Base64 of the bytes, built in chunks so large images do not overflow the call stack. */
function toBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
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

  const data = toBase64(new Uint8Array(await blob.arrayBuffer()));

  let unlisten: (() => void) | null = null;
  if (onProgress) {
    unlisten = await listen<{ pct: number }>('upload_progress', (e) => {
      onProgress(e.payload.pct);
    });
  }

  try {
    const ftpPath = await invoke<string>('upload_photo', { albumId, filename, data });
    return ftpPath;
  } finally {
    unlisten?.();
  }
}

export async function deletePhoto(albumId: string, filename: string): Promise<void> {
  await invoke('delete_photo', { albumId, filename });
}
