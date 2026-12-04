import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { invoke } from '@tauri-apps/api/core';
import type { FtpConfig, SavedServer } from '@/types';
import { usePhotoUrl } from '@/composables/usePhotoUrl';
import { useAlbumsStore } from '@/stores/albums';
import { errorMessage } from '@/utils/errors';

const SERVERS_KEY = 'photo-manager-servers';
const LAST_SERVER_KEY = 'photo-manager-last-server';
/** Legacy single-config key, migrated into the server list on first load. */
const LEGACY_KEY = 'photo-manager-ftp-config';

function defaultConfig(): FtpConfig {
  return { host: '', port: 21, user: '', password: '', root: '/' };
}

function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function serverLabel(s: Pick<SavedServer, 'name' | 'config'>): string {
  return s.name?.trim() || `${s.config.user}@${s.config.host}`;
}

export const useConnectionStore = defineStore('connection', () => {
  const servers = ref<SavedServer[]>([]);
  /** Server currently connected (null when disconnected). */
  const activeServerId = ref<string | null>(null);
  /** Server to auto-reconnect to at startup; cleared on explicit disconnect. */
  const lastServerId = ref<string | null>(null);
  /** Config of the current/last connection attempt (kept for display). */
  const config = ref<FtpConfig>(defaultConfig());
  const isConnected = ref(false);
  const error = ref<string | null>(null);
  const loading = ref(false);
  let autoReconnectTried = false;

  const activeServer = computed(
    () => servers.value.find((s) => s.id === activeServerId.value) ?? null
  );
  const isConfigured = computed(() => !!config.value.host && !!config.value.user);

  // ─── Persistence ──────────────────────────────────────────────────────────

  function persist() {
    localStorage.setItem(SERVERS_KEY, JSON.stringify(servers.value));
    if (lastServerId.value) localStorage.setItem(LAST_SERVER_KEY, lastServerId.value);
    else localStorage.removeItem(LAST_SERVER_KEY);
  }

  function loadFromStorage() {
    try {
      const raw = localStorage.getItem(SERVERS_KEY);
      servers.value = raw ? JSON.parse(raw) : [];
    } catch {
      servers.value = [];
    }
    lastServerId.value = localStorage.getItem(LAST_SERVER_KEY);

    // Migrate legacy single config
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      try {
        const cfg = JSON.parse(legacy) as FtpConfig;
        if (cfg.host && !servers.value.some((s) => sameServer(s.config, cfg))) {
          const s: SavedServer = { id: newId(), name: '', config: cfg };
          servers.value.push(s);
          lastServerId.value ??= s.id;
        }
      } catch {
        // Unreadable legacy data: ignore it
      }
      localStorage.removeItem(LEGACY_KEY);
      persist();
    }

    const last = servers.value.find((s) => s.id === lastServerId.value);
    if (last) config.value = { ...last.config };
  }

  function sameServer(a: FtpConfig, b: FtpConfig) {
    return a.host === b.host && a.port === b.port && a.user === b.user && a.root === b.root;
  }

  // ─── Server list management ───────────────────────────────────────────────

  /** Adds or updates a server; returns its id. */
  function saveServer(name: string, cfg: FtpConfig, id?: string): string {
    const existing = id ? servers.value.find((s) => s.id === id) : undefined;
    if (existing) {
      existing.name = name;
      existing.config = { ...cfg };
      persist();
      return existing.id;
    }
    const s: SavedServer = { id: newId(), name, config: { ...cfg } };
    servers.value.push(s);
    persist();
    return s.id;
  }

  async function removeServer(id: string) {
    if (activeServerId.value === id) await disconnect();
    servers.value = servers.value.filter((s) => s.id !== id);
    if (lastServerId.value === id) lastServerId.value = null;
    persist();
  }

  // ─── Connection ───────────────────────────────────────────────────────────

  function resetServerData() {
    usePhotoUrl().clearCache();
    useAlbumsStore().reset();
  }

  /** Connects to a saved server. Returns true on success. */
  async function connectTo(id: string): Promise<boolean> {
    const server = servers.value.find((s) => s.id === id);
    if (!server) return false;
    return doConnect(server.config, server.id);
  }

  /** Tests a new server's credentials and saves it only if the connection succeeds. */
  async function connectNew(name: string, cfg: FtpConfig): Promise<string | null> {
    if (!(await doConnect(cfg, null))) return null;
    const id = saveServer(name, cfg);
    activeServerId.value = id;
    lastServerId.value = id;
    const s = servers.value.find((x) => x.id === id);
    if (s) s.lastUsed = Date.now();
    persist();
    return id;
  }

  /** Connects with an ad-hoc config (not saved). Kept for compatibility. */
  async function connect(creds?: Partial<FtpConfig>): Promise<boolean> {
    const cfg = { ...config.value, ...creds };
    const match = servers.value.find((s) => sameServer(s.config, cfg));
    return doConnect(cfg, match?.id ?? null);
  }

  async function doConnect(cfg: FtpConfig, id: string | null): Promise<boolean> {
    loading.value = true;
    error.value = null;
    const switching = activeServerId.value !== id || !isConnected.value;
    try {
      await invoke('ftp_connect', { creds: cfg });
      if (switching) resetServerData();
      config.value = { ...cfg };
      isConnected.value = true;
      activeServerId.value = id;
      if (id) {
        lastServerId.value = id;
        const s = servers.value.find((x) => x.id === id);
        if (s) s.lastUsed = Date.now();
        persist();
      }
      return true;
    } catch (err) {
      error.value = errorMessage(err, 'Connection failed');
      // A failed attempt leaves the backend with the previous creds (if any)
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function checkStatus() {
    try {
      isConnected.value = await invoke<boolean>('ftp_status');
    } catch {
      isConnected.value = false;
    }
    // Auto-reconnect once per app session to the last used server
    if (!isConnected.value && !autoReconnectTried && lastServerId.value) {
      autoReconnectTried = true;
      await connectTo(lastServerId.value);
    }
  }

  async function disconnect() {
    try {
      await invoke('ftp_disconnect');
    } catch {
      // Already disconnected on the Rust side: nothing to do
    }
    isConnected.value = false;
    activeServerId.value = null;
    lastServerId.value = null; // explicit disconnect: no auto-reconnect next launch
    persist();
    resetServerData();
  }

  return {
    servers,
    activeServerId,
    activeServer,
    lastServerId,
    config,
    isConnected,
    error,
    loading,
    isConfigured,
    loadFromStorage,
    saveServer,
    removeServer,
    connect,
    connectNew,
    connectTo,
    checkStatus,
    disconnect,
  };
});
