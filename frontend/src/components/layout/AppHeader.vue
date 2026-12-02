<template>
  <header class="header">
    <RouterLink class="header-brand" to="/">Photo Manager</RouterLink>
    <nav class="header-nav">
      <RouterLink to="/">Albums</RouterLink>
    </nav>
    <div class="header-status">
      <span class="status-badge" :class="conn.isConnected ? 'connected' : 'disconnected'">
        {{ conn.isConnected ? `Connected — ${conn.config.host}` : 'Disconnected' }}
      </span>
      <button v-if="conn.isConnected" class="btn-link" @click="handleDisconnect">
        Change server
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { useConnectionStore } from '@/stores/connection';
import { useRouter } from 'vue-router';

const conn = useConnectionStore();
const router = useRouter();

function handleDisconnect() {
  conn.disconnect();
  router.push('/connect');
}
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
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.85rem;
}

.status-badge {
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8rem;
}

.status-badge.connected {
  background: #166534;
  color: #bbf7d0;
}

.status-badge.disconnected {
  background: #7f1d1d;
  color: #fecaca;
}

.btn-link {
  background: none;
  border: none;
  color: #60a5fa;
  font-size: 0.85rem;
  padding: 0;
}

.btn-link:hover {
  text-decoration: underline;
}
</style>
