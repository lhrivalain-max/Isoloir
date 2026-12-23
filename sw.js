// Hors ligne : le site reste lisible grâce au cache, mais le réseau est toujours interrogé en premier pour avoir la dernière version.
const CACHE = "isoloir-v38";
const SHELL = ["./", "index.html", "style.css?v=33", "app.js?v=30", "features.js?v=7", "mesure.js?v=1", "logo.svg?v=1", "icons/icon-192.png?v=3"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.endsWith("posts.json")) {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r.ok ? r : caches.match(e.request).then((m) => m || r); })
      .catch(() => caches.match(e.request)));
    return;
  }
  // réseau d'abord : les mises à jour du site arrivent tout de suite ; le cache ne sert qu'hors ligne
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request)));
});
