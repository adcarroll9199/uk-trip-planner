const SHELL = 'trip-shell-v15';
const TILES = 'trip-tiles-v1';
const MAX_TILES = 1500;
const SHELL_FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'js/app.js', 'js/icons.js', 'js/ui.js', 'js/logic.js', 'js/store.js', 'js/config.js', 'js/views/settings.js',
  'js/schema.js', 'js/ideas.js', 'js/views/bookings.js', 'js/views/todo.js', 'js/views/places.js',
  'js/firestore-backend.js', 'js/pins.js', 'js/entries.js', 'js/edit.js', 'js/geocode.js', 'js/views/map.js', 'js/views/today.js', 'js/views/itinerary.js', 'js/views/timeline.js', 'js/weather.js', 'js/views/weather-card.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css',
  'vendor/fonts/fraunces-latin-400-normal.woff2',
  'vendor/fonts/fraunces-latin-600-normal.woff2',
  'vendor/fonts/fraunces-latin-400-italic.woff2',
  'vendor/fonts/source-sans-3-latin-400-normal.woff2',
  'vendor/fonts/source-sans-3-latin-600-normal.woff2',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => Promise.allSettled(SHELL_FILES.map((f) => c.add(/^https?:/.test(f) ? f : new Request(f, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== TILES).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_TILES; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'nominatim.openstreetmap.org' || url.hostname.endsWith('googleapis.com') || url.hostname.endsWith('firebaseio.com')) return;
  if (/(^|\.)tile\.openstreetmap\.org$/.test(url.hostname)) {
    let doneBg;
    e.waitUntil(new Promise((r) => { doneBg = r; }));
    const cachedFetch = async () => {
      const cache = await caches.open(TILES);
      const hit = await cache.match(req);
      const refresh = async () => {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') { try { await cache.put(req, res.clone()); await trim(cache); } catch { /* quota: still return the response */ } }
        return res;
      };
      if (hit) { refresh().catch(() => {}).finally(doneBg); return hit; }
      return refresh().finally(doneBg);
    };
    const p = cachedFetch();
    p.catch(doneBg);
    e.respondWith(p);
    return;
  }
  if (url.href.startsWith('https://www.gstatic.com/firebasejs/')) {
    e.respondWith((async () => {
      const c = await caches.open(SHELL);
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) { try { await c.put(req, res.clone()); } catch { /* quota */ } }
      return res;
    })());
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(async (hit) => {
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) { try { await (await caches.open(SHELL)).put(req, res.clone()); } catch { /* quota */ } }
      return res;
    }));
  }
});
