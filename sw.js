const CACHE = 'jenny-lap-3e8ad98f';
const ASSETS = ["./", "index.html", "style.css", "lunar.js", "app.js", "lunar-data.js", "manifest.webmanifest", "img/jennilla-idle.webp", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "sw.js"];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(ASSETS.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  if (r.url.indexOf(location.origin) !== 0) return;
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return fetch(r).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (x) { x.put(r, copy); }); }
      return res;
    }).catch(function (err) {
      if (r.mode === 'navigate') return caches.match('./');
      throw err;
    });
  }));
});
