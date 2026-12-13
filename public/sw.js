// Service Worker: macht die App offlinefähig.
// Eigene Dateien: erst Cache, im Hintergrund aktualisieren. Fremde Adressen (KI-Anbieter) werden nie angefasst.
const CACHE = "vokabel-v2";

// Speichert die Startseite und alles, was sie einbindet (JS, CSS, Manifest, Symbole).
// Die Dateinamen ändern sich mit jedem Build, deshalb werden sie aus dem HTML gelesen.
async function precache() {
  const cache = await caches.open(CACHE);
  const page = await fetch("./", { cache: "no-cache" });
  if (!page.ok) throw new Error(`Startseite: ${page.status}`);
  const html = await page.clone().text();
  const files = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  await cache.addAll(files);
  await cache.put("./", page);
}

self.addEventListener("install", (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
      const fresh = fetch(request)
        .then((res) => {
          if (res.ok) cache.put(request, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached ?? fresh;
    }),
  );
});
