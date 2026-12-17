const CACHE = 'nichijo-ledger-v5';
const CACHE_PREFIX = 'nichijo-ledger-';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
        .map(key => caches.delete(key))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async cache => {
      // Always check the live site for page navigations; use the cached page only offline.
      if (event.request.mode === 'navigate') {
        try {
          const response = await fetch(new Request(event.request, { cache: 'no-store' }));
          if (response.ok) cache.put(event.request, response.clone());
          return response;
        } catch (error) {
          return (await cache.match(event.request)) ||
            (await cache.match('./index.html')) ||
            Response.error();
        }
      }

      // App assets are pre-cached during install, so they can be served offline.
      const cached = await cache.match(event.request);
      if (cached) return cached;
      try {
        const response = await fetch(event.request);
        if (response.ok) cache.put(event.request, response.clone());
        return response;
      } catch (error) {
        return Response.error();
      }
    })
  );
});
