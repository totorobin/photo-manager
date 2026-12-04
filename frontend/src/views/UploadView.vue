<template>
  <div class="upload-view">
    <div class="upload-header">
      <RouterLink :to="`/album/${albumId}`" class="back-link">← Back to album</RouterLink>
      <h1>Upload photos to <em>{{ albumId }}</em></h1>
    </div>

    <div class="upload-layout">
      <div class="dropzone-area">
        <UploadDropzone @files-selected="onFilesSelected" />
      </div>

      <div v-if="pendingFiles.length > 0" class="preview-area">
        <div class="preview-header">
          <h2>{{ pendingFiles.length }} file{{ pendingFiles.length !== 1 ? 's' : '' }} selected</h2>
          <div class="preview-actions">
            <button class="btn-secondary" @click="pendingFiles = []">Clear all</button>
            <button class="btn-primary" @click="startUpload" data-testid="start-upload-btn">
              Upload all
            </button>
          </div>
        </div>

        <div class="global-options">
          <strong>Default resize options</strong>
          <ResizeOptions v-model="globalOptions" />
        </div>

        <div class="previews">
          <UploadPreview
            v-for="(item, idx) in pendingFiles"
            :key="idx"
            :file="item.file"
            :options="item.options"
            @update:options="(o) => { item.options = o; }"
            @remove="pendingFiles.splice(idx, 1)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';
import { useUploadQueueStore, DEFAULT_RESIZE } from '@/stores/uploadQueue';
import UploadDropzone from '@/components/upload/UploadDropzone.vue';
import UploadPreview from '@/components/upload/UploadPreview.vue';
import ResizeOptions from '@/components/upload/ResizeOptions.vue';
import type { ResizeOptions as ResizeOptionsType } from '@/types';

const route = useRoute();
const albumId = computed(() => route.params.id as string);
const queue = useUploadQueueStore();

const globalOptions = ref<ResizeOptionsType>({ ...DEFAULT_RESIZE });

interface PendingItem {
  file: File;
  options: ResizeOptionsType;
}

const pendingFiles = ref<PendingItem[]>([]);

function onFilesSelected(files: File[]) {
  for (const file of files) {
    pendingFiles.value.push({ file, options: { ...globalOptions.value } });
  }
}

function startUpload() {
  // Each file keeps the options chosen on its own preview
  for (const item of pendingFiles.value) {
    queue.enqueue(albumId.value, [item.file], item.options);
  }
  pendingFiles.value = [];
}
</script>

<style scoped>
.upload-header {
  margin-bottom: 1.5rem;
}

.upload-header h1 {
  font-size: 1.4rem;
  margin-top: 0.5rem;
}

.upload-header h1 em {
  color: #60a5fa;
  font-style: normal;
}

.back-link {
  color: #aaa;
  font-size: 0.9rem;
}

.upload-layout {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1rem;
}

h2 {
  font-size: 1.1rem;
}

.preview-actions {
  display: flex;
  gap: 0.75rem;
}

.global-options {
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 0.6rem;
  padding: 1rem;
  margin-bottom: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.previews {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.btn-primary {
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 0.4rem;
  padding: 0.5rem 1rem;
  font-weight: 500;
}

.btn-secondary {
  background: #333;
  color: #e0e0e0;
  border: none;
  border-radius: 0.4rem;
  padding: 0.5rem 1rem;
}

.preview-header {
  flex-wrap: wrap;
  gap: 0.75rem;
}
</style>
