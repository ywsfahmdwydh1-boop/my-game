/* retired service worker for /calc/ — cleans only its own "calc-" caches, unregisters itself and sends open tabs to /calc2/ */
const PREFIX = 'calc-';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.indexOf(PREFIX) === 0).map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((cs) => cs.forEach((c) => { try { c.navigate(new URL('../calc2/', self.registration.scope).href); } catch (err) {} }))
  );
});
