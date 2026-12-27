// Keeps a copy of the app itself so it opens offline. Always prefers the
// network, so updates arrive straight away. Your data is never cached here.
const CACHE = 'spend-shell-16';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const ours = url.origin === self.location.origin || url.hostname === 'cdn.jsdelivr.net';
  if (e.request.method !== 'GET' || !ours) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request, url.origin === self.location.origin ? { cache: 'no-cache' } : undefined).then((r) => {
      if (r.ok || r.type === 'opaque') cache.put(e.request, r.clone());
      return r;
    });
    if (!saved) return fresh;
    // On a crawling connection, open from the copy after 3 seconds.
    const slow = new Promise((resolve) => setTimeout(() => resolve(saved), 3000));
    return Promise.race([fresh.catch(() => saved), slow]);
  })());
});
