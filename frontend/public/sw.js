/* FreeVault service worker.
 * - App shell and hashed static assets are cached for offline use.
 * - Public metadata API responses are network-first and cached for at most 24
 *   hours as an offline fallback; live data is always preferred.
 * - Never caches admin, installer download, or suggestion endpoints, and never
 *   caches installer binaries.
 */
const VERSION = "freevault-v6";
const SHELL_CACHE = `${VERSION}-shell`;
const ASSET_CACHE = `${VERSION}-assets`;
const API_CACHE = `${VERSION}-api`;
const OFFLINE_URL = "/index.html";
const API_FALLBACK_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const SHELL_PRECACHE = [
  "/",
  OFFLINE_URL,
  "/favicon.svg",
  "/manifest.webmanifest",
  "/site-background.jpg",
  "/site-background-mobile.jpg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/data/catalogue-summary.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      Promise.allSettled(
        SHELL_PRECACHE.map((url) => cache.add(new Request(url, { cache: "reload" }))),
      ),
    ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(`${VERSION}-`))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function isNetworkOnlyApi(pathname) {
  return (
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/api/installers") ||
    pathname.startsWith("/api/suggestions")
  );
}

async function networkFirstApi(request) {
  const cache = await caches.open(API_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      const body = await response.clone().arrayBuffer();
      const headers = new Headers(response.headers);
      headers.set("X-FreeVault-Cached-At", new Date().toISOString());
      await cache.put(
        request,
        new Response(body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        }),
      );
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) {
      const cachedAt = Date.parse(cached.headers.get("X-FreeVault-Cached-At") || "");
      if (Number.isFinite(cachedAt) && Date.now() - cachedAt <= API_FALLBACK_MAX_AGE_MS) {
        return cached;
      }
      await cache.delete(request);
    }
    throw error;
  }
}

async function networkFirstNavigation(request) {
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await caches.open(SHELL_CACHE);
      cache.put(OFFLINE_URL, response.clone()).catch(() => {});
    }
    return response;
  } catch (error) {
    const cached = await caches.match(OFFLINE_URL);
    if (cached) return cached;
    const root = await caches.match("/");
    if (root) return root;
    throw error;
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok && response.type === "basic") {
    const cache = await caches.open(ASSET_CACHE);
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(API_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response && response.ok && response.type === "basic") {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => null);
  if (cached) {
    network.catch(() => {});
    return cached;
  }
  const response = await network;
  if (response) return response;
  throw new Error("Catalogue snapshot unavailable.");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/api/")) {
    if (isNetworkOnlyApi(url.pathname)) return;
    event.respondWith(networkFirstApi(request));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  if (url.pathname.startsWith("/data/")) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/favicon.svg" ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/site-background.jpg" ||
    url.pathname === "/site-background-mobile.jpg"
  ) {
    event.respondWith(cacheFirst(request));
  }
});
