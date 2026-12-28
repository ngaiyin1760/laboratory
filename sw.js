"use strict";

const cachePrefix = "laboratory-offline-";
const cacheName = cachePrefix + "unified-v12";
const home = new URL("./", self.registration.scope);
const index = new URL("index.html", home);
const legacy = new URL("rocket.html", home);
const pages = new Map([[home.pathname,home.href],[index.pathname,home.href],[legacy.pathname,legacy.href]]);
const assets = new Set(["manifest.webmanifest", "laboratory-192.png", "laboratory-512.png", "laboratory-maskable-512.png"]
  .map((file) => new URL(file, home).href));

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const files = [...new Set(pages.values()), ...assets];
    await cache.addAll(files.map((url) => new Request(url, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    const old = (await caches.keys()).filter((name) => name.startsWith(cachePrefix) && name !== cacheName);
    await Promise.all(old.map((name) => caches.delete(name)));
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== home.origin) return;
  url.search = "";

  const page = pages.get(url.pathname);
  if (event.request.mode === "navigate" && page) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(event.request);
        if (response.ok) {
          await cache.put(page, response.clone());
          return response;
        }
        return (await cache.match(page)) || response;
      } catch (error) {
        const cached = await cache.match(page);
        if (cached) return cached;
        throw error;
      }
    })());
  } else if (assets.has(url.href)) {
    event.respondWith(caches.open(cacheName).then(async (cache) =>
      (await cache.match(url.href)) || fetch(event.request)));
  }
});
