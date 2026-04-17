/* ─────────────────────────────────────────
   Keluarga Hj Abdullah — Service Worker v2
   • Cache-first untuk semua assets local
   • Network-first untuk Google Fonts
   • Graceful offline fallback
───────────────────────────────────────── */
const CACHE_NAME   = 'keluarga-v2';   // bump version bila update app
const FONTS_CACHE  = 'keluarga-fonts-v1';

/* ── Assets yang wajib cached untuk offline ── */
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './lib/html2canvas_min.js',
  './lib/jspdf_min.js',
  './lib/jspdf_plugin_autotable_min.js',
  './lib/xlsx_min.js'
];

/* ── Install: precache semua core assets ── */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(err => console.error('[SW] Install failed:', err))
  );
});

/* ── Activate: buang cache lama ── */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME && k !== FONTS_CACHE)
          .map(k => {
            console.log('[SW] Deleting old cache:', k);
            return caches.delete(k);
          })
      )
    ).then(() => self.clients.claim())
  );
});

/* ── Fetch: strategi berbeza ikut jenis request ── */
self.addEventListener('fetch', event => {
  const url = event.request.url;

  /* Google Fonts — network-first, cache fallback */
  if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com')) {
    event.respondWith(
      caches.open(FONTS_CACHE).then(cache =>
        fetch(event.request)
          .then(response => {
            cache.put(event.request, response.clone());
            return response;
          })
          .catch(() => cache.match(event.request))
      )
    );
    return;
  }

  /* Semua lain — cache-first (offline friendly) */
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      return fetch(event.request)
        .then(response => {
          /* Cache GET responses yang berjaya */
          if (
            event.request.method === 'GET' &&
            response.status === 200 &&
            !url.startsWith('chrome-extension')
          ) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => {
          /* Offline fallback → balik ke index.html */
          if (event.request.destination === 'document') {
            return caches.match('./index.html');
          }
        });
    })
  );
});
