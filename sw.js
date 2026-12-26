
"use strict";

const CACHE_VERSION = "prayer-pwa-v10";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./prayer-times-index_mawaqit-v10.html",
  "./manifest.json",
  "./icon.jpeg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      for (const asset of CORE_ASSETS) {
        try {
          const res = await fetch(asset, { cache: "no-store" });
          if (res.ok) {
            await cache.put(asset, res);
          }
        } catch {
          // Skip assets that are not present under that filename in a given deployment
        }
      }
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

function isApiOrDynamicRequest(url) {
  return (
    url.hostname.includes("aladhan.com") ||
    url.hostname.includes("masjidbox.com") ||
    url.hostname.includes("mawaqit.net") ||
    url.hostname.includes("salahclock.app") ||
    url.hostname.includes("londonprayertimes.com") ||
    url.hostname.includes("nominatim.openstreetmap.org")
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin && !isApiOrDynamicRequest(url)) {
    return;
  }

  // Network-first for HTML pages and live prayer/mosque APIs, with cache fallback
  if (request.mode === "navigate" || isApiOrDynamicRequest(url)) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok && url.origin === self.location.origin) {
            const copy = networkResponse.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          if (request.mode === "navigate") {
            return (
              (await caches.match("./index.html")) ||
              (await caches.match("./prayer-times-index_mawaqit-v10.html")) ||
              (await caches.match("./"))
            );
          }
          return new Response(JSON.stringify({ offline: true }), {
            status: 503,
            headers: { "Content-Type": "application/json" }
          });
        })
    );
    return;
  }

  // Stale-while-revalidate for static assets (such as icon.jpeg and manifest.json)
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});

