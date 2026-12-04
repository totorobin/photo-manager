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

/**
 * Sizes to go through to reach the target. Shrinking by more than 2x in one step
 * blurs the photo, so the image is halved until the next half would be too small.
 */
export function downscaleSteps(origW: number, origH: number, target: Dimensions): Dimensions[] {
  const steps: Dimensions[] = [];
  let w = origW;
  let h = origH;
  while (Math.floor(w / 2) >= target.width && Math.floor(h / 2) >= target.height) {
    w = Math.floor(w / 2);
    h = Math.floor(h / 2);
    steps.push({ width: w, height: h });
  }
  // The last halving may already be the target size
  const last = steps[steps.length - 1];
  if (!last || last.width !== target.width || last.height !== target.height) steps.push(target);
  return steps;
}

/** MIME type of the uploaded file: WebP when processed, the source type otherwise. */
export function outputMimeType(format: ResizeOptions['format'], sourceMime: string): string {
  if (format === 'none') return sourceMime || 'application/octet-stream';
  return 'image/webp';
}

/** Format a byte count as a human-readable string. */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Compute the output filename based on format option. */
export function outputFilename(originalName: string, format: ResizeOptions['format']): string {
  if (format === 'none') return originalName;
  const base = originalName.replace(/\.[^.]+$/, '');
  return `${base}.webp`;
}
