<template>
  <div class="connect-view">
    <div class="connect-card">
      <!-- Add / edit form -->
      <template v-if="mode !== 'list'">
        <h1>{{ editing ? 'Edit server' : 'New FTP server' }}</h1>
        <ConnectionForm
          :key="editing?.id ?? 'new'"
          :server="editing"
          :cancellable="conn.servers.length > 0"
          @connected="onConnected"
          @saved="backToList"
          @cancel="backToList"
        />
      </template>

      <!-- Saved servers -->
      <template v-else>
        <div class="list-header">
          <h1>FTP servers</h1>
          <button class="btn-primary" @click="openNew" data-testid="server-add">+ Add server</button>
        </div>

        <div v-if="conn.error" class="error" data-testid="connect-error">{{ conn.error }}</div>

        <ul class="server-list" data-testid="server-list">
          <li
            v-for="s in sortedServers"
            :key="s.id"
            class="server-item"
            :class="{ active: s.id === conn.activeServerId && conn.isConnected }"
            data-testid="server-item"
          >
            <div class="server-info">
              <div class="server-name">
                {{ serverLabel(s) }}
                <span v-if="s.id === conn.activeServerId && conn.isConnected" class="badge">Connected</span>
              </div>
              <div class="server-details">
                {{ s.config.user }}@{{ s.config.host }}:{{ s.config.port }} — {{ s.config.root }}
              </div>
            </div>
            <div class="server-actions">
              <button
                v-if="s.id === conn.activeServerId && conn.isConnected"
                class="btn-secondary"
                @click="handleDisconnect"
                data-testid="server-disconnect"
              >
                Disconnect
              </button>
              <button
                v-else
                class="btn-primary"
                :disabled="conn.loading"
                @click="handleConnect(s.id)"
                data-testid="server-connect"
              >
                {{ conn.loading && pendingId === s.id ? 'Connecting…' : 'Connect' }}
              </button>
              <button class="btn-icon" title="Edit" @click="openEdit(s)" data-testid="server-edit">✎</button>
              <button class="btn-icon danger" title="Delete" @click="handleDelete(s)" data-testid="server-delete">
                🗑
              </button>
            </div>
          </li>
        </ul>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import ConnectionForm from '@/components/connection/ConnectionForm.vue';
import { useConnectionStore, serverLabel } from '@/stores/connection';
import { useAlbumsStore } from '@/stores/albums';
import type { SavedServer } from '@/types';

const conn = useConnectionStore();
const albums = useAlbumsStore();
const router = useRouter();

const mode = ref<'list' | 'form'>(conn.servers.length ? 'list' : 'form');
const editing = ref<SavedServer | null>(null);
const pendingId = ref<string | null>(null);

const sortedServers = computed(() =>
  [...conn.servers].sort((a, b) => (b.lastUsed ?? 0) - (a.lastUsed ?? 0))
);

function openNew() {
  conn.error = null;
  editing.value = null;
  mode.value = 'form';
}

function openEdit(s: SavedServer) {
  conn.error = null;
  editing.value = s;
  mode.value = 'form';
}

function backToList() {
  conn.error = null;
  editing.value = null;
  mode.value = conn.servers.length ? 'list' : 'form';
}

async function onConnected() {
  await albums.refresh();
  router.push('/');
}

async function handleConnect(id: string) {
  pendingId.value = id;
  const ok = await conn.connectTo(id);
  pendingId.value = null;
  if (ok) await onConnected();
}

async function handleDisconnect() {
  await conn.disconnect();
}

async function handleDelete(s: SavedServer) {
  if (!confirm(`Delete server "${serverLabel(s)}"?`)) return;
  await conn.removeServer(s.id);
  if (!conn.servers.length) mode.value = 'form';
}
</script>

<style scoped>
.connect-view {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 60vh;
}

.connect-card {
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 0.75rem;
  padding: 2rem;
  width: 100%;
  max-width: 560px;
}

h1 {
  margin-bottom: 1.5rem;
  font-size: 1.4rem;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 1rem;
}

.server-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.server-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border: 1px solid #333;
  border-radius: 0.5rem;
  background: #141414;
}

.server-item.active {
  border-color: #166534;
}

.server-info {
  flex: 1;
  min-width: 0;
}

.server-name {
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.server-details {
  font-size: 0.8rem;
  color: #888;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.badge {
  font-size: 0.7rem;
  font-weight: 500;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: #166534;
  color: #bbf7d0;
}

.server-actions {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-shrink: 0;
}

.error {
  color: #fca5a5;
  font-size: 0.9rem;
  background: #450a0a;
  border: 1px solid #7f1d1d;
  border-radius: 0.4rem;
  padding: 0.5rem 0.75rem;
  margin-bottom: 1rem;
  word-break: break-word;
}

.btn-primary,
.btn-secondary {
  border-radius: 0.4rem;
  padding: 0.45rem 0.9rem;
  font-size: 0.9rem;
  font-weight: 500;
}

.btn-primary {
  background: #2563eb;
  color: #fff;
  border: none;
}

.btn-primary:hover:not(:disabled) {
  background: #1d4ed8;
}

.btn-secondary {
  background: transparent;
  color: #ccc;
  border: 1px solid #444;
}

.btn-secondary:hover {
  background: #262626;
}

.btn-icon {
  background: none;
  border: 1px solid transparent;
  border-radius: 0.4rem;
  color: #aaa;
  padding: 0.3rem 0.5rem;
}

.btn-icon:hover {
  border-color: #444;
  color: #fff;
}

.btn-icon.danger:hover {
  border-color: #7f1d1d;
  color: #fca5a5;
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .connect-view {
    min-height: auto;
    align-items: flex-start;
  }

  .connect-card {
    padding: 1.25rem;
  }
}
</style>
