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
    expect(parseDateScore('20 Juin 2020')).toBe(202006);
    expect(parseDateScore('Décembre 2019')).toBe(201912);
    expect(parseDateScore('Été 2021')).toBe(202107);
  });
  it('defaults to mid-year, 0 without date', () => {
    expect(parseDateScore('2018')).toBe(201806);
    expect(parseDateScore(null)).toBe(0);
    expect(parseDateScore('')).toBe(0);
  });
});

describe('compareAlbums', () => {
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
