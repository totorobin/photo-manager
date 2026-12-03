import { watch, toRaw } from 'vue';
import { useUploadQueueStore } from '@/stores/uploadQueue';
import { useImageResize } from './useImageResize';
import { uploadPhoto } from '@/api/upload';
import { useAlbumsStore } from '@/stores/albums';
import { errorMessage } from '@/utils/errors';

export function useUploadQueue() {
  const queue = useUploadQueueStore();
  const { resize, getOutputFilename } = useImageResize();
  const albumsStore = useAlbumsStore();

  let processing = false;

  async function processNext() {
    if (processing) return;
    const task = queue.nextPending();
    if (!task) return;

    processing = true;
    try {
      // Step 1: resize
      console.log('[UploadQueue] Resizing task:', task.id, task.filename);
      queue.updateTask(task.id, { status: 'resizing', progress: 0 });
      const rawFile = toRaw(task.file);
      console.log('[UploadQueue] Raw file:', rawFile?.constructor?.name, rawFile?.name, rawFile?.size);
      const blob = await resize(rawFile, toRaw(task.resizeOptions));
      const filename = getOutputFilename(rawFile, toRaw(task.resizeOptions));
      console.log('[UploadQueue] Resize done. Blob:', blob.size, 'filename:', filename);
      queue.updateTask(task.id, { filename, status: 'uploading', progress: 0, resizedSize: blob.size });

      // Step 2: upload
      console.log('[UploadQueue] Uploading to album:', task.albumId);
      await uploadPhoto(task.albumId, blob, filename, (pct) => {
        queue.updateTask(task.id, { progress: pct });
      });

      console.log('[UploadQueue] Upload done:', filename);
      queue.updateTask(task.id, { status: 'done', progress: 100 });
      await albumsStore.refresh();
    } catch (err: any) {
      console.error('[UploadQueue] Error on task', task.id, ':', err);
      queue.updateTask(task.id, { status: 'error', error: errorMessage(err) });
    } finally {
      processing = false;
      // Process next pending task
      const next = queue.nextPending();
      if (next) processNext();
    }
  }

  // Auto-start processing when new pending tasks appear
  // { immediate: true } handles the case where tasks are already queued before the watcher mounts
  watch(
    () => queue.pendingCount,
    (count) => {
      if (count > 0 && !processing) processNext();
    },
    { immediate: true }
  );

  return { processNext };
}
