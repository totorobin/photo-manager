<template>
  <div class="resize-options">
    <div class="row">
      <div class="field">
        <label>Format</label>
        <select data-testid="resize-format" :value="modelValue.format" @change="update('format', ($event.target as HTMLSelectElement).value as ImageFormat)">
          <option value="webp">WebP (recommended)</option>
          <option value="jpeg">JPEG</option>
          <option value="none">No processing (upload as is)</option>
        </select>
      </div>
    </div>
    <template v-if="modelValue.format !== 'none'">
      <div class="row">
        <div class="field">
          <label>Max width (px)</label>
          <input type="number" :value="modelValue.maxWidth" min="100" max="10000" @change="update('maxWidth', +($event.target as HTMLInputElement).value)" />
        </div>
        <div class="field">
          <label>Max height (px)</label>
          <input type="number" :value="modelValue.maxHeight" min="100" max="10000" @change="update('maxHeight', +($event.target as HTMLInputElement).value)" />
        </div>
      </div>
      <div class="row">
        <div class="field">
          <label>Quality: {{ Math.round(modelValue.quality * 100) }}%</label>
          <input
            type="range"
            :value="modelValue.quality"
            min="0.1"
            max="1"
            step="0.01"
            @input="update('quality', +($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ImageFormat, ResizeOptions } from '@/types';

const props = defineProps<{ modelValue: ResizeOptions }>();
const emit = defineEmits<{ 'update:modelValue': [v: ResizeOptions] }>();

function update(key: keyof ResizeOptions, value: ResizeOptions[keyof ResizeOptions]) {
  emit('update:modelValue', { ...props.modelValue, [key]: value });
}
</script>

<style scoped>
.resize-options {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.row {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  flex: 1;
  min-width: 140px;
}

label {
  font-size: 0.8rem;
  color: #aaa;
}

input[type='number'],
select {
  background: #0f0f0f;
  border: 1px solid #444;
  border-radius: 0.4rem;
  padding: 0.4rem 0.6rem;
  color: #e0e0e0;
  font-size: 0.85rem;
}

input[type='range'] {
  accent-color: #2563eb;
}
</style>
