// Proof Portal — Service Worker
// Keep this file in the SAME folder as index.html
// Bump this when you change the app: v2, v3...

const CACHE_NAME = "proof-portal-v2";

// Only files that ACTUALLY exist — if one 404s, the whole install fails
const ASSETS_TO_CACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

// Install — cache the shell, then take over straight away
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS_TO_CACHE))
      .catch((err) => console.log("SW install cache failed:", err))
  );
  self.skipWaiting();
});

// Activate — delete OLD caches, then claim the page
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

// Fetch — Network-first, fallback to cache
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  const isLiveData =
    url.hostname.includes("supabase.co") ||
    url.hostname.includes("stripe") ||
    url.hostname.includes("【entity-paypal¦canonical_name=paypal】");

  if (isLiveData) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && url.origin === self.location.origin) {
          const cacheCopy = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, cacheCopy);
          });
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request).then((cached) => {
          if (!cached && event.request.mode === "navigate") {
            return caches.match("./index.html");
          }
          return cached;
        });
      })
  );
});
