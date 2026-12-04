import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { mockIPC, clearMocks } from '@tauri-apps/api/mocks';
import { useInfoEditorStore } from '@/stores/infoEditor';

const INFO = {
  title: 'Demo 1',
  date: '20 Juin 2020',
  author: 'Bob',
  lieu: 'Paris',
  thumbnail: 'photo-1.png',
  raw: '# Demo 1',
};

describe('info editor store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    clearMocks();
  });

  it('loads the album info without the raw markdown', async () => {
    mockIPC((cmd) => (cmd === 'get_info' ? INFO : undefined));
    const store = useInfoEditorStore();

    await store.load('demo_1');

    expect(store.albumId).toBe('demo_1');
    expect(store.fields).toEqual({
      title: 'Demo 1',
      date: '20 Juin 2020',
      author: 'Bob',
      lieu: 'Paris',
      thumbnail: 'photo-1.png',
    });
    expect(store.isDirty).toBe(false);
  });

  it('becomes dirty when a field changes and is clean again after reset', async () => {
    mockIPC((cmd) => (cmd === 'get_info' ? INFO : undefined));
    const store = useInfoEditorStore();
    await store.load('demo_1');

    store.fields.title = 'Nouveau titre';
    expect(store.isDirty).toBe(true);

    store.reset();
    expect(store.isDirty).toBe(false);
    expect(store.fields.title).toBe('Demo 1');
  });

  it('save sends the fields to save_info and updates the original values', async () => {
    const calls: { cmd: string; args: unknown }[] = [];
    mockIPC((cmd, args) => {
      calls.push({ cmd, args });
      return cmd === 'get_info' ? INFO : undefined;
    });
    const store = useInfoEditorStore();
    await store.load('demo_1');
    store.fields.author = 'Alice';

    await store.save();

    expect(calls.at(-1)).toEqual({
      cmd: 'save_info',
      args: {
        albumId: 'demo_1',
        title: 'Demo 1',
        date: '20 Juin 2020',
        author: 'Alice',
        lieu: 'Paris',
        thumbnail: 'photo-1.png',
      },
    });
    expect(store.isDirty).toBe(false);
  });

  it('save keeps the edits and exposes the error when the backend rejects', async () => {
    mockIPC((cmd) => {
      if (cmd === 'get_info') return INFO;
      throw 'Not connected to FTP';
    });
    const store = useInfoEditorStore();
    await store.load('demo_1');
    store.fields.title = 'Modifié';

    await expect(store.save()).rejects.toBe('Not connected to FTP');

    expect(store.error).toBe('Not connected to FTP');
    expect(store.isDirty).toBe(true);
    expect(store.saving).toBe(false);
  });
});
