import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { mockIPC, clearMocks } from '@tauri-apps/api/mocks';
import { useConnectionStore, serverLabel } from '@/stores/connection';
import type { FtpConfig } from '@/types';

const CREDS: FtpConfig = { host: 'ftp.test', port: 21, user: 'bob', password: 'secret', root: '/photos' };

interface Call {
  cmd: string;
  args: Record<string, unknown> | undefined;
}

/** Records every IPC call and answers with `handler` (return value or thrown error). */
function mockBackend(handler: (cmd: string) => unknown = () => undefined): Call[] {
  const calls: Call[] = [];
  mockIPC((cmd, args) => {
    calls.push({ cmd, args: args as Record<string, unknown> | undefined });
    return handler(cmd);
  });
  return calls;
}

describe('connection store', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  afterEach(() => {
    clearMocks();
  });

  it('connectNew saves the server and marks it as active when the connection works', async () => {
    mockBackend();
    const store = useConnectionStore();

    const id = await store.connectNew('Maison', CREDS);

    expect(id).toBeTruthy();
    expect(store.isConnected).toBe(true);
    expect(store.activeServerId).toBe(id);
    expect(store.servers).toHaveLength(1);
    expect(store.servers[0].name).toBe('Maison');
    expect(JSON.parse(localStorage.getItem('photo-manager-servers')!)[0].config).toEqual(CREDS);
  });

  it('connectNew does not save a server whose connection fails', async () => {
    mockBackend(() => {
      throw 'FTP login failed: 530 Login incorrect.';
    });
    const store = useConnectionStore();

    const id = await store.connectNew('Mauvais', CREDS);

    expect(id).toBeNull();
    expect(store.isConnected).toBe(false);
    expect(store.servers).toHaveLength(0);
    expect(store.error).toBe('FTP login failed: 530 Login incorrect.');
  });

  it('sends the credentials to the ftp_connect command', async () => {
    const calls = mockBackend();
    const store = useConnectionStore();

    await store.connect(CREDS);

    expect(calls).toEqual([{ cmd: 'ftp_connect', args: { creds: CREDS } }]);
  });

  it('migrates the legacy single configuration into the server list', () => {
    localStorage.setItem('photo-manager-ftp-config', JSON.stringify(CREDS));
    const store = useConnectionStore();

    store.loadFromStorage();

    expect(store.servers).toHaveLength(1);
    expect(store.servers[0].config).toEqual(CREDS);
    expect(localStorage.getItem('photo-manager-ftp-config')).toBeNull();
  });

  it('reconnects once to the last used server when checking the status', async () => {
    localStorage.setItem(
      'photo-manager-servers',
      JSON.stringify([{ id: 's1', name: '', config: CREDS }])
    );
    localStorage.setItem('photo-manager-last-server', 's1');
    // Stateful backend: ftp_connect opens the session, ftp_status reports it
    let connected = false;
    const calls = mockBackend((cmd) => {
      if (cmd === 'ftp_connect') connected = true;
      return cmd === 'ftp_status' ? connected : undefined;
    });
    const store = useConnectionStore();
    store.loadFromStorage();

    await store.checkStatus();
    await store.checkStatus();

    const connects = calls.filter((c) => c.cmd === 'ftp_connect');
    expect(connects).toHaveLength(1);
    expect(store.isConnected).toBe(true);
    expect(store.activeServerId).toBe('s1');
  });

  it('disconnect closes the session and forgets the last server', async () => {
    mockBackend();
    const store = useConnectionStore();
    await store.connectNew('Maison', CREDS);

    await store.disconnect();

    expect(store.isConnected).toBe(false);
    expect(store.activeServerId).toBeNull();
    expect(localStorage.getItem('photo-manager-last-server')).toBeNull();
  });

  it('removeServer disconnects when the removed server is the active one', async () => {
    const calls = mockBackend();
    const store = useConnectionStore();
    const id = (await store.connectNew('Maison', CREDS))!;

    await store.removeServer(id);

    expect(calls.map((c) => c.cmd)).toContain('ftp_disconnect');
    expect(store.servers).toHaveLength(0);
  });
});

describe('serverLabel', () => {
  it('uses the name when there is one, user@host otherwise', () => {
    expect(serverLabel({ name: 'Maison', config: CREDS })).toBe('Maison');
    expect(serverLabel({ name: '  ', config: CREDS })).toBe('bob@ftp.test');
  });
});
