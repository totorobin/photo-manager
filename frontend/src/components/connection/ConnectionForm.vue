<template>
  <form class="connection-form" @submit.prevent="handleSubmit(true)">
    <div class="field">
      <label>Name <span class="hint">(optional)</span></label>
      <input v-model="name" :placeholder="`${form.user || 'user'}@${form.host || 'host'}`" data-testid="ftp-name" />
    </div>
    <div class="row">
      <div class="field grow">
        <label>Host</label>
        <input v-model.trim="form.host" placeholder="ftp.example.com" required data-testid="ftp-host" />
      </div>
      <div class="field port">
        <label>Port</label>
        <input v-model.number="form.port" type="number" placeholder="21" data-testid="ftp-port" />
      </div>
    </div>
    <div class="field">
      <label>User</label>
      <input v-model.trim="form.user" placeholder="user" required data-testid="ftp-user" />
    </div>
    <div class="field">
      <label>Password</label>
      <input v-model="form.password" type="password" required data-testid="ftp-password" />
    </div>
    <div class="field">
      <label>Root path</label>
      <input v-model.trim="form.root" placeholder="/" required data-testid="ftp-root" />
    </div>
    <div v-if="conn.error" class="error" data-testid="connect-error">{{ conn.error }}</div>
    <div class="actions">
      <button v-if="cancellable" type="button" class="btn-secondary" @click="emit('cancel')">
        Cancel
      </button>
      <button type="button" class="btn-secondary" :disabled="conn.loading" @click="handleSubmit(false)" data-testid="server-save">
        Save
      </button>
      <button type="submit" class="btn-primary" :disabled="conn.loading" data-testid="connect-submit">
        {{ conn.loading ? 'Connecting…' : 'Connect' }}
      </button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useConnectionStore } from '@/stores/connection';
import type { SavedServer } from '@/types';

const props = defineProps<{ server?: SavedServer | null; cancellable?: boolean }>();
const emit = defineEmits<{ saved: [id: string]; connected: [id: string]; cancel: [] }>();

const conn = useConnectionStore();

const name = ref(props.server?.name ?? '');
const form = reactive(
  props.server
    ? { ...props.server.config }
    : { host: '', port: 21, user: '', password: '', root: '/' }
);

async function handleSubmit(andConnect: boolean) {
  conn.error = null;
  const cfg = { ...form, port: form.port || 21, root: form.root || '/' };
  if (!andConnect) {
    emit('saved', conn.saveServer(name.value.trim(), cfg, props.server?.id));
    return;
  }
  const id = props.server?.id;
  if (id) {
    conn.saveServer(name.value.trim(), cfg, id);
    if (await conn.connectTo(id)) emit('connected', id);
  } else {
    // A brand-new server is only saved once its credentials are validated
    const newId = await conn.connectNew(name.value.trim(), cfg);
    if (newId) emit('connected', newId);
  }
}
</script>

<style scoped>
.connection-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.row {
  display: flex;
  gap: 0.75rem;
}

.grow {
  flex: 1;
}

.port {
  width: 6rem;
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

.hint {
  color: #666;
}

input {
  background: #0f0f0f;
  border: 1px solid #444;
  border-radius: 0.4rem;
  padding: 0.5rem 0.75rem;
  color: #e0e0e0;
  outline: none;
  width: 100%;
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
  word-break: break-word;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}

.btn-primary,
.btn-secondary {
  border-radius: 0.4rem;
  padding: 0.6rem 1.1rem;
  font-size: 0.95rem;
  font-weight: 500;
  transition: background 0.15s;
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

.btn-secondary:hover:not(:disabled) {
  background: #262626;
}

button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.actions {
  flex-wrap: wrap;
}

@media (max-width: 480px) {
  .row {
    flex-direction: column;
  }

  .port {
    width: 100%;
  }

  .actions button {
    flex: 1 1 auto;
  }
}
</style>
