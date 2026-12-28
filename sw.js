
const CACHE = "nbtel-v19.1", FONTS = "nbtel-fonts-1";
const FONT_CSS = "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap";
const FB = "https://www.gstatic.com/firebasejs/10.14.1/";
const FB_FILES = ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map(f => FB + f);
const SHELL = ["./", "index.html", "style.css", "app.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/logo.png", "icons/favicon-32.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).then(() =>
    // مكتبة Firebase: نحاول حفظها مسبقًا، ولا نوقف التثبيت إذا فشلت (تُحفظ عند أول استخدام)
    Promise.all(FB_FILES.map(u => fetch(u, { mode: "cors" }).then(r => r.ok && c.put(u, r)).catch(() => {}))))).then(() => caches.open(FONTS)).then(c => c.match(FONT_CSS).then(r => r || c.add(new Request(FONT_CSS, { mode: "cors" }))).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method === "GET" && req.url.startsWith(FB)) {
    // ملفات المكتبة ثابتة لكل إصدار: من الذاكرة أولًا
    e.respondWith(caches.match(req.url).then(r => r || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req.url, copy)); }
      return res;
    })));
    return;
  }
  if (req.method === "GET" && (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com")) {
    // الخط العربي: يُحفظ بعد أول فتح مع الإنترنت، ثم يعمل بدونه
    e.respondWith(caches.open(FONTS).then(c => c.match(req.url).then(r => r || fetch(req).then(res => { if (res.ok || res.type === "opaque") c.put(req.url, res.clone()); return res; }))));
    return;
  }
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.endsWith(".php")) return;
  const fromCache = () => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === "navigate" ? caches.match("index.html") : null));
  const net = fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done && r) { done = true; resolve(r); } };
    const timer = setTimeout(() => fromCache().then(finish), 3000);
    net.then(r => { clearTimeout(timer); finish(r); })
      .catch(() => { clearTimeout(timer); fromCache().then(r => r ? finish(r) : finish(Response.error())); });
  }));
});
