// ponytail: network-first, so a new deploy shows up on next online launch with no version bumps.
// Weak signal at the pump: give the network 3s, then serve the cached copy.
const CACHE = 'fuel-v4';
const SHELL = ['./', './index.html', './style.css', './tokens.css', './base.css', './fonts/sofia-sans-extra-condensed.woff2', './fonts/barlow-400.woff2', './fonts/barlow-500.woff2', './app.js', './calc.js', './chart.js',
  './fun.js', './fun-ui.js', './fun.css', './useful.js', './useful-ui.js', './useful.css',
  './manifest.webmanifest', './icons/icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});
// drop every older cache: caches.match() searches oldest first, so a stale fuel-v1 would win
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const net = fetch(e.request).then(res => {
    if (!res.ok) throw new Error(res.status); // never cache or show an error page over the good copy
    const copy = res.clone();
    e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)));
    return res;
  });
  const cached = () => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }));
  const timeout = new Promise(r => setTimeout(r, 3000)).then(cached);
  e.respondWith(
    // first of: network success, or cache after 3s; if network fails fast, cache (or the network error if nothing cached)
    Promise.race([net, timeout.then(r => r || net)]).catch(() => cached().then(r => r || net))
  );
});
