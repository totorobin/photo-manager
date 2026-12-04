<template>
  <div class="home-view">
    <div class="home-header">
      <h1>Albums</h1>
      <button class="btn-primary" @click="showCreate = true" data-testid="create-album-btn">
        + New album
      </button>
    </div>

    <div v-if="albums.loading" class="loading">Loading albums…</div>
    <div v-else-if="albums.error" class="error">{{ albums.error }}</div>
    <AlbumList v-else :albums="albums.rootAlbums" />

    <AlbumCreateDialog v-if="showCreate" @close="showCreate = false" @created="onCreated" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useAlbumsStore } from '@/stores/albums';
import AlbumList from '@/components/albums/AlbumList.vue';
import AlbumCreateDialog from '@/components/albums/AlbumCreateDialog.vue';

const albums = useAlbumsStore();
const showCreate = ref(false);

onMounted(() => {
  if (albums.albums.length === 0) albums.refresh();
});

function onCreated() {
  showCreate.value = false;
  albums.refresh();
}
</script>

<style scoped>
.home-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.5rem;
}

h1 {
  font-size: 1.6rem;
}

.loading,
.error {
  padding: 2rem;
  text-align: center;
  color: #aaa;
}

.error {
  color: #fca5a5;
}

.btn-primary {
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 0.4rem;
  padding: 0.5rem 1rem;
  font-weight: 500;
}

.btn-primary:hover {
  background: #1d4ed8;
}

.home-header {
  flex-wrap: wrap;
  gap: 0.75rem;
}
</style>
