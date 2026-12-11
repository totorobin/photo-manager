import { describe, it, expect } from 'vitest';
import {
  isPartialDate,
  parseDate,
  formatDay,
  formatMonth,
  formatSeason,
  formatYear,
  daysInMonth,
  firstWeekdayIndex,
  formatDateFr,
} from '@/utils/dateFormat';

describe('isPartialDate', () => {
  it.each(['2020-06-20', '2020-06', '2020', '2020-03-P', '2020-12-H', '2021-09-A', '2020-07-E'])(
    'accepts %s',
    (value) => expect(isPartialDate(value)).toBe(true),
  );

  it.each([
    '20 Juin 2020', // free text stays editable but is not a picker format
    '2020-13-01',
    '2020-00-10',
    '2020-02-30',
    '2021-02-29',
    '2020-06-00',
    '2020-06-32',
    '2020-06-X',
    '2020-13-P',
    '20-06-2020',
    '',
  ])('rejects %s', (value) => expect(isPartialDate(value)).toBe(false));

  it('accepts a leap day', () => {
    expect(isPartialDate('2020-02-29')).toBe(true);
  });
});

describe('parseDate', () => {
  it('reads each accepted format back into its parts', () => {
    expect(parseDate('2020-06-20')).toEqual({ kind: 'day', year: 2020, month: 6, day: 20 });
    expect(parseDate('2020-06')).toEqual({ kind: 'month', year: 2020, month: 6 });
    expect(parseDate('2020')).toEqual({ kind: 'year', year: 2020 });
    expect(parseDate('2020-03-P')).toEqual({ kind: 'season', year: 2020, month: 3, season: 'P' });
  });

  it('returns null for values outside the accepted formats', () => {
    expect(parseDate('20 Juin 2020')).toBeNull();
  });
});

describe('format helpers', () => {
  it('pads year, month and day', () => {
    expect(formatYear(999)).toBe('0999');
    expect(formatMonth(2020, 6)).toBe('2020-06');
    expect(formatDay(2020, 6, 5)).toBe('2020-06-05');
    expect(formatSeason(2020, 3, 'P')).toBe('2020-03-P');
  });

  it('produces values that pass validation', () => {
    expect(isPartialDate(formatDay(2024, 2, 29))).toBe(true);
    expect(isPartialDate(formatSeason(2024, 12, 'H'))).toBe(true);
  });
});

describe('calendar helpers', () => {
  it('counts days in a month, including leap February', () => {
    expect(daysInMonth(2023, 2)).toBe(28);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2020, 6)).toBe(30);
    expect(daysInMonth(2020, 12)).toBe(31);
  });

  it('finds the Monday-first column of the 1st', () => {
    expect(firstWeekdayIndex(2026, 12)).toBe(1); // 1 Dec 2026 is a Tuesday
    expect(firstWeekdayIndex(2026, 2)).toBe(6); // 1 Feb 2026 is a Sunday
  });

  it('rejects year 0000', () => {
    expect(isPartialDate('0000')).toBe(false);
    expect(isPartialDate('0000-06-01')).toBe(false);
  });
});

describe('formatDateFr', () => {
  it.each([
    ['2020-06-20', '20 Juin 2020'],
    ['2020-06-05', '5 Juin 2020'],
    ['2020-06', 'Juin 2020'],
    ['2020', '2020'],
    ['2020-04-P', 'Printemps 2020'],
    ['2020-01-H', 'Hiver 2020'],
    ['2020-07-E', 'Été 2020'],
    ['2020-10-A', 'Automne 2020'],
  ])('formats %s as "%s"', (value, expected) => {
    expect(formatDateFr(value)).toBe(expected);
  });

  it('returns other values unchanged', () => {
    expect(formatDateFr('20 Juin 2020')).toBe('20 Juin 2020');
    expect(formatDateFr('')).toBe('');
  });
});
