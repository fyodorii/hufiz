/* =====================================================================
   العمل دون اتصال (Service Worker)
   - الصفحات: من الشبكة أولًا (فتصل التحديثات)، لكن إن تأخرت الشبكة أكثر من ثوانٍ
     أو انقطعت تُعرض فورًا من الذاكرة — فلا يعلق التطبيق على اتصال ضعيف.
   - الملفات والصور والخطوط (محلية في fonts/): من الذاكرة أولًا مع تحديثها في الخلفية.
   - كل ما يحتاجه التطبيق يُخزَّن عند التثبيت، فيعمل كاملًا دون إنترنت.
   عند تغيير ملفات الموقع ارفع رقم VERSION ليُستبدل التخزين القديم.
   ===================================================================== */
const VERSION = 'hufiz-v42';
/* الخطوط وصور المصادر ثقيلة (٨ ميجابايت) ولا تكاد تتغيّر: لها ذاكرةٌ وحدها تبقى مع كل إصدار،
   فلا يُنزَّل مع التعديل إلا ملفات التطبيق. وإن بدّلتَ ملفًا منها بالاسم نفسه فارفع رقم ASSETS */
const ASSETS = 'hufiz-assets-1';
const isAsset = url => /\/(fonts|step|ifq)\/|\/1\.png$/.test(url.pathname);
const SHELL = [
  './',
  'index.html',
  'niyyah.html',
  'shell.css',
  'theme.css',
  'mushaf.css',
  'mushaf.js',
  'itqan.css',
  'itqan.js',
  'data/mushaf.json',
  'shell.js',
  'gsync.js',
  'fonts.css',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/favicon.svg',
  'icons/favicon-32.png',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png'
];
/* صور المصادر: تُخزَّن كذلك كي تُفتح دون إنترنت */
const IMAGES = [
  '1.png',
  ...['1', '2', '3', '4', '5', '6', '7', '8'].map(f => 'step/' + f + '.png'),
  ...['1', '2-1', '2-2', '3', '4-1', '4-2', '5', '6', '7', '8-1', '8-2'].map(f => 'ifq/' + f + '.png')
];
const NAV_TIMEOUT = 3500;
/* Vary وعلامات الاستفهام لا تمنع المطابقة (سبب شائع لفشل العمل دون اتصال على Safari) */
const MATCH = { ignoreVary: true };

/* Safari يرفض عرض صفحة مخزّنة جاءت بعد تحويل (redirect)؛ ننسخها بلا علامة التحويل */
async function clean(res) {
  if (!res || !res.redirected) return res;
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

/* تخزين عنصر واحد: إعادة المحاولة مرة عند الفشل، ولا يوقف فشلُه بقية التخزين */
async function put(cache, url) {
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(new Request(url, { cache: 'reload' }));
      if (res.ok) { await cache.put(url, await clean(res)); return true; }
    } catch (e) { /* نعيد المحاولة */ }
  }
  return false;
}

/* خطٌّ أو صورة: ما كان على الجهاز (هنا، أو في ذاكرة الإصدار السابق) لا يُنزَّل من جديد */
async function stock(cache, url) {
  if (await cache.match(url, MATCH)) return;
  const old = await caches.match(url, MATCH);
  if (old) await cache.put(url, old); else await put(cache, url);
}

/* ملفات الخطوط تُقرأ من fonts.css نفسه، فلا حاجة لتحديث قائمة هنا عند إضافة خط */
const fontFiles = cache => cache.match('fonts.css', MATCH)
  .then(res => res ? res.text() : '')
  .then(css => [...new Set([...css.matchAll(/url\((fonts\/[^)]+)\)/g)].map(m => m[1]))]);

async function precache() {
  const cache = await caches.open(VERSION);
  /* الأساس: الصفحتان وملفاتهما — بدونها لا يكتمل التثبيت */
  const ok = await Promise.all(SHELL.map(u => put(cache, u)));
  if (ok.includes(false)) throw new Error('shell'); /* تبقى النسخة السابقة كاملة، ويُعاد التثبيت لاحقًا */
  /* الخطوط ثم الصور، على دفعات صغيرة كي لا تختنق الشبكة على الجوال */
  const assets = await caches.open(ASSETS), rest = [...await fontFiles(cache), ...IMAGES];
  for (let i = 0; i < rest.length; i += 8) await Promise.all(rest.slice(i, i + 8).map(u => stock(assets, u)));
}

self.addEventListener('install', event => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      /* ما بدأ بـ hufiz- وحده: الذاكرة مشتركةٌ بين تطبيقات العنوان نفسه، وفيها ملفات تطبيق الأذكار */
      .then(keys => Promise.all(keys.filter(k => k.startsWith('hufiz-') && ![VERSION, ASSETS, QCF_CACHE].includes(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* أي صفحة من صفحات التطبيق في الذاكرة */
async function cachedPage(url) {
  const cache = await caches.open(VERSION);
  const niy = url.pathname.endsWith('niyyah.html');
  return (await cache.match(url.href, { ignoreSearch: true, ignoreVary: true }))
    || (await cache.match(niy ? 'niyyah.html' : 'index.html', MATCH))
    || (await cache.match('./', MATCH))
    || (await caches.match(niy ? 'niyyah.html' : 'index.html', MATCH));
}

/* خطوط أوجه المصحف من مجمع الملك فهد (عبر quran.com): تُحفظ في ذاكرة خاصة بعد أول مرة،
   فالوجه الذي قرأته مرة يُفتح بعدها دون إنترنت، ولا يمسحها إصدار جديد من التطبيق. */
const QCF_HOST = 'verses.quran.foundation';
const QCF_CACHE = 'hufiz-qcf-fonts';

/* تُحفظ نسخة الجواب في الذاكرة، ويُنتظر اكتمال الحفظ (waitUntil) فلا يوقف النظام العامل في وسطه.
   يُستدعى قبل إرجاع الجواب، فيُنسخ قبل أن تقرأه الصفحة */
const keep = (cache, req, net) => net.then(res => res.ok ? cache.put(req, res.clone()) : null).catch(() => {});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === QCF_HOST) {
    event.respondWith((async () => {
      const cache = await caches.open(QCF_CACHE);
      const saved = await cache.match(req, { ignoreVary: true });
      if (saved) return saved;
      const net = fetch(req);
      event.waitUntil(keep(cache, req, net));
      return net;
    })());
    return;
  }
  if (url.origin !== location.origin) return;

  /* الصفحات: الشبكة أولًا بمهلة قصيرة، ثم الذاكرة */
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const key = url.pathname.endsWith('niyyah.html') ? 'niyyah.html' : (url.pathname.endsWith('/') ? './' : 'index.html');
      const net = fetch(req);
      /* نسخة جديدة من الصفحة في الذاكرة (يُسجَّل أولًا فيُنسخ الجواب قبل قراءته) */
      event.waitUntil(net.then(res => {
        if (!res.ok || url.search) return;
        return clean(res.clone()).then(r => caches.open(VERSION).then(c => c.put(key, r)));
      }).catch(() => {}));
      const timeout = new Promise(r => setTimeout(r, NAV_TIMEOUT));
      try {
        const first = await Promise.race([net, timeout]);
        if (first) return await clean(first);
      } catch (e) { /* لا اتصال */ }
      const hit = await cachedPage(url);
      if (hit) return clean(hit);
      return clean(await net); /* لا نسخة مخزّنة: ننتظر الشبكة */
    })());
    return;
  }

  /* الباقي: من الذاكرة فورًا مع تحديث في الخلفية */
  event.respondWith((async () => {
    const cache = await caches.open(isAsset(url) ? ASSETS : VERSION);
    const hit = await cache.match(req, MATCH) || await cache.match(req, { ignoreSearch: true, ignoreVary: true });
    const net = fetch(req);
    event.waitUntil(keep(cache, req, net));
    if (hit) return hit;
    try { return await net; }
    catch (e) { return new Response('', { status: 504, statusText: 'offline' }); }
  })());
});
