import { describe, it, expect } from 'vitest';
import { parseDateScore, compareAlbums } from '@/utils/albumSort';
import type { Album } from '@/types';

const album = (id: string, date: string | null): Album => ({
  id, title: id, info: '', thumbnail: null, thumbnailThumb: null,
  images: [], imageNames: [], imageSizes: [], thumbs: [], hasThumbs: false,
  date, author: null, lieu: null,
});

describe('parseDateScore', () => {
  it('scores year and French month', () => {
    expect(parseDateScore('20 Juin 2020')).toBe(20200620);
    expect(parseDateScore('Décembre 2019')).toBe(20191200);
    expect(parseDateScore('Été 2021')).toBe(20210700);
    expect(parseDateScore('5 Mars 2015')).toBe(20150305);
  });
  it('scores picker formats from their parts', () => {
    expect(parseDateScore('2020-03-01')).toBe(20200301);
    expect(parseDateScore('2020-11')).toBe(20201100);
    expect(parseDateScore('2020-04-P')).toBe(20200400);
    expect(parseDateScore('2020-01-H')).toBe(20200100);
    expect(parseDateScore('2020-07-E')).toBe(20200700);
    expect(parseDateScore('2020-10-A')).toBe(20201000);
  });
  it('defaults to mid-year, 0 without date', () => {
    expect(parseDateScore('2018')).toBe(20180600);
    expect(parseDateScore(null)).toBe(0);
    expect(parseDateScore('')).toBe(0);
  });
});

describe('compareAlbums', () => {
  it('sorts by day within the same month, most recent first', () => {
    const list = [
      album('d05', '2020-06-05'),
      album('d20', '2020-06-20'),
      album('legacy5', '5 Juin 2020'),
      album('legacy20', '20 Juin 2020'),
    ];
    expect(list.sort(compareAlbums).map((a) => a.id)).toEqual(['d20', 'legacy20', 'd05', 'legacy5']);
  });

  it('sorts picker-format dates most recent first', () => {
    const list = [
      album('jan', '2020-01-15'),
      album('mar', '2020-03-01'),
      album('season', '2021-07-E'),
      album('year', '2019'),
      album('month', '2020-02'),
    ];
    expect(list.sort(compareAlbums).map((a) => a.id)).toEqual(['season', 'mar', 'month', 'jan', 'year']);
  });

  it('sorts most recent first, undated last, ties by name', () => {
    const list = [
      album('b', null),
      album('old', 'Mars 2015'),
      album('a', null),
      album('new', 'Janvier 2024'),
      album('mid2', '2020'),
      album('mid1', 'Juin 2020'),
    ];
    expect(list.sort(compareAlbums).map((a) => a.id)).toEqual(['new', 'mid1', 'mid2', 'old', 'a', 'b']);
  });
});
