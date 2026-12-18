/**
 * Omega Tech English Lab — Service Worker (PWA)
 *
 * Caching Policy:
 * - Precaches static app shell & public assets ONLY.
 * - NEVER caches Firebase Firestore, Authentication, Google APIs, or any dynamic student data.
 * - Supports automatic updates (skipWaiting + clients.claim) and clean offline fallback.
 */
const CACHE_NAME = 'omega-lab-static-v16';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/css/landing.css',
  '/css/student.css',
  '/css/admin.css',
  '/css/phonics.css',
  '/css/themes/grade1-3.css',
  '/css/themes/grade4-6.css',
  '/css/themes/grade7-12.css',
  '/css/themes/college.css',
  '/css/themes/pro.css',
  '/assets/omega-logo.jpg',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/assets/hero-banner.jpg',
  '/assets/cat-grade1-3.jpg',
  '/assets/cat-grade4-6.jpg',
  '/assets/cat-grade7-12.jpg',
  '/assets/cat-college.jpg',
  '/assets/cat-pro.jpg',
  '/assets/teacher-phonics.jpg'
];

// Hosts that must NEVER be cached (sensitive student data, auth, real-time Firestore)
const NEVER_CACHE_PATTERNS = [
  /firestore\.googleapis\.com/i,
  /identitytoolkit\.googleapis\.com/i,
  /securetoken\.googleapis\.com/i,
  /firebase/i
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = req.url;
  if (NEVER_CACHE_PATTERNS.some(rx => rx.test(url))) {
    // Always hit network directly for Firestore / Auth; never store sensitive student data in SW cache
    return;
  }

  // Only cache same-origin static assets
  const sameOrigin = url.startsWith(self.location.origin);
  if (!sameOrigin) return;

  // Network-first for HTML & JS/CSS so updates arrive immediately, falling back to cache/offline.html
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put('/index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('/index.html').then(r => r || caches.match('/offline.html')))
    );
    return;
  }

  // Stale-while-revalidate for static assets (images, CSS, JS)
  event.respondWith(
    caches.match(req).then(cached => {
      const networkFetch = fetch(req).then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || networkFetch;
    })
  );
});
