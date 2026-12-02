import { describe, it, expect } from 'vitest';
import { computeDimensions, outputMimeType, outputFilename } from '@/utils/resizeUtils';

describe('computeDimensions', () => {
  it('keeps original size when within limits', () => {
    expect(computeDimensions(800, 600, { maxWidth: 2000, maxHeight: 2000 }))
      .toEqual({ width: 800, height: 600 });
  });

  it('scales down by width', () => {
    const { width, height } = computeDimensions(4000, 3000, { maxWidth: 2000, maxHeight: 2000 });
    expect(width).toBe(2000);
    expect(height).toBe(1500);
  });

  it('scales down by height', () => {
    const { width, height } = computeDimensions(1000, 4000, { maxWidth: 2000, maxHeight: 2000 });
    expect(width).toBe(500);
    expect(height).toBe(2000);
  });

  it('scales down by both when both exceed limits', () => {
    // 4000x6000 — height is proportionally larger
    const { width, height } = computeDimensions(4000, 6000, { maxWidth: 2000, maxHeight: 2000 });
    expect(width).toBe(1333); // 2000 * (4000/6000) rounded
    expect(height).toBe(2000);
  });

  it('preserves aspect ratio on wide image', () => {
    const { width, height } = computeDimensions(3840, 2160, { maxWidth: 1920, maxHeight: 1080 });
    expect(width).toBe(1920);
    expect(height).toBe(1080);
  });

  it('never upscales', () => {
    expect(computeDimensions(100, 100, { maxWidth: 2000, maxHeight: 2000 }))
      .toEqual({ width: 100, height: 100 });
  });
});

describe('outputMimeType', () => {
  it('returns image/webp for webp format', () => {
    expect(outputMimeType('webp', 'image/jpeg')).toBe('image/webp');
  });

  it('returns image/jpeg for jpg format', () => {
    expect(outputMimeType('jpg', 'image/png')).toBe('image/jpeg');
  });

  it('preserves source mime for original format', () => {
    expect(outputMimeType('original', 'image/png')).toBe('image/png');
  });

  it('falls back to image/jpeg when source mime is empty', () => {
    expect(outputMimeType('original', '')).toBe('image/jpeg');
  });
});

describe('outputFilename', () => {
  it('keeps original name for original format', () => {
    expect(outputFilename('photo.jpg', 'original')).toBe('photo.jpg');
    expect(outputFilename('image.png', 'original')).toBe('image.png');
  });

  it('replaces extension with .jpg for jpg format', () => {
    expect(outputFilename('photo.png', 'jpg')).toBe('photo.jpg');
    expect(outputFilename('image.PNG', 'jpg')).toBe('image.jpg');
  });

  it('replaces extension with .webp for webp format', () => {
    expect(outputFilename('photo.jpg', 'webp')).toBe('photo.webp');
  });

  it('handles files without extension', () => {
    expect(outputFilename('photo', 'jpg')).toBe('photo.jpg');
  });

  it('handles dotfiles', () => {
    expect(outputFilename('IMG_0001.JPG', 'webp')).toBe('IMG_0001.webp');
  });
});
