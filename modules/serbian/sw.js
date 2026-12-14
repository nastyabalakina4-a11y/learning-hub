const CACHE = "srpski-v29";
const ASSETS = ["index.html","a1.html","a2.html","slovar.html","rechnik.html","exam.html","games.html","sync.js","vocab.json","manifest.webmanifest","icon-192.png","icon-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    const hadOld = ks.some(k => k !== CACHE);
    await Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
    if (hadOld) {
      const cl = await self.clients.matchAll({type: "window"});
      cl.forEach(c => { try { c.navigate(c.url); } catch (err) {} });
    }
  })());
});
// Страницы и данные: сначала сеть (свежая версия), при отсутствии сети — кэш.
// Аудио, иконки и прочее: сначала кэш.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (/\.mp3$/.test(url.pathname)) { e.respondWith(audioResp(e.request)); return; }
  const fresh = e.request.mode === "navigate" || /\.(html|json|js|webmanifest)$/.test(url.pathname) || url.pathname.endsWith("/");
  if (fresh) {
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(()=>{});
        return res;
      }).catch(() => caches.match(e.request).then(h => h || caches.match("index.html")))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(()=>{}); }
      return res;
    }))
  );
});

// mp3: берём из кэша (или скачиваем целиком один раз), на Range-запросы отвечаем 206.
async function audioResp(req) {
  const key = req.url;
  const c = await caches.open(CACHE);
  let res = await c.match(key);
  if (!res) {
    try {
      res = await fetch(key);
      if (res.ok) { try { await c.put(key, res.clone()); } catch (err) {} }
    } catch (err) { return new Response("", {status: 504}); }
  }
  if (!res.ok) return res;
  const range = req.headers.get("range");
  if (!range) return res;
  const buf = await res.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  let start = m && m[1] ? parseInt(m[1], 10) : 0;
  let end = m && m[2] ? parseInt(m[2], 10) : buf.byteLength - 1;
  if (end >= buf.byteLength) end = buf.byteLength - 1;
  if (start > end) return new Response("", {status: 416, headers: {"Content-Range": "bytes */" + buf.byteLength}});
  return new Response(buf.slice(start, end + 1), {status: 206, headers: {
    "Content-Type": "audio/mpeg", "Content-Length": String(end - start + 1),
    "Content-Range": "bytes " + start + "-" + end + "/" + buf.byteLength, "Accept-Ranges": "bytes"}});
}
