/* =====================================================================
   العمل دون اتصال (Service Worker)
   - الصفحات: من الشبكة أولًا (فتصل التحديثات فورًا)، ومن الذاكرة عند انقطاع الاتصال.
   - الصور والأيقونات والخطوط: من الذاكرة أولًا مع تحديثها في الخلفية.
   عند تغيير ملفات الموقع ارفع رقم VERSION ليُستبدل التخزين القديم.
   ===================================================================== */
const VERSION = 'hufiz-v3';
const SHELL = [
  './',
  'index.html',
  'niyyah.html',
  'shell.css',
  'shell.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/favicon.svg',
  'icons/favicon-32.png',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const isFont = url => url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin && !isFont(url)) return;

  /* الصفحات: الشبكة أولًا */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true })
          .then(hit => hit || caches.match(url.pathname.endsWith('niyyah.html') ? 'niyyah.html' : 'index.html')))
    );
    return;
  }

  /* الباقي: من الذاكرة فورًا مع تحديث في الخلفية */
  event.respondWith(
    caches.open(VERSION).then(cache => cache.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
        return res;
      }).catch(() => hit);
      return hit || net;
    }))
  );
});
