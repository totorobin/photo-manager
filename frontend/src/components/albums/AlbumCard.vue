<template>
  <RouterLink class="album-card" :to="`/album/${album.id}`" :data-testid="`album-card-${album.id}`">
    <div class="album-thumb">
      <img v-if="resolvedThumb" :src="resolvedThumb" :alt="album.title" />
      <div v-else class="no-thumb">📷</div>
    </div>
    <div class="album-info">
      <span class="album-title">{{ album.title }}</span>
      <span class="album-meta">{{ album.images.length }} photo{{ album.images.length !== 1 ? 's' : '' }}</span>
      <span v-if="album.date" class="album-meta">{{ album.date }}</span>
    </div>
  </RouterLink>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue';
import { usePhotoUrl } from '@/composables/usePhotoUrl';
import type { Album } from '@/types';

const props = defineProps<{ album: Album }>();
const { getPhotoUrl } = usePhotoUrl();
const resolvedThumb = ref<string | null>(null);

async function resolve() {
  const src = props.album.thumbnailThumb ?? props.album.thumbnail ?? null;
  resolvedThumb.value = await getPhotoUrl(src);
}

onMounted(resolve);
watch(() => props.album.thumbnail, resolve);
</script>

<style scoped>
.album-card {
  display: flex;
  flex-direction: column;
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 0.6rem;
  overflow: hidden;
  color: inherit;
  transition: border-color 0.15s;
}

.album-card:hover {
  border-color: #60a5fa;
  text-decoration: none;
}

.album-thumb {
  aspect-ratio: 4/3;
  background: #0f0f0f;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.album-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.no-thumb {
  font-size: 2.5rem;
  opacity: 0.3;
}

.album-info {
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.album-title {
  font-weight: 600;
  font-size: 0.95rem;
}

.album-meta {
  font-size: 0.8rem;
  color: #888;
}
</style>
