const CACHE_NAME = 'rafeeq-v4-cache';
const ASSETS = [
  './',
  './index.html',
  './pet-id.html',
  './contract-print.html',
  './css/style.css',
  './js/config.js',
  './js/i18n.js',
  './js/qr-generator.js',
  './js/auth-geo.js',
  './js/wallet-escrow.js',
  './js/app.js',
  './assets/logo.svg',
  './manifest.json'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((res) => res || fetch(e.request))
  );
});
