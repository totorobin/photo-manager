import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { fetchAlbums } from '@/api/albums';
import type { Album } from '@/types';
import { compareAlbums } from '@/utils/albumSort';
import { errorMessage } from '@/utils/errors';

export const useAlbumsStore = defineStore('albums', () => {
  const albums = ref<Album[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const albumMap = computed(() => {
    const map = new Map<string, Album>();
    for (const a of albums.value) map.set(a.id, a);
    return map;
  });

  const rootAlbums = computed(() =>
    albums.value.filter((a) => !a.id.includes('/')).sort(compareAlbums)
  );

  function childAlbums(parentId: string) {
    return albums.value
      .filter((a) => {
        const parts = a.id.split('/');
        return parts.length > 1 && parts.slice(0, -1).join('/') === parentId;
      })
      .sort(compareAlbums);
  }

  /** All albums nested (at any depth) under `parentId`, in scan order. */
  function descendantAlbums(parentId: string) {
    return albums.value.filter((a) => a.id.startsWith(parentId + '/'));
  }

  async function refresh() {
    loading.value = true;
    error.value = null;
    try {
      albums.value = await fetchAlbums();
    } catch (err: any) {
      error.value = errorMessage(err);
    } finally {
      loading.value = false;
    }
  }

  function reset() {
    albums.value = [];
    error.value = null;
  }

  function getAlbum(id: string): Album | undefined {
    return albumMap.value.get(id);
  }

  return { albums, loading, error, rootAlbums, albumMap, childAlbums, descendantAlbums, refresh, reset, getAlbum };
});
