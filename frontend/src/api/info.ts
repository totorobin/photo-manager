import { invoke } from './client';
import type { InfoMd } from '@/types';

export async function fetchInfo(albumId: string): Promise<InfoMd> {
  return invoke<InfoMd>('get_info', { albumId });
}

export async function saveInfo(albumId: string, info: Omit<InfoMd, 'raw'>): Promise<void> {
  await invoke('save_info', {
    albumId,
    title: info.title,
    date: info.date,
    author: info.author,
    lieu: info.lieu,
    thumbnail: info.thumbnail,
  });
}
