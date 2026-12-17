// Code is network-first. Shipped art is installed with the versioned cache.
const CACHE = 'shardwake-v7';
importScripts('art-files.js'); // the list of everything under art/
const FILES = ['./', 'index.html', 'css/style.css', 'js/game.js', 'js/ui.js', 'js/landscape.js', 'js/audio.js', 'js/art.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', ...self.ART_FILES];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('shardwake-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.includes('/art/')) {
    e.respondWith(caches.open(CACHE).then(cache => cache.match(e.request)).then(hit => hit || fetch(e.request)));
    return;
  }
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
