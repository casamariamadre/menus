/* Sube VERSION en cada cambio para que los móviles se actualicen. */
var VERSION = 'mm-menus-v0.6.10';
var ARCHIVOS = ['./', 'index.html', 'comun.css', 'styles.css', 'config.js', 'alergenos.js', 'datos-demo.js', 'datos.js', 'app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/logo-casa-maria-madre.png'].concat([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return 'ayuda/guia-' + (n < 10 ? '0' : '') + n + '.webp'; }));
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(ARCHIVOS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSION && k.indexOf('mm-menus-') === 0; /* solo borra versiones antiguas de Menús */ }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // solo se guardan los archivos de esta dirección
  e.respondWith(fetch(e.request).then(function (r) {
    var copia = r.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, copia); }); return r;
  }).catch(function () { return caches.match(e.request); }));
});
