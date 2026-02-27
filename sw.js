/* ═══════════════════════════════════════════════
   ◈ CALC — Service Worker
   Strategie: Cache-First für Assets, Network-First
   für alles andere. Offline vollständig nutzbar.
═══════════════════════════════════════════════ */

const CACHE_NAME  = 'calc-v4';
const CACHE_PAGES = 'calc-pages-v4';

/* Alle Assets beim Install cachen */
const PRECACHE = [
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icons/icon.svg',
  'https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Outfit:wght@300;500;700&display=swap'
];

/* ── Install: precache core assets ── */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
      .catch(err => console.warn('[SW] Precache failed:', err))
  );
});

/* ── Activate: alte Caches löschen ── */
self.addEventListener('activate', event => {
  const allowedCaches = [CACHE_NAME, CACHE_PAGES];
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => !allowedCaches.includes(key))
            .map(key => {
              console.log('[SW] Deleting old cache:', key);
              return caches.delete(key);
            })
        )
      )
      .then(() => self.clients.claim())
  );
});

/* ── Fetch: smarte Cache-Strategie ── */
self.addEventListener('fetch', event => {
  const { request } = event;

  /* Nur GET-Requests cachen */
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  /* Google Fonts & CDN: Cache-First (lang gültig) */
  if (url.origin.includes('fonts.g') || url.origin.includes('gstatic')) {
    event.respondWith(cacheFirst(request, CACHE_NAME));
    return;
  }

  /* App-Core (HTML, CSS, JS): Stale-While-Revalidate
     → sofort aus Cache, im Hintergrund aktualisieren */
  if (
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.css')  ||
    url.pathname.endsWith('.js')   ||
    url.pathname.endsWith('.json') ||
    url.pathname.endsWith('.svg')  ||
    url.pathname.endsWith('.png')
  ) {
    event.respondWith(staleWhileRevalidate(request, CACHE_NAME));
    return;
  }

  /* Alles andere: Network-First mit Cache-Fallback */
  event.respondWith(networkFirst(request, CACHE_PAGES));
});

/* ────────────────────────────────────
   Hilfsfunktionen
──────────────────────────────────── */

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response('Offline', { status: 503 });
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache  = await caches.open(cacheName);
  const cached = await cache.match(request);

  /* Im Hintergrund aktualisieren */
  const fetchPromise = fetch(request).then(response => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => cached);

  /* Sofort aus Cache antworten, oder auf Netzwerk warten */
  return cached || fetchPromise;
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    return cached || new Response('Offline – Kein Cache verfügbar', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}

/* ── Push-Notifications (vorbereitet) ── */
self.addEventListener('push', event => {
  if (!event.data) return;
  const data = event.data.json();
  self.registration.showNotification(data.title || '◈ CALC', {
    body: data.body || '',
    icon: './icons/icon-192.png',
    badge: './icons/icon-72.png'
  });
});
