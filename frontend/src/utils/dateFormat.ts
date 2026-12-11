/** Season letters: Hiver, Printemps, Été, Automne. */
export const SEASONS = {
  H: 'Hiver',
  P: 'Printemps',
  E: 'Été',
  A: 'Automne',
} as const;

export type SeasonCode = keyof typeof SEASONS;

/** MM written in a season value `YYYY-MM-X`: its first month. Same values as the album sort. */
export const SEASON_FIRST_MONTH: Record<SeasonCode, number> = { H: 1, P: 4, E: 7, A: 10 };

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;
const YEAR_RE = /^\d{4}$/;
const SEASON_RE = /^(\d{4})-(\d{2})-([HPEA])$/;

function isValidYear(yyyy: string): boolean {
  return Number(yyyy) >= 1;
}

function isValidMonth(mm: string): boolean {
  const m = Number(mm);
  return m >= 1 && m <= 12;
}

function isValidDay(yyyy: string, mm: string, dd: string): boolean {
  const y = Number(yyyy);
  const m = Number(mm);
  const d = Number(dd);
  if (!isValidYear(yyyy) || !isValidMonth(mm) || d < 1) return false;
  // Day 0 of the next month is the last day of month `m`.
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d <= lastDay;
}

/**
 * True when `value` is a complete date `YYYY-MM-DD`, a month `YYYY-MM`,
 * a year `YYYY`, or a season `YYYY-MM-[HPEA]`.
 */
export function isPartialDate(value: string): boolean {
  let m = value.match(DAY_RE);
  if (m) return isValidDay(m[1], m[2], m[3]);
  m = value.match(SEASON_RE);
  if (m) return isValidYear(m[1]) && isValidMonth(m[2]);
  m = value.match(MONTH_RE);
  if (m) return isValidYear(m[1]) && isValidMonth(m[2]);
  return YEAR_RE.test(value) && isValidYear(value);
}

export function formatYear(year: number): string {
  return String(year).padStart(4, '0');
}

export function formatMonth(year: number, month: number): string {
  return `${formatYear(year)}-${String(month).padStart(2, '0')}`;
}

export function formatDay(year: number, month: number, day: number): string {
  return `${formatMonth(year, month)}-${String(day).padStart(2, '0')}`;
}

export function formatSeason(year: number, month: number, season: SeasonCode): string {
  return `${formatMonth(year, month)}-${season}`;
}

export type ParsedDate =
  | { kind: 'day'; year: number; month: number; day: number }
  | { kind: 'month'; year: number; month: number }
  | { kind: 'year'; year: number }
  | { kind: 'season'; year: number; month: number; season: SeasonCode };

/** Reads a value back into its parts, or null when it is not one of the accepted formats. */
export function parseDate(value: string): ParsedDate | null {
  if (!isPartialDate(value)) return null;
  let m = value.match(DAY_RE);
  if (m) return { kind: 'day', year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
  m = value.match(SEASON_RE);
  if (m) return { kind: 'season', year: Number(m[1]), month: Number(m[2]), season: m[3] as SeasonCode };
  m = value.match(MONTH_RE);
  if (m) return { kind: 'month', year: Number(m[1]), month: Number(m[2]) };
  return { kind: 'year', year: Number(value) };
}

/** Number of days in a month (1-12), handling leap years. */
export function daysInMonth(year: number, month: number): number {
  const d = new Date(Date.UTC(2000, 0, 1));
  d.setUTCFullYear(year, month, 0);
  return d.getUTCDate();
}

/** Column index of the 1st of the month in a Monday-first week (0 = Monday). */
export function firstWeekdayIndex(year: number, month: number): number {
  const d = new Date(Date.UTC(2000, 0, 1));
  d.setUTCFullYear(year, month - 1, 1);
  return (d.getUTCDay() + 6) % 7;
}

/** French month names, capitalised as in the album infos (e.g. "20 Juin 2020"). */
export const MONTH_NAMES = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

/**
 * Human French label of an accepted value: "20 Juin 2020", "Juin 2020", "2020", "Printemps 2020".
 * Any other value (e.g. legacy free text) is returned unchanged.
 */
export function formatDateFr(value: string): string {
  const parsed = parseDate(value);
  if (!parsed) return value;
  switch (parsed.kind) {
    case 'day':
      return `${parsed.day} ${MONTH_NAMES[parsed.month - 1]} ${parsed.year}`;
    case 'month':
      return `${MONTH_NAMES[parsed.month - 1]} ${parsed.year}`;
    case 'year':
      return String(parsed.year);
    case 'season':
      return `${SEASONS[parsed.season]} ${parsed.year}`;
  }
}
