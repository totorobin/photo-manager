import * as Comlink from 'comlink';
import { computeDimensions, downscaleSteps, type Dimensions } from '../utils/resizeUtils';
import { sharpen } from '../utils/sharpen';
import { exifForResizedImage, extractExif, injectExifIntoWebp } from '../utils/exif';
import type { ResizeOptions } from '../types';

/** Strength of the sharpening applied to the final size (0 = none). */
const SHARPEN_AMOUNT = 0.4;

function context2d(canvas: OffscreenCanvas): OffscreenCanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Cannot get 2d context from OffscreenCanvas');
  return ctx;
}

/** Draws the bitmap at the target size, halving it first when the reduction is large. */
function drawDownscaled(bitmap: ImageBitmap, target: Dimensions): OffscreenCanvas {
  let source: CanvasImageSource = bitmap;
  let canvas = new OffscreenCanvas(target.width, target.height);
  for (const step of downscaleSteps(bitmap.width, bitmap.height, target)) {
    canvas = new OffscreenCanvas(step.width, step.height);
    const ctx = context2d(canvas);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, step.width, step.height);
    source = canvas;
  }
  return canvas;
}

function sharpenCanvas(canvas: OffscreenCanvas): void {
  const ctx = context2d(canvas);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  sharpen(image.data, canvas.width, canvas.height, SHARPEN_AMOUNT);
  ctx.putImageData(image, 0, 0);
}

async function resize(buffer: ArrayBuffer, mimeType: string, options: ResizeOptions): Promise<Blob> {
  // "No processing": the file goes up exactly as it is, metadata included
  if (options.format === 'none') return new Blob([buffer], { type: mimeType });

  const bitmap = await createImageBitmap(new Blob([buffer], { type: mimeType }), { imageOrientation: 'from-image' });
  const target = computeDimensions(bitmap.width, bitmap.height, options);
  const canvas = drawDownscaled(bitmap, target);
  bitmap.close();
  sharpenCanvas(canvas);

  const encoded = await canvas.convertToBlob({ type: 'image/webp', quality: options.quality });
  // Some browsers cannot encode WebP and silently return PNG: no JPEG fallback
  if (encoded.type !== 'image/webp') {
    throw new Error('Ce navigateur ne sait pas encoder en WebP : choisissez « Sans traitement ».');
  }

  const source = extractExif(new Uint8Array(buffer));
  const exif = source && exifForResizedImage(source, target.width, target.height);
  if (!exif) return encoded;
  const webp = new Uint8Array(await encoded.arrayBuffer());
  return new Blob([injectExifIntoWebp(webp, exif, target.width, target.height)], { type: 'image/webp' });
}

Comlink.expose({ resize });
