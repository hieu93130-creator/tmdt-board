/* Service Worker for TMDT Board iOS PWA (Caching + Web Push Notifications) */
const CACHE_NAME = "tmdt-board-pwa-v2";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon-180.png",
  "./icons/badge-72.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Never cache live sync API calls (Google Apps Script, Firebase, Push Worker)
  if (
    url.hostname.includes("script.google.com") ||
    url.hostname.includes("script.googleusercontent.com") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("firebasedatabase.app") ||
    url.pathname.includes("/push") ||
    url.pathname.includes("/subscribe")
  ) {
    return;
  }

  // Network-first for HTML so app updates apply immediately on iOS Home Screen
  if (req.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/")) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then(r => r || caches.match("./index.html")))
    );
    return;
  }

  // Stale-while-revalidate for static assets (icons, manifest, fonts)
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(cached => {
        const fetched = fetch(req).then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        }).catch(() => cached);
        return cached || fetched;
      })
    );
  }
});

/* Web Push Handler (works on iOS 16.4+ installed Home Screen PWA even when closed) */
self.addEventListener("push", event => {
  let payload = {
    title: "Công Việc TMDT – Team Luna",
    body: "Trạng thái công việc của bạn vừa được cập nhật.",
    taskId: "",
    tag: "tmdt-update",
    badgeCount: 1
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = Object.assign(payload, parsed);
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: "./icons/icon-192.png",
    badge: "./icons/badge-72.png",
    tag: payload.tag || ("tmdt-" + (payload.taskId || Date.now())),
    renotify: true,
    vibrate: [120, 60, 120],
    data: {
      url: payload.url || "./",
      taskId: payload.taskId || ""
    }
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, options),
      (typeof self.navigator !== "undefined" && "setAppBadge" in self.navigator && payload.badgeCount)
        ? self.navigator.setAppBadge(payload.badgeCount).catch(() => {})
        : Promise.resolve()
    ])
  );
});

/* Focus or open the PWA when tapping an iOS notification */
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const taskId = event.notification.data?.taskId || "";
  const targetUrl = new URL("./", self.location.origin + self.location.pathname).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clients => {
      for (const client of clients) {
        if (client.url.startsWith(targetUrl) && "focus" in client) {
          if (taskId) client.postMessage({ type: "FOCUS_TASK", taskId });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        const openUrl = taskId ? `${targetUrl}?task=${encodeURIComponent(taskId)}` : targetUrl;
        return self.clients.openWindow(openUrl);
      }
    })
  );
});

/* Allow page to trigger immediate update */
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
