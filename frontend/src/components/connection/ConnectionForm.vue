<template>
  <form class="connection-form" @submit.prevent="handleSubmit">
    <div class="field">
      <label>Host</label>
      <input v-model="form.host" placeholder="localhost" required data-testid="ftp-host" />
    </div>
    <div class="field">
      <label>Port</label>
      <input v-model.number="form.port" type="number" placeholder="21" data-testid="ftp-port" />
    </div>
    <div class="field">
      <label>User</label>
      <input v-model="form.user" placeholder="www-data" required data-testid="ftp-user" />
    </div>
    <div class="field">
      <label>Password</label>
      <input v-model="form.password" type="password" required data-testid="ftp-password" />
    </div>
    <div class="field">
      <label>Root path</label>
      <input v-model="form.root" placeholder="/var/www/html/photos" required data-testid="ftp-root" />
    </div>
    <div v-if="conn.error" class="error" data-testid="connect-error">{{ conn.error }}</div>
    <button type="submit" class="btn-primary" :disabled="conn.loading" data-testid="connect-submit">
      {{ conn.loading ? 'Connecting…' : 'Connect' }}
    </button>
  </form>
</template>

<script setup lang="ts">
import { reactive } from 'vue';
import { useConnectionStore } from '@/stores/connection';
import { useAlbumsStore } from '@/stores/albums';
import { useRouter } from 'vue-router';

const conn = useConnectionStore();
const albums = useAlbumsStore();
const router = useRouter();

const form = reactive({ ...conn.config });

async function handleSubmit() {
  await conn.connect(form);
  if (conn.isConnected) {
    await albums.refresh();
    router.push('/');
  }
}
</script>

<style scoped>
.connection-form {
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

input {
  background: #0f0f0f;
  border: 1px solid #444;
  border-radius: 0.4rem;
  padding: 0.5rem 0.75rem;
  color: #e0e0e0;
  outline: none;
}

input:focus {
  border-color: #60a5fa;
}

.error {
  color: #fca5a5;
  font-size: 0.9rem;
  background: #450a0a;
  border: 1px solid #7f1d1d;
  border-radius: 0.4rem;
  padding: 0.5rem 0.75rem;
}

.btn-primary {
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 0.4rem;
  padding: 0.65rem 1.25rem;
  font-size: 1rem;
  font-weight: 500;
  transition: background 0.15s;
}

.btn-primary:hover:not(:disabled) {
  background: #1d4ed8;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
