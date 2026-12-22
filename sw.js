/* The Tip-Off: offline helper (service worker).
   Always asks the internet first, so visitors never get an old version of the site or old scores
   while they're online. Saved copies are used only when the connection fails or is very slow.
   Team logos are the exception: they rarely change, so a saved copy is used right away.

   To switch this off for everyone: replace this whole file with
     self.addEventListener("install", () => self.skipWaiting());
     self.addEventListener("activate", (e) => e.waitUntil((async () => {
       for (const k of await caches.keys()) await caches.delete(k);
       await self.registration.unregister();
     })()));
*/
const V = "v1";
const PAGES = `tt-pages-${V}`, FILES = `tt-files-${V}`, DATA = `tt-data-${V}`, LOGOS = `tt-logos-${V}`;
const LIMIT = { [PAGES]: 20, [FILES]: 60, [DATA]: 60, [LOGOS]: 300 };

const pageKey = (url) => url.origin + (url.pathname.replace(/\/index\.html$/, "/"));
async function save(name, key, res) {
  const c = await caches.open(name);
  await c.put(key, res);
  const keys = await c.keys(); // oldest first
  for (const k of keys.slice(0, Math.max(0, keys.length - LIMIT[name]))) await c.delete(k);
}
const timeout = (ms) => new Promise((_, no) => setTimeout(() => no(new Error("slow")), ms));

self.addEventListener("install", (e) => {
  // Save the home page plus the scripts and styles it names, so there is no file list to keep up to date.
  e.waitUntil((async () => {
    const res = await fetch("/", { cache: "no-cache" });
    if (!res.ok) throw new Error("home page not available");
    const html = await res.clone().text();
    await save(PAGES, pageKey(new URL("/", location)), res);
    const files = [...html.matchAll(/(?:src|href)="((?:js\/|styles\.css|app-ui\.css|assets\/brand\/)[^"]+)"/g)].map((m) => m[1]);
    await Promise.all([...new Set(files)].map(async (f) => {
      try { const r = await fetch(f); if (r.ok) await save(FILES, new URL(f, location).href, r); } catch {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("tt-") && !(k in LIMIT)) await caches.delete(k);
    await self.clients.claim();
  })());
});

/** Internet first; the saved copy if that fails or takes longer than `ms`. */
async function freshFirst(e, name, key, ms, keep = (r) => r) {
  const net = fetch(e.request).then((r) => {
    if (r.ok && r.status === 200 && !r.redirected) { const copy = r.clone(); e.waitUntil(Promise.resolve(keep(copy)).then((k) => save(name, key, k)).catch(() => {})); }
    return r;
  });
  net.catch(() => {});
  try { return await Promise.race([net, timeout(ms)]); }
  catch {
    const c = await caches.open(name);
    return (await c.match(key, { ignoreVary: true })) || (name === FILES && await c.match(key, { ignoreVary: true, ignoreSearch: true })) || net;
  }
}
/** Note when scores were saved, so the page can say so. */
async function stamp(r) {
  return new Response(await r.blob(), { status: 200, headers: { "content-type": r.headers.get("content-type") || "application/json", "x-saved-at": String(Date.now()) } });
}
async function savedFirst(e, key) {
  const c = await caches.open(LOGOS);
  const hit = await c.match(key, { ignoreVary: true });
  if (hit) return hit;
  try {
    const r = await fetch(key, { mode: "cors", credentials: "omit" });
    if (r.ok) { const copy = r.clone(); e.waitUntil(save(LOGOS, key, copy).catch(() => {})); }
    return r;
  } catch { return fetch(e.request); }
}

self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || r.headers.has("range")) return;
  const url = new URL(r.url);
  if (r.mode === "navigate") {
    if (url.origin !== location.origin) return;
    e.respondWith(freshFirst(e, PAGES, pageKey(url), 6000).catch(async () => {
      const home = await (await caches.open(PAGES)).match(pageKey(new URL("/", location)), { ignoreVary: true });
      // A page that was never opened before: go home instead of showing the browser's error page.
      return home ? Response.redirect("/", 302) : Response.error();
    }));
  } else if (url.origin === location.origin) {
    if (/\.(css|js|png|jpe?g|webp|svg|ico|webmanifest)$/.test(url.pathname)) e.respondWith(freshFirst(e, FILES, url.href, 6000));
  } else if (url.hostname === "site.api.espn.com" && url.pathname.endsWith("/scoreboard")) {
    e.respondWith(freshFirst(e, DATA, url.href, 10000, stamp));
  } else if (url.hostname === "a.espncdn.com" && r.destination === "image" || /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(savedFirst(e, url.href));
  }
});
