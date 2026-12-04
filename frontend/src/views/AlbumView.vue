<template>
  <div v-if="album" class="album-view">
    <div class="album-header">
      <RouterLink to="/" class="back-link">← Albums</RouterLink>
      <h1 data-testid="album-title">{{ album.title }}</h1>
      <RouterLink :to="`/album/${albumId}/upload`" class="btn-primary" data-testid="upload-btn">
        + Upload photos
      </RouterLink>
    </div>

    <!-- Sub-albums -->
    <section v-if="subAlbums.length > 0" class="section">
      <h2>Sub-albums</h2>
      <AlbumList :albums="subAlbums" />
    </section>

    <!-- Two-column layout: photos + info editor -->
    <div class="album-content">
      <section class="photos-section">
        <h2>Photos ({{ album.images.length }})</h2>
        <PhotoGrid :album="album" @deleted="onDeleted" />
      </section>

      <aside class="info-section">
        <h2>Album info</h2>
        <InfoEditor :album-id="albumId" />
      </aside>
    </div>
  </div>
  <div v-else-if="loading" class="loading">Loading…</div>
  <div v-else class="error">Album not found: {{ albumId }}</div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useAlbumsStore } from '@/stores/albums';
import AlbumList from '@/components/albums/AlbumList.vue';
import PhotoGrid from '@/components/photos/PhotoGrid.vue';
import InfoEditor from '@/components/info/InfoEditor.vue';

const route = useRoute();
const albumsStore = useAlbumsStore();

const albumId = computed(() => route.params.id as string);
const album = computed(() => albumsStore.getAlbum(albumId.value));
const loading = computed(() => albumsStore.loading);
const subAlbums = computed(() => albumsStore.childAlbums(albumId.value));

onMounted(async () => {
  if (albumsStore.albums.length === 0) await albumsStore.refresh();
});

async function onDeleted() {
  await albumsStore.refresh();
}
</script>

<style scoped>
.album-header {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.album-header h1 {
  flex: 1;
  font-size: 1.5rem;
}

.back-link {
  color: #aaa;
  font-size: 0.9rem;
}

.section {
  margin-bottom: 1.5rem;
}

h2 {
  font-size: 1.1rem;
  margin-bottom: 0.75rem;
  color: #aaa;
}

.album-content {
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 2rem;
  align-items: start;
}

@media (max-width: 900px) {
  .album-content {
    grid-template-columns: 1fr;
  }
}

.loading,
.error {
  padding: 2rem;
  text-align: center;
  color: #aaa;
}

.btn-primary {
  background: #2563eb;
  color: #fff;
  border-radius: 0.4rem;
  padding: 0.5rem 1rem;
  font-size: 0.9rem;
  font-weight: 500;
}

.btn-primary:hover {
  background: #1d4ed8;
  text-decoration: none;
}

.album-header {
  flex-wrap: wrap;
}

@media (max-width: 720px) {
  .album-header h1 {
    font-size: 1.25rem;
  }
}
</style>
