import { api } from './client';
import type { Album } from '@/types';

export async function fetchAlbums(): Promise<Album[]> {
  const { data } = await api.get<Album[]>('/albums');
  return data;
}

export async function createAlbum(payload: {
  parentId?: string;
  name: string;
  title: string;
}): Promise<{ albumId: string }> {
  const { data } = await api.post('/albums', payload);
  return data;
}
