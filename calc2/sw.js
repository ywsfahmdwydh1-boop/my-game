/* calc2 app service worker — only ever touches its own "car-" caches */
const PREFIX = 'calc2-';
const CACHE = 'calc2-v3';
const ASSETS = ['./', './index.html', './app.js?v=2055', './manifest.json', '../calc/engine.js', '../calc/modes.js', '../calc/icon.svg', '../calc/1-skin480.webp', '../calc/skin-data.js'];
const EXTRA = ['/my-game/calc/'];
const own = (k) => k.indexOf(PREFIX) === 0;
const legacy = (k) => k === 'calc2-v1';
const SCOPE = new URL(self.registration.scope).pathname;
const inScope = (p) => [SCOPE].concat(EXTRA).some((s) => p.indexOf(s) === 0);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => (own(k) || legacy(k)) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin && !inScope(url.pathname)) return;
  e.respondWith(
    caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true })).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.open(CACHE).then((c) => c.match('./index.html')));
    })
  );
});
