/* PWA cache / asset bust: bump when icons or manifest change (v4). */
self.addEventListener("install", event => {
  self.skipWaiting();
});

self.addEventListener("fetch", event => {
  event.respondWith(fetch(event.request));
});