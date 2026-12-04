<template>
  <div class="lightbox" @click.self="$emit('close')" @keydown.esc="$emit('close')" tabindex="0">
    <button class="btn-close" @click="$emit('close')">✕</button>
    <button class="btn-prev" :disabled="current === 0" @click="current--">‹</button>
    <div class="lightbox-content">
      <img v-if="resolvedSrc" :src="resolvedSrc" :alt="names[current]" />
      <div v-else class="loading-spinner">Loading…</div>
      <p class="caption">{{ names[current] }} ({{ current + 1 }} / {{ images.length }})</p>
    </div>
    <button class="btn-next" :disabled="current === images.length - 1" @click="current++">›</button>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import { usePhotoUrl } from '@/composables/usePhotoUrl';

const props = defineProps<{ images: string[]; names: string[]; index: number }>();
defineEmits<{ close: [] }>();

const { getPhotoUrl } = usePhotoUrl();
const current = ref(props.index);
const resolvedSrc = ref<string | null>(null);

async function resolve(idx: number) {
  resolvedSrc.value = null;
  resolvedSrc.value = await getPhotoUrl(props.images[idx]);
  // Pre-fetch neighbors
  if (idx > 0) getPhotoUrl(props.images[idx - 1]);
  if (idx < props.images.length - 1) getPhotoUrl(props.images[idx + 1]);
}

onMounted(() => resolve(current.value));
watch(current, resolve);
watch(() => props.index, (v) => { current.value = v; });
</script>

<style scoped>
.lightbox {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
  outline: none;
}

.lightbox-content {
  max-width: 90vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.lightbox-content img {
  max-width: 90vw;
  max-height: 85vh;
  object-fit: contain;
}

.loading-spinner {
  color: #aaa;
  font-size: 0.9rem;
  min-height: 200px;
  display: flex;
  align-items: center;
}

.caption {
  color: #aaa;
  font-size: 0.85rem;
}

.btn-close {
  position: absolute;
  top: 1rem;
  right: 1rem;
  background: rgba(255, 255, 255, 0.1);
  border: none;
  color: #fff;
  font-size: 1.2rem;
  padding: 0.3rem 0.6rem;
  border-radius: 0.3rem;
}

.btn-prev,
.btn-next {
  background: rgba(255, 255, 255, 0.1);
  border: none;
  color: #fff;
  font-size: 2rem;
  padding: 0.5rem 0.75rem;
  border-radius: 0.3rem;
  position: absolute;
}

.btn-prev {
  left: 1rem;
}

.btn-next {
  right: 1rem;
}

.btn-prev:disabled,
.btn-next:disabled {
  opacity: 0.3;
}

@media (max-width: 720px) {
  /* Keep the close button below the status bar */
  .btn-close {
    top: calc(max(var(--safe-top), 1.5rem) + 0.5rem);
  }
}
</style>
