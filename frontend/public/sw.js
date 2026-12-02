// Service Worker — Upload Queue Persistence
// Uses IndexedDB to persist upload tasks across page reloads.
// Does NOT intercept fetch requests (not a caching PWA).

const DB_NAME = 'photo-manager-queue';
const TASK_STORE = 'tasks';
const BLOB_STORE = 'blobs';
const DB_VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(TASK_STORE)) {
        db.createObjectStore(TASK_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE);
      }
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGet(store, key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbPut(store, value, key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const req = key !== undefined
      ? tx.objectStore(store).put(value, key)
      : tx.objectStore(store).put(value);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbDelete(store, key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const req = tx.objectStore(store).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function dbGetAll(store) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function notifyClients(message) {
  const clients = await self.clients.matchAll({ type: 'window' });
  for (const client of clients) {
    client.postMessage(message);
  }
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('message', async (event) => {
  const { type, task, taskId, status, progress, blob } = event.data || {};

  try {
    if (type === 'QUEUE_GET_ALL') {
      const tasks = await dbGetAll(TASK_STORE);
      event.source?.postMessage({ type: 'QUEUE_STATE', tasks });

    } else if (type === 'QUEUE_ADD') {
      await dbPut(TASK_STORE, { ...task, status: 'pending', progress: 0 });
      if (blob) await dbPut(BLOB_STORE, blob, taskId || task.id);
      await notifyClients({ type: 'QUEUE_CHANGED' });

    } else if (type === 'QUEUE_UPDATE') {
      const existing = await dbGet(TASK_STORE, taskId);
      if (existing) {
        await dbPut(TASK_STORE, { ...existing, status, progress });
        await notifyClients({ type: 'QUEUE_CHANGED' });
      }

    } else if (type === 'QUEUE_REMOVE') {
      await dbDelete(TASK_STORE, taskId);
      await dbDelete(BLOB_STORE, taskId);
      await notifyClients({ type: 'QUEUE_CHANGED' });

    } else if (type === 'QUEUE_GET_BLOB') {
      const storedBlob = await dbGet(BLOB_STORE, taskId);
      event.source?.postMessage({ type: 'QUEUE_BLOB', taskId, blob: storedBlob || null });
    }
  } catch (err) {
    console.error('[SW] Error handling message', type, err);
  }
});
