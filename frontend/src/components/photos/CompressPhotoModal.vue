<template>
  <div class="overlay" @click.self="!compressing && $emit('close')">
    <div class="dialog">
      <div class="dialog-header">
        <h3>Compresser {{ name }}</h3>
        <button :disabled="compressing" @click="$emit('close')">✕</button>
      </div>

      <div class="preview-row">
        <img v-if="previewSrc" :src="previewSrc" :alt="name" class="preview-img" />
        <div class="size-info">
          <span class="size-label">Taille actuelle</span>
          <span class="size-value">{{ originalSize !== undefined ? formatSize(originalSize) : '—' }}</span>
          <template v-if="compressedSize !== null">
            <span class="size-label">Après compression</span>
            <span class="size-value" :class="{ smaller: compressedSize < (originalSize ?? Infinity) }">
              {{ formatSize(compressedSize) }}
              <span v-if="originalSize" class="ratio">
                ({{ Math.round((compressedSize / originalSize) * 100) }}%)
              </span>
            </span>
          </template>
        </div>
      </div>

      <ResizeOptions :model-value="options" @update:model-value="options = $event" />

      <div v-if="compressing" class="progress-wrap">
        <div class="progress-bar">
          <div class="progress-fill" :style="{ width: progress + '%' }"></div>
        </div>
        <span class="progress-label">{{ progressLabel }}</span>
      </div>

      <div v-if="errorMsg" class="error">{{ errorMsg }}</div>

      <div v-if="done" class="success">Compression terminée.</div>

      <div class="dialog-footer">
        <button class="btn-secondary" :disabled="compressing" @click="$emit('close')">
          {{ done ? 'Fermer' : 'Annuler' }}
        </button>
        <button class="btn-primary" :disabled="compressing || done" @click="compress">
          {{ compressing ? 'En cours…' : 'Compresser' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { errorMessage } from '@/utils/errors';
import { ref, onMounted } from 'vue';
import ResizeOptions from '@/components/upload/ResizeOptions.vue';
import { useImageResize } from '@/composables/useImageResize';
import { usePhotoUrl } from '@/composables/usePhotoUrl';
import { uploadPhoto, deletePhoto } from '@/api/upload';
import { formatSize } from '@/utils/resizeUtils';
import { DEFAULT_RESIZE } from '@/stores/uploadQueue';
import { invoke } from '@tauri-apps/api/core';
import type { ResizeOptions as ResizeOptionsType } from '@/types';

const props = defineProps<{
  albumId: string;
  name: string;
  url: string;
  originalSize?: number;
}>();
const emit = defineEmits<{ close: []; done: [newName: string] }>();

const { resize, getOutputFilename } = useImageResize();
const { getPhotoUrl } = usePhotoUrl();

const options = ref<ResizeOptionsType>({ ...DEFAULT_RESIZE });
const compressing = ref(false);
const progress = ref(0);
const progressLabel = ref('');
const compressedSize = ref<number | null>(null);
const errorMsg = ref<string | null>(null);
const done = ref(false);
const previewSrc = ref<string | null>(null);

onMounted(async () => {
  previewSrc.value = await getPhotoUrl(props.url);
});

async function compress() {
  compressing.value = true;
  errorMsg.value = null;
  compressedSize.value = null;
  progress.value = 0;
  progressLabel.value = 'Téléchargement…';

  try {
    // 1. Download original image via Tauri command → data-URL → Blob
    const dataUrl = await invoke<string>('read_photo', { ftpPath: props.url });
    const resp = await fetch(dataUrl);
    const blob = await resp.blob();

    // 2. Convert to File for the resize worker
    const file = new File([blob], props.name, { type: blob.type });

    progressLabel.value = 'Compression…';
    progress.value = 10;

    // 3. Resize
    const resized = await resize(file, { ...options.value });
    compressedSize.value = resized.size;
    const newName = getOutputFilename(file, { ...options.value });

    progress.value = 30;
    progressLabel.value = 'Upload…';

    // 4. Upload compressed version
    await uploadPhoto(props.albumId, resized, newName, (pct) => {
      progress.value = 30 + Math.round(pct * 0.7);
    });

    // 5. If filename changed, delete original
    if (newName !== props.name) {
      await deletePhoto(props.albumId, props.name);
    }

    progress.value = 100;
    done.value = true;
    emit('done', newName);
  } catch (err) {
    errorMsg.value = errorMessage(err, 'Erreur inconnue');
  } finally {
    compressing.value = false;
  }
}
</script>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
}

.dialog {
  background: #1a1a1a;
  border: 1px solid #444;
  border-radius: 0.75rem;
  padding: 1.25rem;
  width: 90vw;
  max-width: 520px;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.dialog-header h3 {
  font-size: 1rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 85%;
}

.dialog-header button {
  background: none;
  border: none;
  color: #aaa;
  font-size: 1.1rem;
}

.preview-row {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}

.preview-img {
  width: 80px;
  height: 80px;
  object-fit: cover;
  border-radius: 0.4rem;
  flex-shrink: 0;
}

.size-info {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.2rem 0.75rem;
  align-items: baseline;
  font-size: 0.85rem;
}

.size-label {
  color: #888;
}

.size-value {
  color: #e0e0e0;
  font-weight: 500;
}

.size-value.smaller {
  color: #86efac;
}

.ratio {
  font-size: 0.75rem;
  color: #888;
  margin-left: 0.3rem;
}

.progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.progress-bar {
  height: 4px;
  background: #333;
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: #2563eb;
  transition: width 0.2s;
}

.progress-label {
  font-size: 0.75rem;
  color: #888;
}

.error {
  color: #fca5a5;
  font-size: 0.85rem;
}

.success {
  color: #bbf7d0;
  font-size: 0.85rem;
  background: #052e16;
  border: 1px solid #166534;
  border-radius: 0.4rem;
  padding: 0.4rem 0.75rem;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-primary {
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 0.4rem;
  padding: 0.45rem 0.9rem;
  font-size: 0.9rem;
}

.btn-primary:disabled {
  opacity: 0.5;
}

.btn-secondary {
  background: #333;
  color: #e0e0e0;
  border: none;
  border-radius: 0.4rem;
  padding: 0.45rem 0.9rem;
  font-size: 0.9rem;
}

.btn-secondary:disabled {
  opacity: 0.5;
}
</style>
