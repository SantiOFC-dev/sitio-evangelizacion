/* Pulso de Fe — Service Worker PWA (Offline + Real-Time Sync) */
const CACHE_NAME = 'pulsodefe-cache-v17';
const API_CACHE_NAME = 'pulsodefe-api-v17';
const OFFLINE_URL = '/offline.html';

const CORE_ASSETS = [
  '/',
  OFFLINE_URL,
  '/biblia',
  '/promesas',
  '/devocionales',
  '/evangelio',
  '/congregarse',
  '/oracion',
  '/oracion-ansiedad',
  '/oracion-familia',
  '/oracion-manana',
  '/alabanza',
  '/plan-de-fe',
  '/testimonios',
  '/img/icon-pulsodefe.jpg',
  '/img/icon-192.png',
  '/img/icon-512.png',
  '/img/apple-touch-icon.png',
  '/img/favicon-32x32.png',
  '/pwa-client.js',
  '/daily-content.js',
  '/card-generator.js',
  '/manifest.webmanifest'
];

const CACHEABLE_API_PREFIXES = [
  '/api/daily-agent',
  '/api/daily-evangelio',
  '/api/promesa',
  '/api/oraciones/publicas',
  '/api/testimonios',
  '/api/biblia',
  '/api/config'
];

// Recursos de terceros que las páginas necesitan para verse bien sin internet
const CDN_ASSETS = [
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      const cdn = Promise.all(CDN_ASSETS.map((u) => cache.add(new Request(u, { mode: 'no-cors' })).catch(() => {})));
      const core = Promise.all(CORE_ASSETS.map((u) => cache.add(u).catch(() => {})));
      return Promise.all([core, cdn]);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME && key !== API_CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Nunca interceptar APIs externas (ej. api.pulsodefe.org) ni rutas administrativas
  if (url.origin !== self.location.origin) {
    if (url.hostname === 'api.pulsodefe.org') return;
  }
  if (
    url.pathname.startsWith('/radar') ||
    url.pathname.startsWith('/panel') ||
    url.pathname === '/pulso-radar.js'
  ) {
    return;
  }

  // 1. Manejo de API: Red en tiempo real primero; si no hay conexión, usa la última respuesta cacheada en API pública
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/evangelista/api')) {
    const isPublicCacheable = CACHEABLE_API_PREFIXES.some((p) => url.pathname.startsWith(p) || url.pathname.startsWith('/evangelista' + p));
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (isPublicCacheable && networkRes && networkRes.status === 200) {
            const copy = networkRes.clone();
            caches.open(API_CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return networkRes;
        })
        .catch(async () => {
          if (isPublicCacheable) {
            const cachedApi = await caches.match(req);
            if (cachedApi) return cachedApi;
          }
          return new Response(
            JSON.stringify({ ok: false, offline: true, error: 'Sin conexión a internet en este momento.' }),
            { headers: { 'Content-Type': 'application/json' }, status: 503 }
          );
        })
    );
    return;
  }

  // 2. Navegación HTML (Páginas Web)
  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedResponse = await caches.match(req);
          if (cachedResponse) return cachedResponse;
          const offlinePage = await caches.match(OFFLINE_URL);
          return offlinePage || new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain' } });
        })
    );
    return;
  }

  // 3. Recursos estáticos (imágenes, fuentes, scripts, estilos)
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((networkResponse) => {
          if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return networkResponse;
        })
        .catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
