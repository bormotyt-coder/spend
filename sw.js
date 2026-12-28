// Keeps a copy of the app itself so it opens offline. Always prefers the
// network, so updates arrive straight away. Your data is never cached here.
// Fonts are the exception: they never change, so the saved copy is used at once,
// and it's carried over from one version to the next.
const CACHE = 'spend-shell-21';
const FONTS = ['fonts/onest-latin-wght-normal.woff2', 'fonts/jersey-10-latin-400-normal.woff2'];
const isFont = (url) => url.pathname.endsWith('.woff2');
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // A font that can't be had now is fetched when it's needed, so never stop the update for it.
    await Promise.all(FONTS.map(async (f) => {
      const old = await caches.match(f, { ignoreSearch: true });
      const r = old || await fetch(f).catch(() => null);
      if (r && r.ok) await cache.put(f, r);
    }));
  })());
});
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  const ours = url.origin === self.location.origin || url.hostname === 'cdn.jsdelivr.net';
  if (e.request.method !== 'GET' || !ours) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request, { ignoreSearch: true });
    if (saved && isFont(url)) return saved;
    const fresh = fetch(e.request, url.origin === self.location.origin ? { cache: 'no-cache' } : undefined).then((r) => {
      if (r.ok || r.type === 'opaque') cache.put(e.request, r.clone());
      return r;
    });
    if (!saved) return fresh;
    // On a crawling connection, open from the copy after 3 seconds. An error
    // from the server is no better than no answer.
    const slow = new Promise((resolve) => setTimeout(() => resolve(saved), 3000));
    return Promise.race([fresh.then((r) => r.ok || r.type === 'opaque' ? r : saved, () => saved), slow]);
  })());
});
