// Generated from _shared/modules/pwa/public/sw-core.js. Edit there, then run: ws kit sync
// Shared service worker core (_shared/modules/pwa). Each app's public/sw.js sets
// self.SW, then loads this file with importScripts('/sw-core.js').
//
// self.SW = {
//   version:        cache name; change it to drop every old cache
//   pages:          pages to cache at install, so each opens offline
//   assets:         other files to cache at install (icons, manifest); network first, the copy offline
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

// Asset links found in a page: a static prefix inside quotes or url( ). `\` stops the
// match so an escaped quote in an inline RSC payload (\"/_next/static/...\") is not
// taken into the URL; `<` and `>` stop it at the end of a tag.
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const assetPrefixes = CFG.staticPrefixes.filter((p) => p.includes('/_next/static/')).map(escapeRe);
const ASSET_RE = new RegExp(`["'(]((?:${assetPrefixes.join('|') || '(?!)'})[^"'()\\s\\\\<>]+)`, 'g');

function assetUrls(html) {
  const urls = new Set();
  for (const m of html.matchAll(ASSET_RE)) urls.add(m[1]);
  return [...urls];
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

  // Precached icons and manifest: network first so an update shows, the copy when offline.
  if (CFG.assets.includes(url.pathname)) {
    event.respondWith(
      fetch(req).catch(() =>
        caches
          .open(CFG.version)
          .then((cache) => cache.match(url.pathname))
          .then((hit) => hit || Response.error()),
      ),
    );
    return;
  }

  if (req.mode === 'navigate') {
    const key = keyOf(url.pathname);
    event.respondWith(
      caches.open(CFG.version).then(async (cache) => {
        const hit = await cache.match(key);
        const network = fetch(req).catch(() => null);
        if (hit) {
          // The page already has the cached copy, so the network body goes to the cache.
          event.waitUntil(network.then((res) => refresh(cache, key, res)));
          return hit;
        }
        const res = await network;
        if (res) {
          event.waitUntil(refresh(cache, key, res.clone()));
          return res;
        }
        return (CFG.fallback && (await cache.match(keyOf(CFG.fallback)))) || Response.error();
      }),
    );
  }
});

function warm(cache, url) {
  return cache.match(url).then((hit) => hit || fetch(url).then((r) => r.ok && cache.put(url, r)).catch(() => {}));
}

// Update the cached copy of a page from a background fetch. A redirect to another page
// (for example to /login) means the copy is no longer what the user should see, so it
// is dropped; a redirect that only adds or removes the trailing slash keeps it.
async function refresh(cache, key, res) {
  try {
    if (!res) return;
    if (res.redirected) {
      if (keyOf(new URL(res.url).pathname) !== key) await cache.delete(key);
      await res.body?.cancel();
      return;
    }
    if (res.ok) await store(cache, key, res);
    else await res.body?.cancel();
  } catch {
    // Storage full or the body failed: the old copy stays, the next open tries again.
  }
}

// Save the page, then fetch the JS/CSS it needs, so the next open does not wait for
// the network or hit a file an old build removed.
async function store(cache, key, res) {
  const html = await res.clone().text();
  await cache.put(key, res);
  await Promise.all(assetUrls(html).map((u) => warm(cache, u)));
}
