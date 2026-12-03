import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { fetchInfo, saveInfo } from '@/api/info';
import type { InfoMd } from '@/types';
import { errorMessage } from '@/utils/errors';

const EMPTY: Omit<InfoMd, 'raw'> = { title: '', date: '', author: '', lieu: '', thumbnail: '' };

export const useInfoEditorStore = defineStore('infoEditor', () => {
  const albumId = ref<string | null>(null);
  const fields = ref<Omit<InfoMd, 'raw'>>({ ...EMPTY });
  const original = ref<Omit<InfoMd, 'raw'>>({ ...EMPTY });
  const loading = ref(false);
  const saving = ref(false);
  const error = ref<string | null>(null);

  const isDirty = computed(() =>
    JSON.stringify(fields.value) !== JSON.stringify(original.value)
  );

  async function load(id: string) {
    albumId.value = id;
    loading.value = true;
    error.value = null;
    try {
      const info = await fetchInfo(id);
      const { raw: _raw, ...rest } = info;
      fields.value = { ...rest };
      original.value = { ...rest };
    } catch (err: any) {
      error.value = errorMessage(err);
    } finally {
      loading.value = false;
    }
  }

  async function save() {
    if (!albumId.value) return;
    saving.value = true;
    error.value = null;
    try {
      await saveInfo(albumId.value, fields.value);
      original.value = { ...fields.value };
    } catch (err: any) {
      error.value = errorMessage(err);
      throw err;
    } finally {
      saving.value = false;
    }
  }

  function reset() {
    fields.value = { ...original.value };
  }

  return { albumId, fields, loading, saving, error, isDirty, load, save, reset };
});
