/* Prelinify offline cache.
   App files: network first (always the newest version when online), saved copy when offline.
   Fonts and libraries from other sites: saved copy first (they never change). */
const CACHE = 'prelinify-v20';
const FILES = ['./', './index.html', './core.js', './fontlib.js', './tools.js', './panels.js', './cutout.js', './main.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './fonts/Outfit-Regular.ttf', './fonts/Outfit-Bold.ttf', './fonts/YoungSerif-Regular.ttf', './fonts/InstrumentSans-Regular.ttf', './fonts/InstrumentSans-Bold.ttf'];

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's HTTP cache, so a new release never saves an old copy
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f =>
    fetch(new Request(f, { cache: 'reload' })).then(r => r.ok && c.put(f, r)).catch(() => { })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html'))));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net|staticimgly\.com/.test(url.host)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
