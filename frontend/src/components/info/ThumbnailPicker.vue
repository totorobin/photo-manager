<template>
  <div class="picker-overlay" @click.self="$emit('close')">
    <div class="picker-dialog" data-testid="thumbnail-picker">
      <div class="picker-header">
        <h3>Choose Thumbnail</h3>
        <button @click="$emit('close')">✕</button>
      </div>
      <div v-if="imageNames.length === 0" class="empty">No photos available.</div>
      <div v-else class="picker-grid">
        <button
          v-for="(name, idx) in imageNames"
          :key="name"
          class="picker-item"
          :class="{ selected: name === selected }"
          :data-testid="`thumb-pick-${idx}`"
          @click="$emit('select', name)"
        >
          <img :src="imageUrls[idx]" :alt="name" loading="lazy" />
          <span class="picker-name">{{ name }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ imageNames: string[]; imageUrls: string[]; selected: string }>();
defineEmits<{ select: [name: string]; close: [] }>();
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

.picker-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 0.5rem;
  overflow-y: auto;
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

.picker-item img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 0.3rem;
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
