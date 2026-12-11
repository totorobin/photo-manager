import * as Comlink from 'comlink';
import encode, { init as initWebpEncoder } from '@jsquash/webp/encode.js';
import wasmUrl from '@jsquash/webp/codec/enc/webp_enc.wasm?url';
import simdWasmUrl from '@jsquash/webp/codec/enc/webp_enc_simd.wasm?url';
import { computeDimensions, downscaleSteps, type Dimensions } from '../utils/resizeUtils';
import { sharpen } from '../utils/sharpen';
import { exifForResizedImage, extractExif, injectExifIntoWebp } from '../utils/exif';
import type { ResizeOptions } from '../types';

// The encoder's glue code looks for its .wasm next to itself, which the dev server does not
// serve: the files are given by their Vite URLs instead. encode() then uses this instance.
// Awaited before the first encode(): if encode() runs first, it starts its own instance
// without these URLs, and the dev server answers the .wasm request with index.html.
const encoderReady = initWebpEncoder({ locateFile: (file: string) => (file.includes('simd') ? simdWasmUrl : wasmUrl) });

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

function sharpenedPixels(canvas: OffscreenCanvas): ImageData {
  const image = context2d(canvas).getImageData(0, 0, canvas.width, canvas.height);
  sharpen(image.data, canvas.width, canvas.height, SHARPEN_AMOUNT);
  return image;
}

async function resize(buffer: ArrayBuffer, mimeType: string, options: ResizeOptions): Promise<Blob> {
  // "No processing": the file goes up exactly as it is, metadata included
  if (options.format === 'none') return new Blob([buffer], { type: mimeType });

  const bitmap = await createImageBitmap(new Blob([buffer], { type: mimeType }), { imageOrientation: 'from-image' });
  const target = computeDimensions(bitmap.width, bitmap.height, options);
  const canvas = drawDownscaled(bitmap, target);
  bitmap.close();

  // libwebp compiled to WebAssembly: the same output in every WebView, unlike canvas.toBlob
  // (WebKitGTK on Linux cannot encode WebP)
  await encoderReady;
  const webp = new Uint8Array(await encode(sharpenedPixels(canvas), { quality: Math.round(options.quality * 100) }));

  const source = extractExif(new Uint8Array(buffer));
  const exif = source && exifForResizedImage(source, target.width, target.height);
  if (!exif) return new Blob([webp], { type: 'image/webp' });
  return new Blob([injectExifIntoWebp(webp, exif, target.width, target.height)], { type: 'image/webp' });
}

Comlink.expose({ resize });
