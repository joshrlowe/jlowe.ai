// A page can change after an admin edit or deployment. Use cached HTML
// only as an offline fallback for public production pages.
const cacheName = "jlowe-ai-pages-v3";
const pages = new Set(["/", "/about", "/projects", "/articles"]);

self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([caches.delete("jlowe-ai-v1"), caches.delete("jlowe-ai-v2")]).then(() =>
      self.clients.claim()
    )
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    !["jlowe.ai", "www.jlowe.ai"].includes(url.hostname) ||
    !pages.has(url.pathname) ||
    url.search
  )
    return;

  const network = fetch(request);
  event.waitUntil(
    network
      .then((response) => {
        if (
          !response.ok ||
          response.redirected ||
          /private|no-store/i.test(response.headers.get("cache-control") || "")
        )
          return;
        const copy = response.clone();
        return caches.open(cacheName).then((cache) => cache.put(request, copy));
      })
      .catch(() => {})
  );
  event.respondWith(
    network.catch(async (error) => {
      const cached = await caches.match(request, { cacheName });
      if (cached) return cached;
      throw error;
    })
  );
});
