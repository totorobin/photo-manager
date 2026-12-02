import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { UploadTask, ResizeOptions } from '@/types';

export const DEFAULT_RESIZE: ResizeOptions = {
  maxWidth: 3000,
  maxHeight: 3000,
  quality: 0.85,
  format: 'original',
};

export const useUploadQueueStore = defineStore('uploadQueue', () => {
  const tasks = ref<UploadTask[]>([]);

  const pendingCount = computed(() => tasks.value.filter((t) => t.status === 'pending').length);
  const activeCount = computed(
    () => tasks.value.filter((t) => t.status === 'resizing' || t.status === 'uploading').length
  );
  const doneCount = computed(() => tasks.value.filter((t) => t.status === 'done').length);
  const errorCount = computed(() => tasks.value.filter((t) => t.status === 'error').length);
  const hasActive = computed(() => activeCount.value > 0);
  const isEmpty = computed(() => tasks.value.length === 0);

  function enqueue(albumId: string, files: File[], resizeOptions: ResizeOptions = DEFAULT_RESIZE) {
    for (const file of files) {
      tasks.value.push({
        id: crypto.randomUUID(),
        albumId,
        file,
        filename: file.name,
        status: 'pending',
        progress: 0,
        resizeOptions: { ...resizeOptions },
      });
    }
  }

  function updateTask(id: string, patch: Partial<UploadTask>) {
    const idx = tasks.value.findIndex((t) => t.id === id);
    if (idx >= 0) Object.assign(tasks.value[idx], patch);
  }

  function removeTask(id: string) {
    tasks.value = tasks.value.filter((t) => t.id !== id);
  }

  function retryTask(id: string) {
    updateTask(id, { status: 'pending', progress: 0, error: undefined });
  }

  function clearDone() {
    tasks.value = tasks.value.filter((t) => t.status !== 'done');
  }

  function nextPending(): UploadTask | undefined {
    return tasks.value.find((t) => t.status === 'pending');
  }

  return {
    tasks,
    pendingCount,
    activeCount,
    doneCount,
    errorCount,
    hasActive,
    isEmpty,
    enqueue,
    updateTask,
    removeTask,
    retryTask,
    clearDone,
    nextPending,
  };
});
