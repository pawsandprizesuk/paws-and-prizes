const CACHE_NAME = "paws-prizes-shell-v5";
const APP_SHELL = ["/", "/app-shell.js", "/app-shell.css", "/manifest.webmanifest", "/pwa-icon.svg", "/offline.html"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Never cache admin, account, API, checkout, or other personalised/dynamic responses.
  if (url.pathname.startsWith("/admin") || url.pathname.startsWith("/api/") || ["/account.html", "/basket.html", "/login.html", "/register.html"].includes(url.pathname)) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(request).then(cached => cached || caches.match("/offline.html"))));
    return;
  }
  if (APP_SHELL.includes(url.pathname)) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(request, copy)); }
      return response;
    })));
  }
});
