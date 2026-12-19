// Offline support for the built dashboard (registered only in production builds, see src/main.jsx).
// • App shell: the page, manifest and icons are cached on install.
// • Hashed assets (JS, CSS, fonts): cache first; their names change when their content does.
// • Data (data/*.json): network first, so it is fresh when online; the last copy is used offline.
// • /api/ is never cached (it only exists under npm run dev).
// • P-10: on install, every file in precache.json (written by scripts/precache.mjs after each build) is cached, so all
//   pages open offline even if never visited. VERSION is replaced per build, so a new deploy installs a new worker.
const VERSION = 'clovert-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './favicon.svg', './apple-touch-icon.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(SHELL);
    try {
      const { files = [] } = await (await fetch('./precache.json', { cache: 'no-store' })).json();
      // In small batches, and one failed file never stops the rest (it is fetched on first use instead).
      for (let i = 0; i < files.length; i += 20) await Promise.all(files.slice(i, i + 20).map((f) => c.add(f).catch(() => null)));
    } catch { /* no precache list (dev, or an older build): pages are cached as they are visited */ }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const networkFirst = async (req, fallback) => {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req, { ignoreSearch: true })) ?? (fallback ? cache.match(fallback) : Response.error());
  }
};
const cacheFirst = async (req) => {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
};

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/')) return;
  if (request.mode === 'navigate') return e.respondWith(networkFirst(request, './index.html'));
  if (url.pathname.includes('/data/')) return e.respondWith(networkFirst(request));
  if (url.pathname.includes('/assets/') || url.pathname.includes('/thumbs/')) return e.respondWith(cacheFirst(request));
  e.respondWith(networkFirst(request));
});
