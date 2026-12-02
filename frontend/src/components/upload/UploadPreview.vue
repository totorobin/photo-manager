<template>
  <div class="upload-preview" data-testid="upload-preview">
    <img :src="previewUrl" :alt="file.name" class="preview-img" />
    <div class="preview-info">
      <span class="preview-name">{{ file.name }}</span>
      <span class="preview-size">{{ (file.size / 1024).toFixed(0) }} KB</span>
    </div>
    <div class="preview-options">
      <ResizeOptions :model-value="options" @update:model-value="$emit('update:options', $event)" />
    </div>
    <button class="btn-remove" title="Remove" @click="$emit('remove')">✕</button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import ResizeOptions from './ResizeOptions.vue';
import type { ResizeOptions as ResizeOptionsType } from '@/types';

const props = defineProps<{ file: File; options: ResizeOptionsType }>();
defineEmits<{ 'update:options': [v: ResizeOptionsType]; remove: [] }>();

const previewUrl = computed(() => URL.createObjectURL(props.file));
</script>

<style scoped>
.upload-preview {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 0.6rem;
  padding: 0.75rem;
  position: relative;
}

.preview-img {
  width: 80px;
  height: 80px;
  object-fit: cover;
  border-radius: 0.4rem;
  flex-shrink: 0;
}

.preview-info {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 100px;
}

.preview-name {
  font-size: 0.85rem;
  font-weight: 500;
  word-break: break-all;
}

.preview-size {
  font-size: 0.8rem;
  color: #888;
}

.preview-options {
  flex: 1;
}

.btn-remove {
  background: none;
  border: none;
  color: #888;
  font-size: 1rem;
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
}

.btn-remove:hover {
  color: #fca5a5;
}
</style>
