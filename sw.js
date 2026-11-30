/* =====================================================================
   العمل دون اتصال (Service Worker)
   - الصفحات: من الشبكة أولًا (فتصل التحديثات فورًا)، ومن الذاكرة عند انقطاع الاتصال.
   - الصور والأيقونات والخطوط (محلية في fonts/): من الذاكرة أولًا مع تحديثها في الخلفية.
   - كل ما يحتاجه التطبيق يُخزَّن عند التثبيت، فيعمل كاملًا دون إنترنت.
   عند تغيير ملفات الموقع ارفع رقم VERSION ليُستبدل التخزين القديم.
   ===================================================================== */
const VERSION = 'hufiz-v9';
const SHELL = [
  './',
  'index.html',
  'niyyah.html',
  'shell.css',
  'theme.css',
  'shell.js',
  'gsync.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/favicon.svg',
  'icons/favicon-32.png',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'fonts.css'
];
/* صور المصادر: تُخزَّن كذلك كي تُفتح دون إنترنت */
const IMAGES = [
  '1.png',
  ...['1', '2', '3', '4', '5', '6', '7', '8'].map(f => 'step/' + f + '.png'),
  ...['1', '2-1', '2-2', '3', '4-1', '4-2', '5', '6', '7', '8-1', '8-2'].map(f => 'ifq/' + f + '.png')
];

/* ملفات الخطوط تُقرأ من fonts.css نفسه، فلا حاجة لتحديث قائمة هنا عند إضافة خط */
const fontFiles = cache => cache.match('fonts.css')
  .then(res => res ? res.text() : '')
  .then(css => [...new Set([...css.matchAll(/url\((fonts\/[^)]+)\)/g)].map(m => m[1]))]);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(async cache => {
    await cache.addAll(SHELL);
    await cache.addAll(await fontFiles(cache));
    /* الصور كبيرة نسبيًّا؛ فشل إحداها لا يوقف التثبيت */
    await Promise.all(IMAGES.map(u => cache.add(u).catch(() => {})));
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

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
