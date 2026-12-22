/* Offline cache. Bump VERSION when files change so phones pick up the update. */
const VERSION = 'trainlog-v12';
const FILES = ['./', 'index.html', 'styles.css', 'js/core.js', 'js/coach.js', 'js/app.js', 'js/visuals.js', 'js/lift.js', 'js/cardio.js', 'js/stretch.js', 'js/body.js', 'js/today.js', 'js/stats.js', 'js/more.js', 'data/exercises.json', 'data/extras.json', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Network first so updates show up when online, cache when offline.
// no-cache revalidates with the server, so one page load never mixes old and new files.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
