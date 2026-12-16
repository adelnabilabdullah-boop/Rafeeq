const CACHE_NAME = "rafeeq-static-v6-1-5";
const APP_SHELL = ["./", ...["./account.html","./admin.html","./appointments.html","./assets/paw-192.png","./assets/paw-512.png","./assets/paw.svg","./assets/rafeeq-logo.png","./assets/rafeeq-icon-192.png","./assets/rafeeq-icon-512.png","./assets/rafeeq-icon-1024.png","./assets/apple-touch-icon.png","./assets/favicon-64.png","./assets/play-store-icon-512.png","./assets/ios-app-icon-1024.png","./assets/android-adaptive-foreground-512.png","./care.html","./contract-print.html","./contracts.html","./css/account.css","./css/admin.css","./css/branding.css","./css/care.css","./css/contract-print.css","./css/extended.css","./css/feature-pages.css","./css/i18n.css","./css/inbox.css","./css/notifications.css","./css/orders.css","./css/qr.css","./css/services.css","./css/store.css","./css/styles.css","./css/support.css","./css/wallet.css","./hosting.html","./inbox.html","./index.html","./js/account-page.js","./js/admin-page.js","./js/app-config.js","./js/app.js","./js/appointments-page.js","./js/backend.js","./js/branding.js","./js/care-page.js","./js/contract-print-page.js","./js/contracts-page.js","./js/firebase-config.js","./js/firebase.js","./js/hosting-page.js","./js/inbox-page.js","./js/i18n.js","./js/notifications-page.js","./js/orders-page.js","./js/pet-id-page.js","./js/pets-page.js","./js/qr-page.js","./js/rescuers-page.js","./js/services-page.js","./js/store-page.js","./js/support-page.js","./js/wallet-page.js","./manifest.webmanifest","./notifications.html","./orders.html","./pet-id.html","./pets.html","./privacy.html","./qr.html","./rescuers.html","./rescuer-agreement.html","./services.html","./store.html","./support.html","./terms.html","./wallet.html"]];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("rafeeq-static-") && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(fetch(new Request(request, { cache: "reload" })).then(response => {
    if (response && response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); }
    return response;
  }).catch(() => caches.match(request).then(cached => cached || (request.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
});
