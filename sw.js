const CACHE_NAME = 'najam-cyber-cafe-v11';
const SHARED = 'najam-shared'; // files sent here with "Share", until the app takes them
const KEEP = [CACHE_NAME, 'najam-videos', SHARED]; // films saved for offline stay through updates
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
  if (request.method === 'POST' && new URL(request.url).pathname === new URL('./share', self.registration.scope).pathname) {
    event.respondWith(keepShared(request));
    return;
  }
  if (request.method !== 'GET' || !request.url.startsWith(self.location.origin)) return;
  if (/\/app\/|version\.json|\.mp4/.test(request.url)) return; // big downloads and the update check always go to the network

  // Files in assets/ carry their content in their name and never change: the phone's copy opens at once.
  if (/\/(assets|ocr|seg)\//.test(request.url)) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((response) => {
      if (response.status === 200) { const clone = response.clone(); caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {}); }
      return response;
    })));
    return;
  }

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

// Chrome's installed app (manifest.json, share_target): the files arrive as a form. They wait in a cache for the page.
async function keepShared(request) {
  const home = Response.redirect(new URL('./?mode=customer#app', self.registration.scope).href, 303);
  try {
    const files = (await request.formData()).getAll('files').filter((f) => typeof f !== 'string').slice(0, 20);
    await caches.delete(SHARED);
    const cache = await caches.open(SHARED);
    await Promise.all(files.map((f, i) => cache.put(new URL(`./shared/${i}`, self.registration.scope).href, new Response(f.size > 25 * 1048576 ? '' : f, {
      headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Name': encodeURIComponent(f.name), 'X-Size': String(f.size) },
    }))));
  } catch { /* the app opens without the file */ }
  return home;
}
