// Snooker Academy 101 service worker: makes the app open offline and load fast.
// Bump VERSION whenever you upload a new index.html so phones pick it up.
// v33: GitHub Pages sends Cache-Control max-age=600, and a plain fetch()
// honours the phone's HTTP cache — so "network-first" could still serve the
// previous version for up to 10 minutes after an update (Glen, 23 Dec 2026,
// scp-v32 invisible on reopen). Same-origin requests now revalidate
// (cache:'no-cache', cheap 304 when unchanged) and install fetches fresh.
const VERSION = 'scp-v62';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u =>
    fetch(new Request(u, { cache: 'reload' })).then(res => { if (res.ok) return c.put(u, res); })
  ))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // the app itself: revalidate with the network every time so updates arrive
  // immediately, fall back to the saved copy offline
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' })).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
    return;
  }
  // fonts and the 3D library: keep a copy once downloaded
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'cdnjs.cloudflare.com') {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res;
    })));
  }
  // everything else (the Claude API) goes straight to the network
});
