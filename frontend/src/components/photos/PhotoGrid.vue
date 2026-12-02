<template>
  <div class="photo-grid" data-testid="photo-grid">
    <p v-if="album.images.length === 0" class="empty">No photos in this album.</p>
    <div v-else class="grid">
      <PhotoCard
        v-for="(url, idx) in album.images"
        :key="url"
        :url="url"
        :thumb="album.thumbs[idx]"
        :name="album.imageNames[idx]"
        :size="album.imageSizes?.[idx]"
        @click="lightboxIndex = idx"
        @delete="handleDelete(album.imageNames[idx])"
        @compress="handleCompress(idx)"
      />
    </div>
    <PhotoLightbox
      v-if="lightboxIndex !== null"
      :images="album.images"
      :names="album.imageNames"
      :index="lightboxIndex"
      @close="lightboxIndex = null"
    />
    <CompressPhotoModal
      v-if="compressTarget"
      :album-id="album.id"
      :name="compressTarget.name"
      :url="compressTarget.url"
      :original-size="compressTarget.size"
      @close="compressTarget = null"
      @done="onCompressDone"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import PhotoCard from './PhotoCard.vue';
import PhotoLightbox from './PhotoLightbox.vue';
import CompressPhotoModal from './CompressPhotoModal.vue';
import { deletePhoto } from '@/api/upload';
import type { Album } from '@/types';

const props = defineProps<{ album: Album }>();
const emit = defineEmits<{ deleted: [] }>();

const lightboxIndex = ref<number | null>(null);
const compressTarget = ref<{ name: string; url: string; size?: number } | null>(null);

async function handleDelete(filename: string) {
  if (!confirm(`Delete ${filename}?`)) return;
  await deletePhoto(props.album.id, filename);
  emit('deleted');
}

function handleCompress(idx: number) {
  compressTarget.value = {
    name: props.album.imageNames[idx],
    url: props.album.images[idx],
    size: props.album.imageSizes?.[idx],
  };
}

function onCompressDone() {
  compressTarget.value = null;
  emit('deleted'); // triggers album refresh in parent
}
</script>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 0.5rem;
}

.empty {
  color: #666;
  padding: 2rem;
  text-align: center;
}
</style>
