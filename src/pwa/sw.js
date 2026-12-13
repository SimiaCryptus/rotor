const CACHE_NAME = 'rotor-pwa-v1';
const ASSETS = [
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './favicon-32.png',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        for (const asset of ASSETS) {
          try {
            await cache.add(asset);
          } catch {
            // Continue if any optional asset is unavailable
          }
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Bypass caching for the Cognotik API proxy and Google Drive APIs
  if (
    url.hostname.includes('cognotik.com') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('google.com') ||
    url.hostname.includes('gstatic.com') ||
    url.pathname.startsWith('/api-proxy/')
  ) {
    return;
  }

  if (event.request.method === 'GET') {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const fetchPromise = fetch(event.request)
          .then((networkRes) => {
            if (
              networkRes &&
              networkRes.status === 200 &&
              event.request.url.startsWith(self.location.origin)
            ) {
              const resClone = networkRes.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, resClone));
            }
            return networkRes;
          })
          .catch(() => {
            if (event.request.mode === 'navigate') {
              // Drive opens the editor as "<Open URL>?state=…": serve the app shell whatever the query.
              return caches.match('./index.html', { ignoreSearch: true });
            }
            return cached;
          });

        // Never answer Drive launch URLs (?state=) from cache: they must reach the live page.
        if (event.request.mode === 'navigate' && url.search) return fetchPromise;
        return cached || fetchPromise;
      })
    );
  }
});
