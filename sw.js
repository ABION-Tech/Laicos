/* =====================================================================
   Laicos Farm — Service Worker
   Strategy: cache-first for the app shell; network-first for everything else.
   Fonts (Google Fonts CDN) are cached on first fetch so the app still looks
   right when offline.
   ===================================================================== */

const CACHE_NAME = 'laicos-farm-v1';

// App shell — the minimum set needed to boot the UI.
const SHELL = [
  './laicos_v15.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

/* ---------- install ---------- */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

/* ---------- activate ---------- */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

/* ---------- fetch ---------- */
self.addEventListener('fetch', event => {
  // Only intercept GET requests; let POST/PUT through unchanged.
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // App shell + local assets → cache-first
  if (url.origin === self.location.origin || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(event.request).then(cached => {
        if (cached) return cached;
        return fetch(event.request).then(response => {
          // Only cache successful, non-opaque responses for local assets.
          if (response && response.status === 200 && response.type !== 'opaque') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        }).catch(() => cached); // if network fails, cached is undefined → browser shows offline
      })
    );
    return;
  }

  // Everything else (e.g. mock API calls that never leave the page) — pass through.
  // No response interception needed; the MOCK backend runs entirely in-page.
});
