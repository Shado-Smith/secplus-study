// Offline support. Gets the newest files from the network first, and uses
// the saved copy only when there is no network (or it is very slow).
// Bump VERSION on every release.
const VERSION = 'secplus-2026-12-12-2';
const SHELL = [
  './', 'index.html', 'css/app.css', 'js/app.js', 'js/core.js', 'js/sync.js', 'js/config.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'data/questions/bank-1.json', 'data/questions/bank-2.json', 'data/questions/bank-3.json', 'data/questions/bank-4.json',
  'data/questions/bank-5.json', 'data/questions/bank-6.json', 'data/questions/bank-7.json', 'data/questions/bank-8.json',
  'data/questions/bank-9.json', 'data/questions/bank-10.json', 'data/questions/bank-11.json'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return; // never touch GitHub API calls
  e.respondWith(caches.open(VERSION).then(async cache => {
    const net = fetch(e.request).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    const slow = new Promise(res => setTimeout(res, 4000));
    try {
      const r = await Promise.race([net, slow.then(() => cache.match(e.request, { ignoreSearch: true }).then(h => h || net))]);
      return r || net;
    } catch {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw new Error('offline and not cached');
    }
  }));
});
