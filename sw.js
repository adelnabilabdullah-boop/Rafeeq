const CACHE_VERSION = 'rafeeq-cache-v5.0.0';
const CORE_ASSETS = [
  './',
  './index.html',
  './contract-print.html',
  './pet-id.html',
  './manifest.json',
  './assets/logo.svg',
  './css/style.css',
  './js/config.js',
  './js/i18n.js',
  './js/security.js',
  './js/auth-ocr.js',
  './js/services-contracts.js',
  './js/store-wallet-chat.js',
  './js/admin-app.js'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(CORE_ASSETS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// Network-First strategy so updates appear immediately without stale cache
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});
