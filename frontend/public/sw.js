// NovelVerse AI — Minimal PWA Service Worker
// Giữ chế độ network-first cho giao diện và bỏ qua hoàn toàn /api/* để bảo vệ phiên HttpOnly Cookie + CSRF.
const CACHE_NAME = 'novelverse-pwa-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Không bao giờ chặn hoặc lưu cache các yêu cầu API động
  if (url.pathname.startsWith('/api/')) return;
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});

