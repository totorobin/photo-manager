import type { Album } from '@/types';

/**
 * Same scoring as the website (photos/src/utils.ts): year * 100 + month,
 * month read from French month/season names, mid-year by default, 0 without year.
 */
export function parseDateScore(date: string | null | undefined): number {
  if (!date) return 0;
  const d = date.toLowerCase();
  let year = 0;
  const ym = d.match(/(\d{4})/);
  if (ym) year = parseInt(ym[1]);
  let month = 6; // default mid-year
  const months: Record<string, number> = {
    janvier: 1, février: 2, mars: 3, avril: 4, mai: 5, juin: 6,
    juillet: 7, août: 8, septembre: 9, octobre: 10, novembre: 11, décembre: 12,
    printemps: 4, été: 7, automne: 10, hiver: 1,
  };
  for (const [key, val] of Object.entries(months)) {
    if (d.includes(key)) { month = val; break; }
  }
  return year * 100 + month;
}

/** Most recent first; ties keep folder name order (like the website's scandir order). */
export function compareAlbums(a: Album, b: Album): number {
  const diff = parseDateScore(b.date) - parseDateScore(a.date);
  if (diff !== 0) return diff;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
