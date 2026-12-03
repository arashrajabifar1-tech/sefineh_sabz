'use strict';
const CACHE_PREFIX = 'sefineh-sabz-shell-';
const CACHE_NAME = CACHE_PREFIX + 'v134.0.0';
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./privacy-policy.html",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./assets/css/app.css",
  "./assets/js/runtime/changelog.js",
  "./assets/js/runtime/config.js",
  "./assets/js/runtime/performance.js",
  "./assets/js/core/game-engine.js",
  "./assets/js/runtime/battery-debug.js",
  "./assets/js/modes/breaker-quest.js",
  "./assets/js/ui/mode-picker.js"
];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_ASSETS);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response && response.ok) await cache.put('./index.html', response.clone());
        return response;
      } catch (_) {
        return (await cache.match(request)) || (await cache.match('./index.html')) || Response.error();
      }
    })());
    return;
  }
    const CORE_PATHS = new Set(CORE_ASSETS.map(asset => new URL(asset, self.location.href).pathname));
  const isCoreAsset = CORE_PATHS.has(url.pathname);
  if (!isCoreAsset) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok) await cache.put(request, response.clone());
      return response;
    } catch (_) { return Response.error(); }
  })());
});
