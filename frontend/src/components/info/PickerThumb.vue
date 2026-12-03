<template>
  <div ref="root" class="picker-thumb">
    <img v-if="src" :src="src" :alt="alt" />
    <div v-else class="placeholder" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { usePhotoUrl } from '@/composables/usePhotoUrl';

/** Loads the image over FTP only once it scrolls into view. */
const props = defineProps<{ path: string; alt: string }>();

const { getPhotoUrl } = usePhotoUrl();
const root = ref<HTMLElement | null>(null);
const src = ref<string | null>(null);
let observer: IntersectionObserver | null = null;

async function load() {
  try {
    src.value = await getPhotoUrl(props.path);
  } catch {
    src.value = null;
  }
}

onMounted(() => {
  if (!('IntersectionObserver' in window)) {
    load();
    return;
  }
  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer?.disconnect();
        observer = null;
        load();
      }
    },
    { rootMargin: '100px' }
  );
  if (root.value) observer.observe(root.value);
});

onBeforeUnmount(() => observer?.disconnect());
</script>

<style scoped>
.picker-thumb {
  width: 100%;
  aspect-ratio: 1;
  border-radius: 0.3rem;
  overflow: hidden;
  background: #222;
}

img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.placeholder {
  width: 100%;
  height: 100%;
}
</style>
