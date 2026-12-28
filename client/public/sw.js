const STATIC_CACHE = 'eventora-static-v2';
const DATA_CACHE = 'eventora-data-v1';
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(STATIC_CACHE).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => key !== STATIC_CACHE && key !== DATA_CACHE)
                    .map((key) => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;
    if (url.pathname.startsWith('/socket.io')) return;

    // Network-first with cache fallback for events & tickets API (offline QR tickets!)
    if (url.pathname.startsWith('/api/events') || url.pathname === '/api/bookings/my') {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    if (res && res.status === 200) {
                        const clone = res.clone();
                        caches.open(DATA_CACHE).then((cache) => cache.put(req, clone)).catch(() => {});
                    }
                    return res;
                })
                .catch(() => caches.match(req))
        );
        return;
    }

    if (url.pathname.startsWith('/api/')) return;

    // Navigation requests: network first, fallback to cached app shell
    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    const clone = res.clone();
                    caches.open(STATIC_CACHE).then((cache) => cache.put('/index.html', clone)).catch(() => {});
                    return res;
                })
                .catch(() => caches.match('/index.html'))
        );
        return;
    }

    // Static assets: cache first, then network
    event.respondWith(
        caches.match(req).then((cached) => {
            if (cached) return cached;
            return fetch(req).then((res) => {
                if (res && res.status === 200) {
                    const clone = res.clone();
                    caches.open(STATIC_CACHE).then((cache) => cache.put(req, clone)).catch(() => {});
                }
                return res;
            });
        })
    );
});
