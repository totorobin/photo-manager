<template>
  <div class="dialog-overlay" @click.self="$emit('close')">
    <div class="dialog" data-testid="create-album-dialog">
      <h2>New Album</h2>
      <form @submit.prevent="handleSubmit">
        <div class="field">
          <label>Folder name (no spaces)</label>
          <input v-model="form.name" required pattern="[A-Za-z0-9_-]+" placeholder="my_album_2024" data-testid="album-name-input" />
        </div>
        <div class="field">
          <label>Title</label>
          <input v-model="form.title" required placeholder="My Album 2024" data-testid="album-title-input" />
        </div>
        <div class="field">
          <label>Parent album (optional)</label>
          <select v-model="form.parentId" data-testid="album-parent-select">
            <option value="">— None (root album) —</option>
            <option v-for="a in albumsStore.albums" :key="a.id" :value="a.id">{{ a.id }}</option>
          </select>
        </div>
        <div v-if="error" class="error">{{ error }}</div>
        <div class="actions">
          <button type="button" class="btn-secondary" @click="$emit('close')">Cancel</button>
          <button type="submit" class="btn-primary" :disabled="loading">
            {{ loading ? 'Creating…' : 'Create' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { errorMessage } from '@/utils/errors';
import { reactive, ref } from 'vue';
import { createAlbum } from '@/api/albums';
import { useAlbumsStore } from '@/stores/albums';

const emit = defineEmits<{ close: []; created: [albumId: string] }>();
const albumsStore = useAlbumsStore();

const form = reactive({ name: '', title: '', parentId: '' });
const loading = ref(false);
const error = ref<string | null>(null);

async function handleSubmit() {
  loading.value = true;
  error.value = null;
  try {
    const { albumId } = await createAlbum({
      name: form.name,
      title: form.title,
      parentId: form.parentId || undefined,
    });
    emit('created', albumId);
  } catch (err) {
    error.value = errorMessage(err);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.dialog-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.dialog {
  background: #1a1a1a;
  border: 1px solid #444;
  border-radius: 0.75rem;
  padding: 1.75rem;
  width: 100%;
  max-width: 420px;
}

h2 {
  margin-bottom: 1.25rem;
}

form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

label {
  font-size: 0.85rem;
  color: #aaa;
}

input,
select {
  background: #0f0f0f;
  border: 1px solid #444;
  border-radius: 0.4rem;
  padding: 0.5rem 0.75rem;
  color: #e0e0e0;
}

.error {
  color: #fca5a5;
  font-size: 0.85rem;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-primary {
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 0.4rem;
  padding: 0.5rem 1rem;
}

.btn-secondary {
  background: #333;
  color: #e0e0e0;
  border: none;
  border-radius: 0.4rem;
  padding: 0.5rem 1rem;
}

/* Keeps the dialog away from the screen edges on a phone */
.dialog-overlay {
  padding: 1rem;
}
</style>
