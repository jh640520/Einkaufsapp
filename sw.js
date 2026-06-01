/* Service Worker für die Einkaufsliste-App
   Strategie:
   - App-Dateien (HTML): network-first -> online immer aktuell, offline aus Cache
   - Schriften (Google Fonts): cache-first -> einmal geladen, danach offline verfügbar
   Bei jedem Versionssprung unten die Zahl erhöhen, dann wird der alte Cache automatisch verworfen. */

const CACHE_VERSION = "einkauf-v2";
const APP_SHELL = [
  "./",
  "./index.html"
];

/* Installieren: App-Gerüst vorab in den Cache legen */
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

/* Aktivieren: alte Cache-Versionen aufräumen */
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

/* Anfragen abfangen */
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  const isFont =
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com";

  // Schriften: erst Cache, sonst Netz (und dann cachen)
  if (isFont) {
    event.respondWith(
      caches.match(req).then(hit =>
        hit || fetch(req).then(res => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then(c => c.put(req, copy));
          return res;
        }).catch(() => hit)
      )
    );
    return;
  }

  // App-Navigation/HTML: erst Netz (aktuell halten), bei Offline aus Cache
  if (req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html")) {
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then(c => c.put(req, copy));
        return res;
      }).catch(() =>
        caches.match(req).then(hit => hit || caches.match("./index.html"))
      )
    );
    return;
  }

  // Alles andere: erst Cache, sonst Netz
  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req))
  );
});
