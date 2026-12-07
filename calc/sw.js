/* retired service worker for /calc/ — cleans up only its own "calc-" caches and then stays inert (no fetch handler) */
const PREFIX = 'calc-';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.indexOf(PREFIX) === 0).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
