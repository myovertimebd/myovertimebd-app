const CACHE_NAME = "my-overtime-v3.6.4";
const NEW_HOME = new URL("/", self.location.origin).href;
const PRECACHE_ASSETS = [
  "/",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/icon.svg",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        PRECACHE_ASSETS.map((url) =>
          fetch(url, { cache: "reload" })
            .then((response) => {
              if (!response.ok && response.status !== 0) return;
              return cache.put(url, response);
            })
            .catch(() => {})
        )
      )
    )
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => (k !== CACHE_NAME ? caches.delete(k) : undefined))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.pathname.includes("sw.js")) return;
  // Update/notice checks must always hit the network and must never be cached.
  if (url.hostname === "admin.myovertimebd.com") return;

  const isCDN =
    url.hostname === "cdn.jsdelivr.net" ||
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com";

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && (networkResponse.status === 200 || networkResponse.status === 0)) {
            const cacheCopy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cacheCopy));
          }
          return networkResponse;
        })
        .catch(() =>
          caches.match("/").then(
            (cached) =>
              cached ||
              new Response("You are offline. Please reconnect and try again.", {
                status: 503,
                headers: { "Content-Type": "text/plain; charset=utf-8" },
              })
          )
        )
    );
    return;
  }

  if (
    isCDN ||
    url.pathname.includes("/_next/") ||
    url.pathname.match(/\.(png|jpg|jpeg|svg|gif|woff2?|ttf|otf|css|js)$/)
  ) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && (networkResponse.status === 200 || networkResponse.status === 0)) {
              const cacheCopy = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cacheCopy));
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);
        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && (networkResponse.status === 200 || networkResponse.status === 0)) {
          const cacheCopy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cacheCopy));
        }
        return networkResponse;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedResponse = await cache.match(event.request);
        return (
          cachedResponse ||
          new Response("Offline: Network unavailable.", {
            status: 503,
            headers: { "Content-Type": "text/plain" },
          })
        );
      })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      if (clientList.length > 0) {
        const focused = clientList.find((c) => c.focused) || clientList[0];
        return focused.focus();
      }
      return clients.openWindow(NEW_HOME);
    })
  );
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : { title: "My Overtime", body: "আপনার কাজ সেভ করুন!" };
  const options = {
    body: data.body,
    icon: "/icon-192.png",
    badge: "/icon.svg",
    vibrate: [500, 100, 500, 100, 500],
    tag: "daily-reminder",
    renotify: true,
    data: { url: "" },
    actions: [{ action: "open", title: "Open App", icon: "/icon.svg" }],
  };
  event.waitUntil(self.registration.showNotification(data.title, options));
});
