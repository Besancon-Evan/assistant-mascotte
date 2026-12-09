// Service worker : permet d'installer l'app et de l'ouvrir même hors ligne.
// Stratégie : réseau d'abord (les mises à jour apparaissent tout de suite), cache en secours.
const CACHE = "mascotte-v1";
const COQUILLE = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "config.js",
  "manifest.webmanifest",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
  "mascotte/neutre.svg",
  "mascotte/content.svg",
  "mascotte/reflechit.svg",
  "mascotte/surpris.svg",
  "mascotte/desole.svg",
  "mascotte/parle.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // allSettled : si tu remplaces les images par des PNG, l'installation ne casse pas
      .then((cache) => Promise.allSettled(COQUILLE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // On ne touche qu'aux fichiers de l'app (pas aux appels vers le worker)
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((rep) => {
        if (rep.ok) {
          const copie = rep.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copie));
        }
        return rep;
      })
      .catch(() => caches.match(req).then((rep) => rep || caches.match("index.html")))
  );
});
