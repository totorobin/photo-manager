<template>
  <div class="info-editor" data-testid="info-editor">
    <div v-if="store.loading" class="loading">Loading…</div>
    <form v-else @submit.prevent="handleSave">
      <div class="field">
        <label>Title</label>
        <input v-model="store.fields.title" placeholder="Album title" data-testid="info-title" />
      </div>
      <div class="field">
        <label>Date</label>
        <input v-model="store.fields.date" placeholder="20 Juin 2020" data-testid="info-date" />
      </div>
      <div class="field">
        <label>Author</label>
        <input v-model="store.fields.author" placeholder="Name" data-testid="info-author" />
      </div>
      <div class="field">
        <label>Location</label>
        <input v-model="store.fields.lieu" placeholder="Paris" data-testid="info-lieu" />
      </div>
      <div class="field">
        <label>Thumbnail</label>
        <div class="thumb-row">
          <input v-model="store.fields.thumbnail" placeholder="photo.jpg" data-testid="info-thumbnail" readonly />
          <button type="button" class="btn-secondary" @click="showPicker = true">Choose</button>
        </div>
      </div>

      <div v-if="savedMsg" class="success" data-testid="save-success">{{ savedMsg }}</div>
      <div v-if="store.error" class="error">{{ store.error }}</div>

      <div class="actions">
        <span v-if="store.isDirty" class="unsaved" data-testid="unsaved-indicator">Unsaved changes</span>
        <button type="button" class="btn-secondary" :disabled="!store.isDirty" @click="store.reset()">Reset</button>
        <button type="submit" class="btn-primary" :disabled="store.saving || !store.isDirty" data-testid="save-btn">
          {{ store.saving ? 'Saving…' : 'Save' }}
        </button>
      </div>
    </form>

    <ThumbnailPicker
      v-if="showPicker && album"
      :album="album"
      :descendants="descendants"
      :selected="store.fields.thumbnail"
      @select="onSelectThumb"
      @close="showPicker = false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useInfoEditorStore } from '@/stores/infoEditor';
import { useAlbumsStore } from '@/stores/albums';
import ThumbnailPicker from './ThumbnailPicker.vue';

const props = defineProps<{ albumId: string }>();
const store = useInfoEditorStore();
const albumsStore = useAlbumsStore();
const showPicker = ref(false);
const savedMsg = ref<string | null>(null);

const album = computed(() => albumsStore.getAlbum(props.albumId));
const descendants = computed(() => albumsStore.descendantAlbums(props.albumId));

onMounted(() => store.load(props.albumId));
watch(() => props.albumId, (id) => store.load(id));

async function handleSave() {
  try {
    await store.save();
    await albumsStore.refresh();
    savedMsg.value = 'Saved successfully';
    setTimeout(() => { savedMsg.value = null; }, 3000);
  } catch {
    // The store already exposes the error (store.error)
  }
}

function onSelectThumb(name: string) {
  store.fields.thumbnail = name;
  showPicker.value = false;
}
</script>

<style scoped>
.info-editor {
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 0.6rem;
  padding: 1.25rem;
}

form {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

label {
  font-size: 0.8rem;
  color: #aaa;
}

input {
  background: #0f0f0f;
  border: 1px solid #444;
  border-radius: 0.4rem;
  padding: 0.45rem 0.7rem;
  color: #e0e0e0;
  outline: none;
  font-size: 0.9rem;
}

input:focus {
  border-color: #60a5fa;
}

.thumb-row {
  display: flex;
  gap: 0.5rem;
}

.thumb-row input {
  flex: 1;
}

.actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  justify-content: flex-end;
  padding-top: 0.25rem;
}

.unsaved {
  font-size: 0.8rem;
  color: #fbbf24;
  margin-right: auto;
}

.success {
  color: #bbf7d0;
  font-size: 0.85rem;
  background: #052e16;
  border: 1px solid #166534;
  border-radius: 0.4rem;
  padding: 0.4rem 0.75rem;
}

.error {
  color: #fca5a5;
  font-size: 0.85rem;
}

.btn-primary {
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 0.4rem;
  padding: 0.45rem 0.9rem;
  font-size: 0.9rem;
}

.btn-secondary {
  background: #333;
  color: #e0e0e0;
  border: none;
  border-radius: 0.4rem;
  padding: 0.45rem 0.9rem;
  font-size: 0.9rem;
}

.loading {
  color: #666;
  padding: 1rem;
  text-align: center;
}

.actions {
  flex-wrap: wrap;
}
</style>
