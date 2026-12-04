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
    workerInstance = new Worker(
      new URL('../workers/imageResize.worker.ts', import.meta.url),
      { type: 'module' }
    );
    workerInstance.onerror = (e) => console.error('[ImageResize] Worker error:', e);
    workerApi = Comlink.wrap<WorkerApi>(workerInstance);
  }
  return workerApi;
}

export function useImageResize() {
  async function resize(file: File, options: ResizeOptions): Promise<Blob> {
    const buffer = await file.arrayBuffer();
    // Pass buffer by clone (not transfer) to avoid Comlink.transfer wrapper issues
    return getWorker().resize(buffer, file.type, options);
  }

  function getOutputFilename(file: File, options: ResizeOptions): string {
    return outputFilename(file.name, options.format);
  }

  return { resize, getOutputFilename };
}
