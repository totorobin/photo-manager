<template>
  <header class="header">
    <RouterLink class="header-brand" to="/">Photo Manager</RouterLink>
    <nav class="header-nav">
      <RouterLink v-if="conn.isConnected" to="/">Albums</RouterLink>
    </nav>
    <div ref="menuRoot" class="header-status">
      <button
        class="status-badge"
        :class="conn.isConnected ? 'connected' : 'disconnected'"
        @click="open = !open"
        data-testid="server-menu"
      >
        <template v-if="conn.loading">Connecting…</template>
        <template v-else-if="conn.isConnected">Connected — {{ currentLabel }}</template>
        <template v-else>Disconnected</template>
        <span class="caret">▾</span>
      </button>

      <div v-if="open" class="menu" data-testid="server-menu-list">
        <div v-if="conn.servers.length" class="menu-section">Switch server</div>
        <button
          v-for="s in conn.servers"
          :key="s.id"
          class="menu-item"
          :class="{ current: s.id === conn.activeServerId && conn.isConnected }"
          :disabled="conn.loading"
          @click="switchTo(s.id)"
        >
          <span class="dot" />
          <span class="menu-label">{{ serverLabel(s) }}</span>
        </button>
        <div class="menu-sep" />
        <button class="menu-item" @click="goManage">Manage servers…</button>
        <button v-if="conn.isConnected" class="menu-item danger" @click="handleDisconnect" data-testid="disconnect">
          Disconnect
        </button>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useConnectionStore, serverLabel } from '@/stores/connection';
import { useAlbumsStore } from '@/stores/albums';

const conn = useConnectionStore();
const albums = useAlbumsStore();
const router = useRouter();

const open = ref(false);
const menuRoot = ref<HTMLElement | null>(null);

const currentLabel = computed(() =>
  conn.activeServer ? serverLabel(conn.activeServer) : conn.config.host
);

async function switchTo(id: string) {
  open.value = false;
  if (id === conn.activeServerId && conn.isConnected) return;
  if (await conn.connectTo(id)) {
    await albums.refresh();
    router.push('/');
  } else {
    // Show the error on the servers page
    router.push('/connect');
  }
}

function goManage() {
  open.value = false;
  router.push('/connect');
}

async function handleDisconnect() {
  open.value = false;
  await conn.disconnect();
  router.push('/connect');
}

function onDocClick(e: MouseEvent) {
  if (menuRoot.value && !menuRoot.value.contains(e.target as Node)) open.value = false;
}

onMounted(() => document.addEventListener('click', onDocClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocClick));
</script>

<style scoped>
.header {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  padding: 0.75rem 1.5rem;
  background: #1a1a1a;
  border-bottom: 1px solid #333;
}

.header-brand {
  font-weight: 700;
  font-size: 1.1rem;
  color: #fff;
}

.header-nav {
  flex: 1;
  display: flex;
  gap: 1rem;
}

.header-status {
  position: relative;
  font-size: 0.85rem;
}

.status-badge {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.25rem 0.7rem;
  border: none;
  border-radius: 999px;
  font-size: 0.8rem;
  max-width: 320px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-badge.connected {
  background: #166534;
  color: #bbf7d0;
}

.status-badge.disconnected {
  background: #7f1d1d;
  color: #fecaca;
}

.caret {
  font-size: 0.7rem;
  opacity: 0.8;
}

.menu {
  position: absolute;
  right: 0;
  top: calc(100% + 0.4rem);
  min-width: 240px;
  background: #1f1f1f;
  border: 1px solid #333;
  border-radius: 0.5rem;
  padding: 0.35rem;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
  z-index: 100;
  display: flex;
  flex-direction: column;
}

.menu-section {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #777;
  padding: 0.35rem 0.6rem;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: none;
  border: none;
  color: #ddd;
  text-align: left;
  padding: 0.45rem 0.6rem;
  border-radius: 0.35rem;
  font-size: 0.85rem;
}

.menu-item:hover:not(:disabled) {
  background: #2a2a2a;
}

.menu-item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.menu-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: #444;
  flex-shrink: 0;
}

.menu-item.current .dot {
  background: #22c55e;
}

.menu-item.danger {
  color: #fca5a5;
}

.menu-sep {
  height: 1px;
  background: #333;
  margin: 0.3rem 0;
}

@media (max-width: 720px) {
  .header {
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    padding: 0.6rem 1rem;
  }

  .header-nav {
    order: 3;
    flex-basis: 100%;
  }

  .status-badge {
    max-width: 100%;
  }

  .menu {
    min-width: min(240px, 90vw);
  }
}
</style>
