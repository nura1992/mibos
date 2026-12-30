/* MANAB-IBO Service Worker — app shell caching only.
   Never cache authenticated API responses, payment endpoints or sensitive data.
   Shell requests use the network first so a deployment is visible on reload;
   the cache is reserved for offline use. */
const CACHE = 'manabibo-shell-v13';
const SHELL = [
  '/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/favicon-64.png',
  '/assets/css/design-system.css', '/assets/css/public.css', '/assets/css/app.css', '/assets/css/retail.css',
  '/assets/js/config.js', '/assets/js/ui.js', '/assets/js/store.js', '/assets/js/api.js',
  '/assets/js/offline.js', '/assets/js/router.js', '/assets/js/app.js',
  '/assets/js/pages/public.js', '/assets/js/pages/auth.js', '/assets/js/pages/dashboard.js',
  '/assets/js/pages/inventory.js', '/assets/js/pages/pos.js', '/assets/js/pages/modules.js',
  '/assets/js/pages/reports.js', '/assets/js/pages/retail.js', '/assets/js/pages/retail-pos.js'
];
const SHELL_PATHS = new Set(SHELL);

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Bypass the HTTP cache while priming a new shell; otherwise an old
    // max-age response can be copied into this new cache version.
    await cache.addAll(SHELL.map(path => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith('manabibo-shell-') && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // API responses are never cached by the service worker.
  if (url.pathname.startsWith('/api/')) return;
  if (req.mode !== 'navigate' && !SHELL_PATHS.has(url.pathname)) return;

  const network = fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE).then(cache => cache.put(req, copy)));
    }
    return res;
  }).catch(async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    if (req.mode === 'navigate') {
      const shell = await caches.match('/');
      if (shell) return shell;
    }
    return new Response('Offline and not cached.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  });
  e.respondWith(network);
});
