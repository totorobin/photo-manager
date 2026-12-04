import { describe, it, expect } from 'vitest';
import { sharpen } from '@/utils/sharpen';

/** One-row RGBA image from grey levels (alpha 255). */
function row(levels: number[]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(levels.length * 4);
  levels.forEach((v, x) => data.set([v, v, v, 255], x * 4));
  return data;
}

describe('sharpen', () => {
  it('leaves a flat area unchanged', () => {
    const data = row([120, 120, 120, 120]);
    sharpen(data, 4, 1, 0.5);
    expect(Array.from(data)).toEqual(Array.from(row([120, 120, 120, 120])));
  });

  it('darkens the dark side of an edge and brightens the light side', () => {
    const data = row([100, 100, 200, 200]);
    sharpen(data, 4, 1, 0.5);
    const red = (x: number) => data[x * 4];
    expect(red(1)).toBeLessThan(100); // dark side of the edge
    expect(red(2)).toBeGreaterThan(200); // light side of the edge
  });

  it('keeps the alpha channel as it was', () => {
    const data = row([10, 240, 10, 240]);
    data[3] = 90;
    sharpen(data, 4, 1, 0.5);
    expect(data[3]).toBe(90);
    expect(data[7]).toBe(255);
  });

  it('does nothing with an amount of 0', () => {
    const data = row([100, 100, 200, 200]);
    sharpen(data, 4, 1, 0);
    expect(Array.from(data)).toEqual(Array.from(row([100, 100, 200, 200])));
  });

  it('keeps values inside the 0 to 255 range', () => {
    const data = row([0, 255, 0, 255]);
    sharpen(data, 4, 1, 2);
    for (const v of data) expect(v).toBeGreaterThanOrEqual(0);
    for (const v of data) expect(v).toBeLessThanOrEqual(255);
  });
});
