import * as Comlink from 'comlink';
import { computeDimensions, outputMimeType } from '../utils/resizeUtils';
import type { ResizeOptions } from '../types';

async function resize(buffer: ArrayBuffer, mimeType: string, options: ResizeOptions): Promise<Blob> {
  console.log('[Worker] resize() called, buffer:', buffer.byteLength, 'mime:', mimeType, 'options:', options);
  const blob = new Blob([buffer], { type: mimeType });
  const bitmap = await createImageBitmap(blob);
  const { width, height } = computeDimensions(bitmap.width, bitmap.height, options);

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Cannot get 2d context from OffscreenCanvas');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const outMime = outputMimeType(options.format, mimeType);
  const result = await canvas.convertToBlob({ type: outMime, quality: options.quality });
  console.log('[Worker] Done. Output blob size:', result.size, 'type:', result.type);
  return result;
}

Comlink.expose({ resize });
