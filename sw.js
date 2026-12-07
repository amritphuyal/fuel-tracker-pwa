// ponytail: network-first, so a new deploy shows up on next online launch with no version bumps.
// Switch to cache-first only if startup feels slow on bad networks.
const CACHE = 'fuel-v1';
const SHELL = ['./', './index.html', './style.css', './app.js', './calc.js', './chart.js',
  './manifest.webmanifest', './icons/icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
