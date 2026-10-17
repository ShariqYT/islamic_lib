const shellCache = "islamiclib-shell-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(shellCache)
      .then((cache) => cache.add("/offline"))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => (key.startsWith("islamiclib-shell-") && key !== shellCache) || key.startsWith("nasheed-library-shell-")).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const offlinePage = await caches.match("/offline");
      return offlinePage || Response.error();
    }));
    return;
  }

  if (!url.pathname.startsWith("/_next/static/")) return;
  event.respondWith(caches.match(request).then((cached) => {
    if (cached) return cached;
    return fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        void caches.open(shellCache).then((cache) => cache.put(request, copy));
      }
      return response;
    });
  }));
});

// Background reminders sent by the server (Web Push). The tag matches the in-page scheduler's, so a
// reminder that already rang in an open tab replaces itself instead of appearing twice.
self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data ? event.data.text() : "" }; }
  const title = typeof payload.title === "string" && payload.title ? payload.title : "IslamicLib";
  const options = {
    body: typeof payload.body === "string" ? payload.body : "",
    tag: typeof payload.tag === "string" ? payload.tag : undefined,
    icon: "/brand/icon-192.png",
    badge: "/brand/icon-192.png",
    data: { href: typeof payload.url === "string" ? payload.url : "/reminders" },
    renotify: false,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// Reminder notifications open (or focus) the page they point to.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.href) || "/", self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
    const existing = clients.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) {
      await existing.focus();
      if ("navigate" in existing) await existing.navigate(target.href);
      return;
    }
    await self.clients.openWindow(target.href);
  }));
});
