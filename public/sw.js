/* MANAB-IBO Service Worker — app shell caching only.
   Never cache authenticated API responses, payment endpoints or sensitive data. */
const CACHE = 'manabibo-shell-v12';
const SHELL = [
  '/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/favicon-64.png',
  '/assets/css/design-system.css', '/assets/css/public.css', '/assets/css/app.css', '/assets/css/retail.css',
  '/assets/js/config.js', '/assets/js/ui.js', '/assets/js/store.js', '/assets/js/api.js',
  '/assets/js/offline.js', '/assets/js/router.js', '/assets/js/app.js',
  '/assets/js/pages/public.js', '/assets/js/pages/auth.js', '/assets/js/pages/dashboard.js',
  '/assets/js/pages/inventory.js', '/assets/js/pages/pos.js', '/assets/js/pages/modules.js',
  '/assets/js/pages/reports.js', '/assets/js/pages/retail.js', '/assets/js/pages/retail-pos.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // API responses are never cached by the service worker.
  if (url.pathname.startsWith('/api/')) return;
  e.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => cached || caches.match('/'));
      return cached || network;
    })
  );
});
