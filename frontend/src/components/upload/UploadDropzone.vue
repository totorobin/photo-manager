<template>
  <div
    class="dropzone"
    :class="{ dragover }"
    @dragover.prevent="dragover = true"
    @dragleave.prevent="dragover = false"
    @drop.prevent="onDrop"
    @click="fileInput?.click()"
    data-testid="upload-dropzone"
  >
    <input ref="fileInput" type="file" multiple accept="image/*" class="hidden-input" @change="onInputChange" />
    <div class="dropzone-content">
      <div class="dropzone-icon">📸</div>
      <p>Drop photos here or <span class="link">click to browse</span></p>
      <p class="hint">JPEG, PNG, WebP, GIF, BMP, SVG</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

const emit = defineEmits<{ 'files-selected': [files: File[]] }>();
const dragover = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);

function onDrop(e: DragEvent) {
  dragover.value = false;
  const files = Array.from(e.dataTransfer?.files || []).filter((f) =>
    f.type.startsWith('image/')
  );
  if (files.length) emit('files-selected', files);
}

function onInputChange(e: Event) {
  const files = Array.from((e.target as HTMLInputElement).files || []);
  if (files.length) emit('files-selected', files);
  // Reset input so same file can be re-selected
  if (fileInput.value) fileInput.value.value = '';
}
</script>

<style scoped>
.dropzone {
  border: 2px dashed #444;
  border-radius: 0.75rem;
  padding: 3rem 2rem;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
  background: #1a1a1a;
}

.dropzone:hover,
.dropzone.dragover {
  border-color: #60a5fa;
  background: #1e2a3a;
}

.hidden-input {
  display: none;
}

.dropzone-icon {
  font-size: 2.5rem;
  margin-bottom: 0.75rem;
}

p {
  color: #aaa;
  margin-bottom: 0.4rem;
}

.link {
  color: #60a5fa;
  text-decoration: underline;
}

.hint {
  font-size: 0.8rem;
  color: #666;
}

@media (max-width: 720px) {
  .dropzone {
    padding: 2rem 1rem;
  }
}
</style>
