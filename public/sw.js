const STATIC_CACHE = 'prepsmart-static-v1.5.1';
const LEARNING_CACHE = 'prepsmart-learning-v1.5.1';
const OFFLINE_URL = '/offline.html';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/offline.html',
  '/css/style.css',
  '/js/app.js',
  '/js/i18n.js',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon-180.png'
];

// Strictly non-sensitive GET question-bank/directory paths allowed for offline read fallback
const SAFE_OFFLINE_API_PATHS = [
  '/api/aptitude/questions',
  '/api/coding/questions',
  '/api/technical/questions',
  '/api/companies'
];

function isSafeLearningApiGet(url) {
  if (url.pathname.includes('/bookmarks') || url.pathname.includes('/roadmap') || url.pathname.includes('/mock')) {
    return false;
  }
  return SAFE_OFFLINE_API_PATHS.some((p) => url.pathname === p);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE_URLS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== LEARNING_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'CLEAR_OFFLINE_CACHE') {
    event.waitUntil(caches.delete(LEARNING_CACHE));
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never cache private student endpoints, auth/OTP, live AI chat, resume uploads, or code execution
  if (url.pathname.startsWith('/api/')) {
    if (isSafeLearningApiGet(url)) {
      event.respondWith(
        fetch(req)
          .then((networkRes) => {
            if (networkRes && networkRes.ok) {
              const copy = networkRes.clone();
              caches.open(LEARNING_CACHE).then((cache) => cache.put(req, copy));
            }
            return networkRes;
          })
          .catch(() =>
            caches.match(req).then((cached) => {
              if (cached) return cached;
              return new Response(
                JSON.stringify({
                  success: false,
                  offline: true,
                  error: 'You are currently offline and this learning module is not yet cached.'
                }),
                { status: 503, headers: { 'Content-Type': 'application/json' } }
              );
            })
          )
      );
    }
    return;
  }

  // Navigation requests: Network-first, fall back to cached shell, then /offline.html
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put('/', copy));
          }
          return networkRes;
        })
        .catch(async () => {
          const cachedShell = await caches.match('/');
          return cachedShell || caches.match(OFFLINE_URL);
        })
    );
    return;
  }

  // Static assets: Stale-while-revalidate for fast app-like loads & automatic updates
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(req, copy));
          }
          return networkRes;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
