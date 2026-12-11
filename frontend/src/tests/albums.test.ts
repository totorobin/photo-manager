import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { mockIPC, clearMocks } from '@tauri-apps/api/mocks';
import { useAlbumsStore } from '@/stores/albums';
import type { Album } from '@/types';

function album(id: string, title = id): Album {
  return {
    id,
    title,
    info: '',
    thumbnail: null,
    thumbnailThumb: null,
    images: [],
    imageNames: [],
    imageSizes: [],
    thumbs: [],
    hasThumbs: false,
    date: null,
    author: null,
    lieu: null,
  };
}

const ALBUMS = [album('demo_1', 'Demo 1'), album('demo_1/voyage', 'Voyage'), album('demo_2', 'Demo 2')];

describe('albums store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    clearMocks();
  });

  it('refresh loads the albums from list_albums', async () => {
    mockIPC((cmd) => (cmd === 'list_albums' ? ALBUMS : undefined));
    const store = useAlbumsStore();

    await store.refresh();

    expect(store.albums).toHaveLength(3);
    expect(store.loading).toBe(false);
    expect(store.error).toBeNull();
  });

  it('refresh records the error when the backend fails', async () => {
    mockIPC(() => {
      throw 'Not connected to FTP';
    });
    const store = useAlbumsStore();

    await store.refresh();

    expect(store.error).toBe('Not connected to FTP');
    expect(store.albums).toHaveLength(0);
  });

  it('separates root albums from sub-albums', async () => {
    mockIPC(() => ALBUMS);
    const store = useAlbumsStore();
    await store.refresh();

    expect(store.rootAlbums.map((a) => a.id)).toEqual(['demo_1', 'demo_2']);
    expect(store.childAlbums('demo_1').map((a) => a.id)).toEqual(['demo_1/voyage']);
    expect(store.childAlbums('demo_2')).toEqual([]);
  });

  it('lists all descendants at any depth and finds albums by id', async () => {
    mockIPC(() => [...ALBUMS, album('demo_1/voyage/jour1')]);
    const store = useAlbumsStore();
    await store.refresh();

    expect(store.descendantAlbums('demo_1').map((a) => a.id)).toEqual([
      'demo_1/voyage',
      'demo_1/voyage/jour1',
    ]);
    expect(store.getAlbum('demo_2')?.title).toBe('Demo 2');
    expect(store.getAlbum('inconnu')).toBeUndefined();
  });

  it('removeAlbum deletes the album and its sub-albums, then reloads the list', async () => {
    const deleted: unknown[] = [];
    let current = ALBUMS;
    mockIPC((cmd, args) => {
      if (cmd === 'delete_album') {
        deleted.push(args);
        current = ALBUMS.filter((a) => a.id !== 'demo_1' && !a.id.startsWith('demo_1/'));
        return null;
      }
      return current;
    });
    const store = useAlbumsStore();
    await store.refresh();

    await store.removeAlbum('demo_1');

    expect(deleted).toEqual([{ albumId: 'demo_1' }]);
    expect(store.albums.map((a) => a.id)).toEqual(['demo_2']);
  });

  it('removeAlbum reloads the list and rethrows when the deletion fails', async () => {
    const commands: string[] = [];
    mockIPC((cmd) => {
      commands.push(cmd);
      if (cmd === 'delete_album') throw 'FTP delete failed: 550';
      return ALBUMS;
    });
    const store = useAlbumsStore();

    await expect(store.removeAlbum('demo_1')).rejects.toBe('FTP delete failed: 550');
    expect(commands).toEqual(['delete_album', 'list_albums']);
  });

  it('reset empties the store', async () => {
    mockIPC(() => ALBUMS);
    const store = useAlbumsStore();
    await store.refresh();

    store.reset();

    expect(store.albums).toHaveLength(0);
  });
});
