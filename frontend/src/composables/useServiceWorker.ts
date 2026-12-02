import { onMounted } from 'vue';

let registered = false;

export function useServiceWorker() {
  onMounted(async () => {
    if (registered || !('serviceWorker' in navigator)) return;
    registered = true;
    try {
      await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      console.log('[SW] Registered');
    } catch (err) {
      console.warn('[SW] Registration failed:', err);
    }
  });

  function postMessage(msg: unknown) {
    navigator.serviceWorker.controller?.postMessage(msg);
  }

  function onMessage(handler: (data: unknown) => void) {
    navigator.serviceWorker.addEventListener('message', (e) => handler(e.data));
  }

  return { postMessage, onMessage };
}
