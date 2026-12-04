<template>
  <div class="album-list" data-testid="album-list">
    <p v-if="albums.length === 0" class="empty">No albums found.</p>
    <div v-else class="album-grid">
      <AlbumCard v-for="album in albums" :key="album.id" :album="album" />
    </div>
  </div>
</template>

<script setup lang="ts">
import AlbumCard from './AlbumCard.vue';
import type { Album } from '@/types';

defineProps<{ albums: Album[] }>();
</script>

<style scoped>
.album-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 1rem;
}

.empty {
  color: #666;
  text-align: center;
  padding: 3rem;
}
@media (max-width: 720px) {
  /* Two album cards per row on a phone */
  .album-grid {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 0.75rem;
  }
}
</style>
