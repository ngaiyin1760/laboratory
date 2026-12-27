"use strict";

const cachePrefix = "laboratory-offline-";
const cacheName = cachePrefix + "f1-v3";
const home = new URL("./", self.registration.scope);
const index = new URL("index.html", home);
const assets = new Set(["manifest.webmanifest", "laboratory-192.png", "laboratory-512.png", "laboratory-maskable-512.png"]
  .map((file) => new URL(file, home).href));

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([home.href, ...assets].map((url) => new Request(url, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter((name) => name.startsWith(cachePrefix) && name !== cacheName);
    await Promise.all(old.map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== home.origin) return;
  url.search = "";

  if (event.request.mode === "navigate" && [home.pathname, index.pathname].includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(event.request);
        if (response.ok) {
          await cache.put(home.href, response.clone());
          return response;
        }
        return (await cache.match(home.href)) || response;
      } catch (error) {
        const cached = await cache.match(home.href);
        if (cached) return cached;
        throw error;
      }
    })());
  } else if (assets.has(url.href)) {
    event.respondWith(caches.open(cacheName).then(async (cache) =>
      (await cache.match(url.href)) || fetch(event.request)));
  }
});
