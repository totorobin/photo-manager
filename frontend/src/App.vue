<template>
  <div class="app">
    <AppHeader />
    <main class="app-main">
      <RouterView />
    </main>
    <UploadQueuePanel v-if="!queue.isEmpty" />
    <footer class="app-footer" data-testid="app-version">{{ appVersion }}</footer>
  </div>
</template>

<script setup lang="ts">
import AppHeader from '@/components/layout/AppHeader.vue';
import UploadQueuePanel from '@/components/upload/UploadQueuePanel.vue';
import { useUploadQueueStore } from '@/stores/uploadQueue';

const queue = useUploadQueueStore();
const appVersion = __APP_VERSION__;
</script>

<style>
*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: system-ui, -apple-system, sans-serif;
  background: #0f0f0f;
  color: #e0e0e0;
  min-height: 100vh;
}

.app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.app-main {
  flex: 1;
  padding: 1.5rem;
  max-width: 1400px;
  margin: 0 auto;
  width: 100%;
}

a {
  color: #60a5fa;
  text-decoration: none;
}

a:hover {
  text-decoration: underline;
}

button {
  cursor: pointer;
  font: inherit;
}

input,
select,
textarea {
  font: inherit;
}

/* Mobile: keep the content clear of the status bar and the navigation bar */
:root {
  --safe-top: env(safe-area-inset-top, 0px);
  --safe-bottom: env(safe-area-inset-bottom, 0px);
}

.app {
  min-height: 100dvh;
  padding-top: var(--safe-top);
  padding-bottom: var(--safe-bottom);
  padding-left: env(safe-area-inset-left, 0px);
  padding-right: env(safe-area-inset-right, 0px);
}

@media (max-width: 720px) {
  /* Fallback when the WebView does not report the status bar inset: 24 dp, the standard Android bar */
  .app {
    padding-top: max(var(--safe-top), 1.5rem);
  }

  .app-main {
    padding: 1rem;
  }
}

/* Touch screens: larger tap targets */
@media (pointer: coarse) {
  button,
  select,
  input {
    min-height: 2.75rem;
  }
}

.app-footer {
  font-size: 0.7rem;
  color: #666;
  text-align: right;
  padding: 0.5rem 1.5rem;
}
</style>
