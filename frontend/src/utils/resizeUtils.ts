import type { ResizeOptions } from '@/types';

export interface Dimensions {
  width: number;
  height: number;
}

/** Compute output dimensions preserving aspect ratio within maxWidth/maxHeight. */
export function computeDimensions(origW: number, origH: number, opts: Pick<ResizeOptions, 'maxWidth' | 'maxHeight'>): Dimensions {
  let w = origW;
  let h = origH;
  if (w > opts.maxWidth) {
    h = Math.round((h * opts.maxWidth) / w);
    w = opts.maxWidth;
  }
  if (h > opts.maxHeight) {
    w = Math.round((w * opts.maxHeight) / h);
    h = opts.maxHeight;
  }
  return { width: w, height: h };
}

/** Determine MIME type for the output image. */
export function outputMimeType(format: ResizeOptions['format'], sourceMime: string): string {
  if (format === 'webp') return 'image/webp';
  if (format === 'jpg') return 'image/jpeg';
  return sourceMime || 'image/jpeg';
}

/** Format a byte count as a human-readable string. */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Compute the output filename based on format option. */
export function outputFilename(originalName: string, format: ResizeOptions['format']): string {
  if (format === 'original') return originalName;
  const base = originalName.replace(/\.[^.]+$/, '');
  const ext = format === 'webp' ? 'webp' : 'jpg';
  return `${base}.${ext}`;
}
