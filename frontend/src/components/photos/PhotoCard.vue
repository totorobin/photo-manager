<template>
  <div class="photo-card" :data-testid="`photo-card-${name}`">
    <img v-if="resolvedSrc" :src="resolvedSrc" :alt="name" @click="$emit('click')" />
    <div v-else class="photo-placeholder" @click="$emit('click')">
      <span class="placeholder-icon">🖼</span>
    </div>
    <div class="photo-overlay">
      <div class="photo-meta">
        <span class="photo-name">{{ name }}</span>
        <span v-if="size !== undefined" class="photo-size">{{ formatSize(size) }}</span>
      </div>
      <div class="photo-actions">
        <button class="btn-compress" title="Compresser" @click.stop="$emit('compress')">⚡</button>
        <button class="btn-delete" title="Delete" @click.stop="$emit('delete')">✕</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import { usePhotoUrl } from '@/composables/usePhotoUrl';
import { formatSize } from '@/utils/resizeUtils';

const props = defineProps<{ url: string; thumb: string | null; name: string; size?: number }>();
defineEmits<{ click: []; delete: []; compress: [] }>();

const { getPhotoUrl } = usePhotoUrl();
const resolvedSrc = ref<string | null>(null);

async function resolve() {
  resolvedSrc.value = await getPhotoUrl(props.thumb ?? props.url);
}

onMounted(resolve);
watch(() => props.url, resolve);
</script>

<style scoped>
.photo-card {
  position: relative;
  aspect-ratio: 1;
  background: #0f0f0f;
  border-radius: 0.4rem;
  overflow: hidden;
  cursor: pointer;
}

.photo-card img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: opacity 0.15s;
}

.photo-card:hover img {
  opacity: 0.75;
}

.photo-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #1a1a1a;
}

.placeholder-icon {
  font-size: 2rem;
  opacity: 0.3;
}

.photo-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.75));
  padding: 0.5rem 0.4rem 0.4rem;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  opacity: 0;
  transition: opacity 0.15s;
}

.photo-card:hover .photo-overlay {
  opacity: 1;
}

.photo-meta {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
  max-width: 80%;
}

.photo-name {
  font-size: 0.7rem;
  color: #ccc;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.photo-size {
  font-size: 0.65rem;
  color: #888;
}

.photo-actions {
  display: flex;
  gap: 0.25rem;
  flex-shrink: 0;
}

.btn-compress {
  background: rgba(37, 99, 235, 0.8);
  color: #fff;
  border: none;
  border-radius: 0.3rem;
  padding: 0.1rem 0.4rem;
  font-size: 0.75rem;
  line-height: 1.4;
}

.btn-compress:hover {
  background: rgb(37, 99, 235);
}

.btn-delete {
  background: rgba(220, 38, 38, 0.8);
  color: #fff;
  border: none;
  border-radius: 0.3rem;
  padding: 0.1rem 0.4rem;
  font-size: 0.75rem;
  line-height: 1.4;
}

.btn-delete:hover {
  background: rgb(220, 38, 38);
}

/* No hover on touch screens: the actions must always be visible */
@media (hover: none) {
  .photo-overlay {
    opacity: 1;
  }
}
</style>
