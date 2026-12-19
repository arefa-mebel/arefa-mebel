/* =====================================================================
 * Service Worker — Arefa Mebel PWA v2.0.0
 * Strategi:
 *  - App Shell (HTML, CSS, JS, Icons) -> Stale-While-Revalidate / Cache First
 *  - Cloud DB (script.google.com, firestore, firebase, API eksternal) -> NETWORK ONLY
 *    (Menjamin database tetap 100% FULL ONLINE & real-time!)
 *  - Mendukung notifikasi latar belakang & background sync hooks
 * ===================================================================== */

const CACHE_NAME = "arefa-mebel-shell-v2.0.0";
const APP_SHELL = [
  "./",
  "./index.html",
  "./config.js",
  "./manifest.json",
  "./css/styles.css",
  "./js/icons-art.js",
  "./js/qr-barcode.js",
  "./js/utils.js",
  "./js/db.js",
  "./js/ai-sports.js",
  "./js/app.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

function isCloudOrApiRequest(url) {
  const hosts = [
    "script.google.com",
    "script.googleusercontent.com",
    "firestore.googleapis.com",
    "firebase.googleapis.com",
    "firebaseio.com",
    "identitytoolkit.googleapis.com",
    "generativelanguage.googleapis.com",
    "api.fonnte.com",
    "api-sports.io",
    "football-data.org",
    "openstreetmap.org",
    "lh3.googleusercontent.com",
    "drive.google.com"
  ];
  return hosts.some((h) => url.hostname.includes(h)) || url.search.includes("action=");
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch { return; }

  // Semua API & database WAJIB FULL ONLINE (network-only)
  if (isCloudOrApiRequest(url)) {
    event.respondWith(fetch(req));
    return;
  }

  // Untuk file app shell same-origin: stale-while-revalidate agar instan & tetap update
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
  }
});

// Sinkronisasi latar belakang & pesan notifikasi
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
  if (data.type === "SHOW_NOTIFICATION" && self.registration?.showNotification) {
    self.registration.showNotification(data.title || "Arefa Mebel", {
      body: data.body || "Ada pembaruan transaksi.",
      icon: "./icons/icon-192.png",
      badge: "./icons/icon-192.png",
      tag: data.tag || "arefa-update",
      renotify: true
    });
  }
});

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "arefa-bg-refresh") {
    event.waitUntil(
      self.clients.matchAll({ includeUncontrolled: true }).then((clients) => {
        clients.forEach((client) => client.postMessage({ type: "BG_SYNC_TICK" }));
      })
    );
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("./index.html");
    })
  );
});
