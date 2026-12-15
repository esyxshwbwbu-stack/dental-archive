// Service Worker: يخزّن الواجهة والبيانات محلياً لتعمل بسرعة وعند ضعف الإنترنت.
// عند تعديل الواجهة (ملفات CSS/JS) غيّر رقم CACHE أدناه (مثلاً dental-archive-v2).
const CACHE = 'dental-archive-v2';
const SHELL = ['./', './index.html', './style.css', './app.js', './cover.jpg', './data/archive.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Stale-while-revalidate: نعرض النسخة المخزنة فوراً ونحدّثها من الشبكة في الخلفية.
// روابط Google Drive لا تمر من هنا (تُفتح مباشرة).
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req);
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      return cached || (await network) || new Response('offline', { status: 503 });
    })
  );
});
