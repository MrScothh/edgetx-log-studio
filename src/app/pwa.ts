import { BUILD_TARGET } from './platform';
import { openFiles } from './store';

/** Register the service worker in the PWA build only (desktop and single-file builds need none). */
export function registerServiceWorker() {
  if (BUILD_TARGET !== 'pwa' || !('serviceWorker' in navigator) || location.protocol === 'file:') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Service worker registration failed', e));
  });
  // file handling API: logs opened with the installed web app
  const lq = (window as unknown as { launchQueue?: { setConsumer: (f: (p: { files: FileSystemFileHandle[] }) => void) => void } }).launchQueue;
  lq?.setConsumer((params) => {
    void openFiles(params.files.map((h) => ({ name: h.name, data: async () => (await h.getFile()).arrayBuffer() })));
  });
}
