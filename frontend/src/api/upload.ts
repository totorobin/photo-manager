import { invoke } from './client';
import { listen } from '@tauri-apps/api/event';

export async function uploadPhoto(
  albumId: string,
  blob: Blob,
  filename: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const data = Array.from(new Uint8Array(buffer));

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
