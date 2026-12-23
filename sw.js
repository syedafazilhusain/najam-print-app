const CACHE_NAME = 'najam-cyber-cafe-v9';
const KEEP = [CACHE_NAME, 'najam-videos']; // films saved for offline stay through updates
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './art/printer.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.location.origin)) return;
  if (/\/app\/|version\.json|\.mp4/.test(request.url)) return; // big downloads and the update check always go to the network

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request).then((res) => res || caches.match('./')))
  );
});

// The first visit loads its files before this worker is in charge. The page sends their names, so the app opens offline from then on.
self.addEventListener('message', (event) => {
  const urls = (event.data?.keep || []).filter((u) => u.startsWith(self.location.origin) && !/\/app\/|version\.json|\.mp4/.test(u));
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => Promise.all(urls.map((u) => cache.match(u).then((hit) => hit || cache.add(u)).catch(() => {})))));
});
