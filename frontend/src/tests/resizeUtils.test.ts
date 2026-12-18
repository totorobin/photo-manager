import { describe, it, expect } from 'vitest';
import { computeDimensions, downscaleSteps, outputMimeType, outputFilename } from '@/utils/resizeUtils';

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

  it('fits a 24 Mpx landscape photo in the 2560 px full-screen size', () => {
    // 6000x4000 camera photo
    expect(computeDimensions(6000, 4000, { maxWidth: 2560, maxHeight: 2560 }))
      .toEqual({ width: 2560, height: 1707 });
  });

  it('fits a portrait photo by its height', () => {
    expect(computeDimensions(4000, 6000, { maxWidth: 2560, maxHeight: 2560 }))
      .toEqual({ width: 1707, height: 2560 });
  });
});

describe('downscaleSteps', () => {
  it('goes straight to the target for a small reduction', () => {
    expect(downscaleSteps(1000, 800, { width: 800, height: 640 }))
      .toEqual([{ width: 800, height: 640 }]);
  });

  it('halves the image first for a large reduction', () => {
    // 6000x4000 -> 2560x1707: one halving (3000x2000), then the target
    expect(downscaleSteps(6000, 4000, { width: 2560, height: 1707 }))
      .toEqual([{ width: 3000, height: 2000 }, { width: 2560, height: 1707 }]);
  });

  it('never goes below the target in an intermediate step', () => {
    const steps = downscaleSteps(8000, 8000, { width: 1000, height: 1000 });
    expect(steps.map((s) => s.width)).toEqual([4000, 2000, 1000]);
    expect(steps.every((s) => s.width >= 1000 && s.height >= 1000)).toBe(true);
  });

  it('does not repeat the target when the last halving reaches it', () => {
    const steps = downscaleSteps(4000, 4000, { width: 1000, height: 1000 });
    expect(steps).toEqual([{ width: 2000, height: 2000 }, { width: 1000, height: 1000 }]);
  });

  it('keeps the target when the image is already that size', () => {
    expect(downscaleSteps(2560, 1707, { width: 2560, height: 1707 }))
      .toEqual([{ width: 2560, height: 1707 }]);
  });
});

describe('outputMimeType', () => {
  it('returns image/webp for webp format, whatever the source', () => {
    expect(outputMimeType('webp', 'image/jpeg')).toBe('image/webp');
    expect(outputMimeType('webp', 'image/png')).toBe('image/webp');
  });

  it('returns image/jpeg for jpeg format, whatever the source', () => {
    expect(outputMimeType('jpeg', 'image/png')).toBe('image/jpeg');
    expect(outputMimeType('jpeg', 'image/webp')).toBe('image/jpeg');
  });

  it('keeps the source mime type when there is no processing', () => {
    expect(outputMimeType('none', 'image/png')).toBe('image/png');
  });

  it('falls back to a generic type when the source mime is empty and not processed', () => {
    expect(outputMimeType('none', '')).toBe('application/octet-stream');
  });
});

describe('outputFilename', () => {
  it('keeps the original name without processing', () => {
    expect(outputFilename('photo.jpg', 'none')).toBe('photo.jpg');
    expect(outputFilename('image.png', 'none')).toBe('image.png');
  });

  it('replaces the extension with .webp', () => {
    expect(outputFilename('photo.jpg', 'webp')).toBe('photo.webp');
    expect(outputFilename('image.PNG', 'webp')).toBe('image.webp');
  });

  it('handles files without extension', () => {
    expect(outputFilename('photo', 'webp')).toBe('photo.webp');
  });

  it('handles upper-case extensions', () => {
    expect(outputFilename('IMG_0001.JPG', 'webp')).toBe('IMG_0001.webp');
  });

  it('replaces the extension with .jpg for jpeg format', () => {
    expect(outputFilename('photo.png', 'jpeg')).toBe('photo.jpg');
    expect(outputFilename('photo.jpeg', 'jpeg')).toBe('photo.jpg');
    expect(outputFilename('IMG_0001.HEIC', 'jpeg')).toBe('IMG_0001.jpg');
    expect(outputFilename('photo', 'jpeg')).toBe('photo.jpg');
  });
});
