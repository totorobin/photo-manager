import { invoke } from './client';
import type { Album } from '@/types';

export async function fetchAlbums(): Promise<Album[]> {
  return invoke<Album[]>('list_albums');
}

export async function createAlbum(payload: {
  parentId?: string;
  name: string;
  title: string;
}): Promise<{ albumId: string }> {
  const albumId = await invoke<string>('create_album', {
    parentId: payload.parentId ?? null,
    name: payload.name,
    title: payload.title,
  });
  return { albumId };
}
