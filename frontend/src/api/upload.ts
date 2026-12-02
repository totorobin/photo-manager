import { api } from './client';

export async function uploadPhoto(
  albumId: string,
  blob: Blob,
  filename: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('filename', filename);
  const { data } = await api.post<{ path: string }>(`/upload/${albumId}`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress(e) {
      if (e.total) onProgress?.(Math.round((e.loaded / e.total) * 100));
    },
  });
  return data.path;
}

export async function deletePhoto(albumId: string, filename: string): Promise<void> {
  await api.delete(`/albums/${albumId}/photos/${encodeURIComponent(filename)}`);
}
