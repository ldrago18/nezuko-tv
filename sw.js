/* चिमणी · Midnight Radio & नेझुको TELEVISION — Service Worker (v33)
   Enables native "Install app" prompt on Chrome/Brave/Edge & clean offline shell. */
const CACHE = "chimani-tv-v33";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/styles.css",
  "./config/tracks.config.js",
  "./config/tv-channels.config.js",
  "./js/storage.js",
  "./js/visualizer.js",
  "./js/audio-engine.js",
  "./js/pass.js",
  "./js/tv-engine.js",
  "./js/app.js",
  "./assets/icon-192.png",
  "./assets/icon.png",
  "./assets/icon-maskable-512.png",
  "./assets/art.jpg",
  "./assets/phone-scene.webp",
  "./assets/phone-veranda.webp",
  "./assets/wide-scene.webp",
  "./assets/wide-veranda.webp",
  "./assets/trio-idle.webp",
  "./assets/trio-dance.webp",
  "./assets/tv-room-wide.webp",
  "./assets/tv-room-phone.webp",
  "./assets/tv-splash.webp"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // Cache each shell asset independently: one unavailable file must not
      // prevent the rest of the offline experience from being installed.
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes("/assets/")) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      }))
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("./index.html")))
  );
});
