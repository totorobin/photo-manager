import { invoke } from '@tauri-apps/api/core';

// In-memory cache: ftpPath → object URL (or data URL as fallback)
const cache = new Map<string, string>();

// Convert a data URL to an Object URL for better memory handling on Android
function dataUrlToObjectUrl(dataUrl: string): string {
  try {
    const [header, b64] = dataUrl.split(',');
    const mime = header.match(/:(.*?);/)?.[1] ?? 'image/jpeg';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: mime });
    return URL.createObjectURL(blob);
  } catch {
    return dataUrl; // fallback to data URL if conversion fails
  }
}

export function usePhotoUrl() {
  async function getPhotoUrl(ftpPath: string | null | undefined): Promise<string | null> {
    if (!ftpPath) return null;
    if (cache.has(ftpPath)) return cache.get(ftpPath)!;

    const dataUrl = await invoke<string>('read_photo', { ftpPath });
    // Use Object URL to avoid large data URL strings in the DOM
    const objectUrl = dataUrlToObjectUrl(dataUrl);
    cache.set(ftpPath, objectUrl);
    return objectUrl;
  }

  function clearCache() {
    for (const url of cache.values()) {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    }
    cache.clear();
  }

  return { getPhotoUrl, clearCache };
}
