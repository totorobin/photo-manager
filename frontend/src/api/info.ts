import { api } from './client';
import type { InfoMd } from '@/types';

export async function fetchInfo(albumId: string): Promise<InfoMd> {
  const { data } = await api.get<InfoMd>(`/info/${albumId}`);
  return data;
}

export async function saveInfo(
  albumId: string,
  info: Omit<InfoMd, 'raw'>
): Promise<void> {
  await api.put(`/info/${albumId}`, info);
}
