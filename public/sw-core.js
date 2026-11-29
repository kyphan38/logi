// Generated from _shared/modules/pwa/public/sw-core.js. Edit there, then run: ws kit sync
// Shared service worker core (_shared/modules/pwa). Each app's public/sw.js sets
// self.SW, then loads this file with importScripts('/sw-core.js').
//
// self.SW = {
//   version:        cache name; change it to drop every old cache
//   pages:          pages to cache at install, so each opens offline
//   assets:         other files to cache at install (icons, manifest)
//   staticPrefixes: paths served cache-first (file names hold a content hash)
//   skipPrefixes:   paths never touched (API, Firebase sign-in)
//   stripSlash:     cache key without the trailing slash (true for apps without trailingSlash)
//   fallback:       page served offline when a page was never cached, or null
// }
//
// HTML is stale-while-revalidate: the cached page opens at once and the new build
// shows on the next open. API data is never served from a cache.

const CFG = Object.assign(
  { pages: [], assets: [], staticPrefixes: ['/_next/static/'], skipPrefixes: ['/api/', '/__/'], stripSlash: false, fallback: null },
  self.SW,
);

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(precache());
});

async function precache() {
  const cache = await caches.open(CFG.version);
  await Promise.all(
    CFG.pages.map((path) =>
      fetch(path, { cache: 'no-cache' })
        .then((res) => res.ok && !res.redirected && store(cache, keyOf(path), res))
        .catch(() => {
          // Offline during install: pages fill in as they are opened.
        }),
    ),
  );
  await Promise.all(CFG.assets.map((url) => warm(cache, url)));
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CFG.version).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function keyOf(pathname) {
  return CFG.stripSlash ? pathname.replace(/\/$/, '') || '/' : pathname;
}

function isStatic(url) {
  return CFG.staticPrefixes.some((p) => url.pathname.startsWith(p));
}

function isSkipped(url) {
  return url.origin !== self.location.origin || CFG.skipPrefixes.some((p) => url.pathname.startsWith(p));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (isSkipped(url)) return;

  if (isStatic(url)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CFG.version).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  if (req.mode === 'navigate') {
    const key = keyOf(url.pathname);
    event.respondWith(
      caches.open(CFG.version).then(async (cache) => {
        const hit = await cache.match(key);
        const fresh = fetch(req)
          .then((res) => {
            // Only real pages: a redirect (for example to /login) must not replace a good copy.
            if (res.ok && !res.redirected) event.waitUntil(store(cache, key, res.clone()));
            return res;
          })
          .catch(() => null);
        if (hit) {
          event.waitUntil(fresh);
          return hit;
        }
        return (await fresh) || (CFG.fallback && (await cache.match(CFG.fallback))) || Response.error();
      }),
    );
  }
});

function warm(cache, url) {
  return cache.match(url).then((hit) => hit || fetch(url).then((r) => r.ok && cache.put(url, r)).catch(() => {}));
}

// Save the page, then fetch the JS/CSS it needs, so the next open does not wait for
// the network or hit a file an old build removed.
async function store(cache, key, res) {
  const html = await res.clone().text();
  await cache.put(key, res);
  const urls = new Set();
  for (const m of html.matchAll(/["'(](\/_next\/static\/[^"'()\s]+)/g)) urls.add(m[1]);
  await Promise.all([...urls].map((u) => warm(cache, u)));
}
