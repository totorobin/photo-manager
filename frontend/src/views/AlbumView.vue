<template>
  <div v-if="album" class="album-view">
    <div class="album-header">
      <RouterLink to="/" class="back-link">← Albums</RouterLink>
      <h1 data-testid="album-title">{{ album.title }}</h1>
      <RouterLink :to="`/album/${albumId}/upload`" class="btn-primary" data-testid="upload-btn">
        + Upload photos
      </RouterLink>
      <button class="btn-danger" :disabled="deleting" data-testid="delete-album-btn" @click="onDeleteAlbum">
        Delete album
      </button>
    </div>
    <p v-if="deleteError" class="delete-error" role="alert">{{ deleteError }}</p>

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
  <div v-else-if="loading || deleting" class="loading">Loading…</div>
  <div v-else class="error">Album not found: {{ albumId }}</div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAlbumsStore } from '@/stores/albums';
import AlbumList from '@/components/albums/AlbumList.vue';
import PhotoGrid from '@/components/photos/PhotoGrid.vue';
import InfoEditor from '@/components/info/InfoEditor.vue';
import { errorMessage } from '@/utils/errors';

const route = useRoute();
const router = useRouter();
const albumsStore = useAlbumsStore();

const albumId = computed(() => route.params.id as string);
const album = computed(() => albumsStore.getAlbum(albumId.value));
const loading = computed(() => albumsStore.loading);
const subAlbums = computed(() => albumsStore.childAlbums(albumId.value));
const parentId = computed(() => albumId.value.split('/').slice(0, -1).join('/'));

const deleting = ref(false);
const deleteError = ref<string | null>(null);

onMounted(async () => {
  if (albumsStore.albums.length === 0) await albumsStore.refresh();
});

async function onDeleted() {
  await albumsStore.refresh();
}

async function onDeleteAlbum() {
  if (!album.value) return;
  if (!confirm(`Delete "${album.value.title}" with all its photos and sub-albums? This cannot be undone.`)) return;
  deleting.value = true;
  deleteError.value = null;
  try {
    await albumsStore.removeAlbum(albumId.value);
    // Back to the parent album, or to the home page for a root album
    await router.push(parentId.value ? `/album/${parentId.value}` : '/');
  } catch (err) {
    deleteError.value = errorMessage(err);
  } finally {
    deleting.value = false;
  }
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

.btn-danger {
  background: transparent;
  color: #fca5a5;
  border: 1px solid #7f1d1d;
  border-radius: 0.4rem;
  padding: 0.5rem 1rem;
  font-size: 0.9rem;
  font-weight: 500;
}

.btn-danger:hover {
  border-color: #b91c1c;
}

.delete-error {
  color: #fca5a5;
  margin-bottom: 1rem;
}

@media (max-width: 720px) {
  .album-header h1 {
    font-size: 1.25rem;
  }
}
</style>
