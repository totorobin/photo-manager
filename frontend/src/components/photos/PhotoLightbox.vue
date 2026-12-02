<template>
  <div class="lightbox" @click.self="$emit('close')" @keydown.esc="$emit('close')" tabindex="0">
    <button class="btn-close" @click="$emit('close')">✕</button>
    <button class="btn-prev" :disabled="current === 0" @click="current--">‹</button>
    <div class="lightbox-content">
      <img :src="images[current]" :alt="names[current]" />
      <p class="caption">{{ names[current] }} ({{ current + 1 }} / {{ images.length }})</p>
    </div>
    <button class="btn-next" :disabled="current === images.length - 1" @click="current++">›</button>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

const props = defineProps<{ images: string[]; names: string[]; index: number }>();
defineEmits<{ close: [] }>();

const current = ref(props.index);
watch(() => props.index, (v) => { current.value = v; });
</script>

<style scoped>
.lightbox {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
  outline: none;
}

.lightbox-content {
  max-width: 90vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.lightbox-content img {
  max-width: 90vw;
  max-height: 85vh;
  object-fit: contain;
}

.caption {
  color: #aaa;
  font-size: 0.85rem;
}

.btn-close {
  position: absolute;
  top: 1rem;
  right: 1rem;
  background: rgba(255, 255, 255, 0.1);
  border: none;
  color: #fff;
  font-size: 1.2rem;
  padding: 0.3rem 0.6rem;
  border-radius: 0.3rem;
}

.btn-prev,
.btn-next {
  background: rgba(255, 255, 255, 0.1);
  border: none;
  color: #fff;
  font-size: 2rem;
  padding: 0.5rem 0.75rem;
  border-radius: 0.3rem;
  position: absolute;
}

.btn-prev {
  left: 1rem;
}

.btn-next {
  right: 1rem;
}

.btn-prev:disabled,
.btn-next:disabled {
  opacity: 0.3;
}
</style>
