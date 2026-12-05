// Proof Portal — Service Worker
// Keep this file in the SAME folder as index.html
// Version this name when you change the app: v2, v3...

const CACHE_NAME = "proof-portal-v1";

// NOTE: relative paths, not /paths.
// /index.html breaks on GitHub Pages subfolders.
// ./ works everywhere.
const ASSETS_TO_CACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png"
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
// Your old version missed this, so old files would stick around forever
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
// Good for a live portal: fresh data when online, still opens when offline
self.addEventListener("fetch", (event) => {
  // Only handle GET — never cache POST / Supabase writes
  if (event.request.method !== "GET") return;

  // Never cache Supabase / Stripe / PayPal — always go to network
  const url = new URL(event.request.url);
  const isLiveData =
    url.hostname.includes("supabase.co") ||
    url.hostname.includes("stripe") ||
    url.hostname.includes("paypal");

  if (isLiveData) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Only cache good, same-origin responses
        if (response && response.status === 200 && url.origin === self.location.origin) {
          const cacheCopy = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, cacheCopy);
          });
        }
        return response;
      })
      .catch(() => {
        // Offline: serve from cache
        return caches.match(event.request).then((cached) => {
          // If it's a page navigation and nothing cached, show the app shell
          if (!cached && event.request.mode === "navigate") {
            return caches.match("./index.html");
          }
          return cached;
        });
      })
  );
});
