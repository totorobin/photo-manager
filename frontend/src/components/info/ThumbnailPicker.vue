<template>
  <div class="picker-overlay" @click.self="$emit('close')">
    <div class="picker-dialog" data-testid="thumbnail-picker">
      <div class="picker-header">
        <h3>Choose Thumbnail</h3>
        <button @click="$emit('close')">✕</button>
      </div>
      <div v-if="groups.length === 0" class="empty">No photos available.</div>
      <div v-else class="picker-body">
        <section v-for="group in groups" :key="group.prefix" class="picker-group">
          <h4 class="group-title">{{ group.label }}</h4>
          <div class="picker-grid">
            <button
              v-for="item in group.items"
              :key="item.value"
              class="picker-item"
              :class="{ selected: item.value === selected }"
              :data-testid="`thumb-pick-${item.index}`"
              :title="item.value"
              @click="$emit('select', item.value)"
            >
              <PickerThumb :path="item.preview" :alt="item.name" />
              <span class="picker-name">{{ item.name }}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import PickerThumb from './PickerThumb.vue';
import type { Album } from '@/types';

const props = defineProps<{
  album: Album;
  /** Albums nested under `album`, at any depth. */
  descendants: Album[];
  /** Current value: `photo.jpg` or a path relative to the album (`sub/photo.jpg`). */
  selected: string;
}>();
defineEmits<{ select: [value: string]; close: [] }>();

interface PickItem {
  value: string;
  name: string;
  preview: string;
  index: number;
}

const groups = computed(() => {
  let index = 0;
  const sources = [props.album, ...props.descendants];
  return sources
    .map((a) => {
      const prefix = a.id === props.album.id ? '' : a.id.slice(props.album.id.length + 1) + '/';
      const items: PickItem[] = a.imageNames.map((name, i) => ({
        value: prefix + name,
        name,
        // Prefer the small thumbs/ version when the server has one
        preview: a.thumbs[i] ?? a.images[i],
        index: index++,
      }));
      return { prefix, label: prefix ? `${a.title} — ${prefix.slice(0, -1)}` : 'This album', items };
    })
    .filter((g) => g.items.length > 0);
});
</script>

<style scoped>
.picker-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 150;
}

.picker-dialog {
  background: #1a1a1a;
  border: 1px solid #444;
  border-radius: 0.75rem;
  padding: 1.25rem;
  width: 90vw;
  max-width: 640px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.picker-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.picker-header button {
  background: none;
  border: none;
  color: #aaa;
  font-size: 1.1rem;
}

.picker-body {
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.group-title {
  font-size: 0.8rem;
  font-weight: 500;
  color: #aaa;
  margin-bottom: 0.4rem;
}

.picker-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 0.5rem;
}

.picker-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  background: #0f0f0f;
  border: 2px solid transparent;
  border-radius: 0.4rem;
  padding: 0.3rem;
  cursor: pointer;
  transition: border-color 0.15s;
}

.picker-item.selected {
  border-color: #2563eb;
}

.picker-item:hover {
  border-color: #60a5fa;
}

.picker-name {
  font-size: 0.7rem;
  color: #aaa;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.empty {
  color: #666;
  text-align: center;
  padding: 2rem;
}
</style>
