import * as Comlink from 'comlink';
import type { ResizeOptions } from '@/types';
import { outputFilename } from '@/utils/resizeUtils';

type WorkerApi = {
  resize(buffer: ArrayBuffer, mimeType: string, options: ResizeOptions): Promise<Blob>;
};

let workerInstance: Worker | null = null;
let workerApi: WorkerApi | null = null;

function getWorker(): WorkerApi {
  if (!workerApi) {
    console.log('[ImageResize] Creating worker');
    workerInstance = new Worker(
      new URL('../workers/imageResize.worker.ts', import.meta.url),
      { type: 'module' }
    );
    workerInstance.onerror = (e) => console.error('[ImageResize] Worker error:', e);
    workerApi = Comlink.wrap<WorkerApi>(workerInstance);
    console.log('[ImageResize] Worker wrapped with Comlink');
  }
  return workerApi;
}

export function useImageResize() {
  async function resize(file: File, options: ResizeOptions): Promise<Blob> {
    console.log('[ImageResize] resize() called', { name: file.name, size: file.size, type: file.type, options });
    console.log('[ImageResize] Reading arrayBuffer...');
    const buffer = await file.arrayBuffer();
    console.log('[ImageResize] arrayBuffer ready, size:', buffer.byteLength, '— calling worker.resize()');
    // Pass buffer by clone (not transfer) to avoid Comlink.transfer wrapper issues
    const result = await getWorker().resize(buffer, file.type, options);
    console.log('[ImageResize] Worker returned blob, size:', result.size, 'type:', result.type);
    return result;
  }

  function getOutputFilename(file: File, options: ResizeOptions): string {
    return outputFilename(file.name, options.format);
  }

  return { resize, getOutputFilename };
}
