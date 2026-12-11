import type { Album } from '@/types';
import { SEASON_FIRST_MONTH, parseDate } from '@/utils/dateFormat';

/** Score of a date: year, month and day packed as YYYYMMDD. Missing parts count as 0 (day) or mid-year (month). */
function score(year: number, month: number, day: number): number {
  return year * 10000 + month * 100 + day;
}

/**
 * Scores a date for sorting. Picker formats (YYYY-MM-DD, YYYY-MM, YYYY, YYYY-MM-X) are read from their parts;
 * French texts ("20 Juin 2020", "Printemps 2020") are read from their month, season and leading day names.
 */
export function parseDateScore(date: string | null | undefined): number {
  if (!date) return 0;
  const parsed = parseDate(date);
  if (parsed) {
    switch (parsed.kind) {
      case 'day':
        return score(parsed.year, parsed.month, parsed.day);
      case 'month':
        return score(parsed.year, parsed.month, 0);
      case 'season':
        return score(parsed.year, SEASON_FIRST_MONTH[parsed.season], 0);
      case 'year':
        return score(parsed.year, 6, 0);
    }
  }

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
  // Leading day of a French date, e.g. "20" in "20 juin 2020"; the year is never a day here.
  const dm = d.match(/(?:^|\s)(\d{1,2})\s+[a-zàâäéèêëîïôöùûüç]/);
  const day = dm ? parseInt(dm[1]) : 0;
  return score(year, month, day);
}

/** Most recent first; ties keep folder name order (like the website's scandir order). */
export function compareAlbums(a: Album, b: Album): number {
  const diff = parseDateScore(b.date) - parseDateScore(a.date);
  if (diff !== 0) return diff;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
