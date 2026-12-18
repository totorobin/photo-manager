/**
 * In-browser replacement for the Tauri runtime (`window.__TAURI_INTERNALS__`).
 *
 * The app talks to its Rust backend only through `invoke()`, so this script
 * re-implements the FTP commands in memory. It is injected with
 * `page.addInitScript(installTauriMock)`, which serializes the function: it must
 * stay self-contained (no imports, no references to module-level helpers).
 *
 * The state lives in sessionStorage: like the Rust process, it survives a page
 * reload in the same tab, and it is fresh for every new browser context.
 */
export function installTauriMock(): void {
  const FTP_USER = 'www-data';
  const FTP_PASSWORD = 'ftppass';
  const FTP_ROOT = '/var/www/html/photos';
  const STATE_KEY = 'tauri-mock-state';
  // 1x1 PNG, returned for every photo
  const PIXEL_PNG =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';

  interface MockAlbum {
    title: string;
    date: string;
    author: string;
    lieu: string;
    thumbnail: string;
    photos: string[];
  }
  interface MockState {
    connected: boolean;
    albums: Record<string, MockAlbum>;
    /** What the last upload_photo call received: lets the tests check the format sent */
    lastUpload?: { filename: string; size: number; head: string };
  }

  function seedState(): MockState {
    const album = (title: string, photos: string[]): MockAlbum => ({
      title,
      date: '20 Juin 2020',
      author: 'Bob',
      lieu: 'Paris',
      thumbnail: '',
      photos,
    });
    return {
      connected: false,
      albums: {
        demo_1: album('Demo 1', ['photo-1.png', 'photo-2.png']),
        'demo_1/voyage': album('Voyage', ['photo-3.png']),
        demo_2: album('Demo 2', []),
      },
    };
  }

  function loadState(): MockState {
    try {
      const raw = window.sessionStorage.getItem(STATE_KEY);
      if (raw) return JSON.parse(raw) as MockState;
    } catch {
      // unreadable state: start from the seed
    }
    return seedState();
  }

  function saveState(state: MockState): void {
    window.sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
  }

  function infoMd(album: MockAlbum): string {
    return (
      `# ${album.title}\n\n- **Date** : ${album.date}\n- **Auteur** : ${album.author}\n` +
      `- **Lieu** : ${album.lieu}\n- **thumbnail** : ${album.thumbnail}\n\n`
    );
  }

  function toAlbum(id: string, album: MockAlbum) {
    const images = album.photos.map((name) => `/photos/${id}/${encodeURIComponent(name)}`);
    const thumbIndex = album.photos.indexOf(album.thumbnail);
    const cover = thumbIndex >= 0 ? images[thumbIndex] : (images[0] ?? null);
    return {
      id,
      title: album.title,
      info: infoMd(album),
      thumbnail: cover,
      thumbnailThumb: null,
      images,
      imageNames: [...album.photos],
      imageSizes: album.photos.map(() => 1024),
      thumbs: album.photos.map(() => null),
      hasThumbs: false,
      date: album.date || null,
      author: album.author || null,
      lieu: album.lieu || null,
    };
  }

  function handle(cmd: string, args: unknown): unknown {
    const state = loadState();
    const str = (key: string) => args[key] as string;
    const requireConnected = () => {
      if (!state.connected) throw 'Not connected to FTP';
    };
    const requireAlbum = (id: string) => {
      const album = state.albums[id];
      if (!album) throw `Album not found: ${id}`;
      return album;
    };

    switch (cmd) {
      case 'ftp_connect': {
        const creds = args.creds as { user: string; password: string; root: string };
        if (creds.user !== FTP_USER || creds.password !== FTP_PASSWORD) {
          throw 'FTP login failed: 530 Login incorrect.';
        }
        if (creds.root !== FTP_ROOT) {
          throw `FTP chdir to root '${creds.root}' failed: 550 No such directory.`;
        }
        state.connected = true;
        saveState(state);
        return null;
      }
      case 'ftp_status':
        return state.connected;
      case 'ftp_disconnect':
        state.connected = false;
        saveState(state);
        return null;
      case 'list_albums':
        requireConnected();
        return Object.entries(state.albums).map(([id, album]) => toAlbum(id, album));
      case 'create_album': {
        requireConnected();
        const parent = args.parentId as string | null;
        const name = str('name');
        const id = parent ? `${parent}/${name}` : name;
        // Like the Rust side: an existing folder is reused and its _info.md rewritten
        state.albums[id] = {
          title: str('title'),
          date: '',
          author: '',
          lieu: '',
          thumbnail: '',
          photos: state.albums[id]?.photos ?? [],
        };
        saveState(state);
        return id;
      }
      case 'get_info': {
        requireConnected();
        const album = requireAlbum(str('albumId'));
        return {
          title: album.title,
          date: album.date,
          author: album.author,
          lieu: album.lieu,
          thumbnail: album.thumbnail,
          raw: infoMd(album),
        };
      }
      case 'save_info': {
        requireConnected();
        const album = requireAlbum(str('albumId'));
        album.title = str('title');
        album.date = str('date');
        album.author = str('author');
        album.lieu = str('lieu');
        album.thumbnail = str('thumbnail');
        saveState(state);
        return null;
      }
      case 'read_photo':
        requireConnected();
        return `data:image/png;base64,${PIXEL_PNG}`;
      case 'upload_photo': {
        requireConnected();
        // Same contract as the Rust command: base64 data in the arguments
        const bytes = atob(str('data'));
        if (bytes.length === 0) throw 'empty image: nothing to upload';
        const albumId = str('albumId');
        const filename = str('filename');
        const album = requireAlbum(albumId);
        if (!album.photos.includes(filename)) album.photos.push(filename);
        // head: first bytes of the file, as a binary string (RIFF...WEBP for WebP, the JPEG
        // headers, with the progressive frame marker of MozJPEG, for a converted JPEG)
        state.lastUpload = { filename, size: bytes.length, head: bytes.slice(0, 256) };
        saveState(state);
        return `/photos/${albumId}/${encodeURIComponent(filename)}`;
      }
      case 'delete_photo': {
        requireConnected();
        const album = requireAlbum(str('albumId'));
        album.photos = album.photos.filter((name) => name !== str('filename'));
        saveState(state);
        return null;
      }
      case 'delete_album': {
        requireConnected();
        const albumId = str('albumId');
        requireAlbum(albumId);
        // Like the Rust side: the folder goes with everything nested under it
        for (const id of Object.keys(state.albums)) {
          if (id === albumId || id.startsWith(`${albumId}/`)) delete state.albums[id];
        }
        saveState(state);
        return null;
      }
      // Event plugin: listeners are accepted but never fired
      case 'plugin:event|listen':
        return 1;
      case 'plugin:event|unlisten':
        return null;
      default:
        throw `Unknown command: ${cmd}`;
    }
  }

  const callbacks = new Map<number, (payload: unknown) => void>();
  let nextCallbackId = 1;

  const internals = {
    invoke: async (cmd: string, args: unknown) => handle(cmd, args ?? {}),
    transformCallback: (callback: (payload: unknown) => void) => {
      const id = nextCallbackId++;
      callbacks.set(id, callback);
      return id;
    },
    unregisterCallback: (id: number) => {
      callbacks.delete(id);
    },
    convertFileSrc: (path: string) => path,
    metadata: {
      currentWindow: { label: 'main' },
      currentWebview: { label: 'main', windowLabel: 'main' },
    },
  };

  (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = internals;
}
