const CACHE_NAME = 'metoduko-next-pwa-v3';

const PRECACHE_URLS = [
  './',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './sounds/cat-meow.m4a',
];

async function warmNextAssets(cache) {
  try {
    const res = await fetch('./', { cache: 'no-cache' });
    if (!res.ok) return;
    await cache.put('./', res.clone());
    const html = await res.text();
    const assetMatches = [...html.matchAll(/(?:src|href)="([^"]*\/_next\/static\/[^"]+)"/g)].map((m) => m[1]);
    const uniqueAssets = [...new Set(assetMatches)];
    await Promise.allSettled(
      uniqueAssets.map(async (assetUrl) => {
        const assetRes = await fetch(assetUrl);
        if (assetRes.ok) await cache.put(assetUrl, assetRes);
      })
    );
  } catch {
    // Ignore warm errors when installing offline
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(PRECACHE_URLS);
        await warmNextAssets(cache);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) return caches.delete(key);
            return Promise.resolve();
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first with cached './' fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) {
            cache.put('./', fresh.clone());
          }
          return fresh;
        } catch {
          const cached = (await cache.match(request)) || (await cache.match('./'));
          return cached || new Response('Offline', { status: 503, statusText: 'Offline' });
        }
      })
    );
    return;
  }

  // Same-origin static assets (*/_next/static/*, icons, sounds, manifest): stale-while-revalidate
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(networkPromise);
        return cached;
      }

      const fresh = await networkPromise;
      return fresh || new Response('Offline', { status: 503, statusText: 'Offline' });
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
