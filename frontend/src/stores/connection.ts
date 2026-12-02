import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from '@/api/client';
import type { FtpConfig } from '@/types';

const STORAGE_KEY = 'photo-manager-ftp-config';

export const useConnectionStore = defineStore('connection', () => {
  const config = ref<FtpConfig>({
    host: 'localhost',
    port: 21,
    user: 'www-data',
    password: 'ftppass',
    root: '/var/www/html/photos',
  });
  const isConnected = ref(false);
  const error = ref<string | null>(null);
  const loading = ref(false);

  const isConfigured = computed(() => !!config.value.host && !!config.value.user);

  function loadFromStorage() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        config.value = JSON.parse(stored);
      } catch {}
    }
  }

  async function connect(creds?: Partial<FtpConfig>) {
    if (creds) Object.assign(config.value, creds);
    loading.value = true;
    error.value = null;
    try {
      await api.post('/connect', config.value);
      isConnected.value = true;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config.value));
    } catch (err: any) {
      error.value = err.response?.data?.error || err.message;
      isConnected.value = false;
    } finally {
      loading.value = false;
    }
  }

  async function checkStatus() {
    try {
      const { data } = await api.get<{ connected: boolean; defaults?: FtpConfig }>('/status');
      isConnected.value = data.connected;
      if (!isConnected.value && data.defaults) {
        // Pre-fill with server defaults if nothing stored
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) config.value = data.defaults;
      }
    } catch {
      isConnected.value = false;
    }
  }

  function disconnect() {
    isConnected.value = false;
  }

  return { config, isConnected, error, loading, isConfigured, loadFromStorage, connect, checkStatus, disconnect };
});
