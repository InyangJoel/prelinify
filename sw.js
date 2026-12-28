/* Prelinify offline cache */
const CACHE = 'prelinify-v11';
const FILES = ['./', './index.html', './core.js', './tools.js', './panels.js', './main.js', './cutout.js', './fontlib.js', './fonts/Outfit-Regular.ttf', './fonts/Outfit-Bold.ttf', './manifest.webmanifest', './icon-192.png', './icon-512.png', './fonts/YoungSerif-Regular.ttf', './fonts/InstrumentSans-Regular.ttf', './fonts/InstrumentSans-Bold.ttf'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin) && !/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net|staticimgly\.com/.test(e.request.url)) return;
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
