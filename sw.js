/* ════════════════════════════════════════
   SERVICE WORKER — Quản Lý Mặt Bằng PWA
   Chiến lược: Cache-first cho assets tĩnh
   Network-first cho dữ liệu động
════════════════════════════════════════ */

const CACHE_NAME = 'mat-bang-v1';
const CACHE_URLS = [
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
  'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;700;800&family=Bebas+Neue&display=swap'
];

/* ── Cài đặt: cache tất cả assets ── */
self.addEventListener('install', event => {
  console.log('[SW] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return Promise.allSettled(
        CACHE_URLS.map(url =>
          cache.add(url).catch(e => console.warn('[SW] Không cache được:', url, e))
        )
      );
    }).then(() => self.skipWaiting())
  );
});

/* ── Kích hoạt: xóa cache cũ ── */
self.addEventListener('activate', event => {
  console.log('[SW] Activating...');
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => {
          console.log('[SW] Xóa cache cũ:', k);
          return caches.delete(k);
        })
      )
    ).then(() => self.clients.claim())
  );
});

/* ── Fetch: Cache-first với fallback network ── */
self.addEventListener('fetch', event => {
  // Bỏ qua các request không phải GET
  if (event.request.method !== 'GET') return;

  // Bỏ qua chrome-extension và các scheme lạ
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) {
        // Trả về cache, đồng thời cập nhật nền
        const fetchPromise = fetch(event.request).then(response => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        }).catch(() => {});
        return cached;
      }

      // Không có cache → fetch từ network
      return fetch(event.request).then(response => {
        if (!response || response.status !== 200 || response.type === 'opaque') {
          return response;
        }
        const clone = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        return response;
      }).catch(() => {
        // Offline fallback: trả về trang chính nếu là navigation request
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
      });
    })
  );
});

/* ── Nhận message từ app (ví dụ: force update) ── */
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
