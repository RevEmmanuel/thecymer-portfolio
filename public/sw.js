/*
 * Offline saving for thecymer.
 * After the first visit, the site's own files are kept on the phone, so it
 * opens even when the signal is weak. Films still stream from their host.
 *
 * - Pages: try the network for a few seconds, then fall back to the saved copy.
 * - Built files in /assets (their names change with every build): saved copy first.
 * - Covers, images, icons: show the saved copy at once and refresh it in the background.
 * Only this site's own files are saved; Google Drive and other hosts are left alone.
 */
const VERSION = 'tc-v1';
const PAGES = `${VERSION}-pages`;
const FILES = `${VERSION}-files`;
const MAX_FILES = 120;
const NETWORK_WAIT_MS = 3500;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(PAGES).then((c) => c.add('/')).catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_FILES; i++) await cache.delete(keys[i]);
}

async function save(cacheName, request, response) {
  if (!response || !response.ok || response.type !== 'basic') return;
  const cache = await caches.open(cacheName);
  await cache.put(request, response);
  if (cacheName === FILES) await trim(cache);
}

async function page(request) {
  const isHome = new URL(request.url).pathname === '/';
  const network = fetch(request).then((res) => {
    if (isHome) save(PAGES, '/', res.clone());
    return res;
  });
  const saved = caches.match('/', { cacheName: PAGES });
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS));
  // Use the network if it answers in time; otherwise the saved copy, if there is one.
  const fast = await Promise.race([network.catch(() => undefined), timeout]);
  if (fast) return fast;
  return (await saved) || network;
}

async function savedFirst(request) {
  const hit = await caches.match(request, { cacheName: FILES });
  if (hit) return hit;
  const res = await fetch(request);
  save(FILES, request, res.clone());
  return res;
}

async function savedThenRefresh(request, event) {
  const hit = await caches.match(request, { cacheName: FILES });
  const refresh = fetch(request).then((res) => {
    save(FILES, request, res.clone());
    return res;
  });
  if (hit) {
    event.waitUntil(refresh.catch(() => undefined));
    return hit;
  }
  return refresh;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(page(request));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(savedFirst(request));
  } else if (/\.(webp|jpe?g|png|svg|ico|woff2?)$/i.test(url.pathname)) {
    event.respondWith(savedThenRefresh(request, event));
  }
});
