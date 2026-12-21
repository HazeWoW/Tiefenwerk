/* Offline-Speicher. Bei jedem Update die Versionsnummer erhöhen. */
const CACHE = 'tiefenwerk-1.8.4';
const FILES = ['./', 'index.html', 'style.css', 'game.js', 'ui.js', 'manifest.json',
  'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    // no-cache: am Browser-Zwischenspeicher (GitHub: bis 10 min) vorbei beim Server nachfragen
    fetch(new URL(e.request.url).origin === self.location.origin ? e.request.url : e.request, { cache: 'no-cache' }).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
