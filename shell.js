/* =====================================================================
   الهيكل المشترك: الشريط العلوي، القائمة الجانبية (تفتح من اليسار)، الإعدادات
   يُستدعى في أول <body> في index.html و niyyah.html:
     <script src="shell.js" data-page="home|mind"></script>
   فيبني الشريط مكانه مباشرة (بلا وميض)، ويطبّق الخطوط وحجم الخط المحفوظة.
   الإعدادات محفوظة في localStorage ويشترك فيها الموقع كله.
   ===================================================================== */
const Shell = (() => {
  'use strict';
  /* الرجوع من صفحة دخول Google (gsync.js): يأتي ?code=… أو #access_token=… على عنوان
     الموقع. نحفظ الجواب ونعيد العنوان إلى الصفحة التي بدأ منها الدخول قبل أن يقرأه التطبيق
     مسارًا، ثم يكمل gsync.js الدخول. */
  (() => {
    try {
      const q = new URLSearchParams(location.search), h = location.hash.slice(1);
      const coded = q.has('code') || (q.has('error') && q.has('state'));
      if (!coded && !/(^|&)(access_token|error)=/.test(h)) return;
      const p = coded ? q : new URLSearchParams(h), r = {};
      ['code', 'access_token', 'expires_in', 'state', 'error'].forEach(k => { if (p.has(k)) r[k] = p.get(k); });
      localStorage.setItem('hufiz-gsync-return', JSON.stringify(r));
      const st = JSON.parse(localStorage.getItem('hufiz-gsync-state') || '{}');
      const hash = /^#\/[\w/-]*$/.test(st.hash || '') ? st.hash : '#/home';
      const dir = location.pathname.replace(/[^/]*$/, '');
      if (st.file === 'niyyah.html' && !location.pathname.endsWith('niyyah.html')) { location.replace(dir + 'niyyah.html'); return; }
      history.replaceState(null, '', location.pathname + (location.pathname.endsWith('niyyah.html') ? '' : hash));
    } catch (e) { /* يكمل التطبيق عاديًّا */ }
  })();
  const me = document.currentScript;
  const onNiyyah = me && me.dataset.page === 'mind';
  const base = onNiyyah ? 'index.html' : '';
  const root = document.documentElement;
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  /* ---------- الأيقونات ---------- */
  const P = {
    home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11h13V9"/><path d="M10 20v-5.5h4V20"/>',
    plan: '<path d="M12 6.5C10 5 7 4.4 3 4.9v13.2c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V4.9c-4-.5-7 .1-9 1.6z"/><path d="M12 6.5v13"/>',
    takrar: '<path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11.5V10a4 4 0 0 1 4-4h13"/><path d="M7 21.5 3.5 18 7 14.5"/><path d="M20.5 12.5V14a4 4 0 0 1-4 4h-13"/>',
    mind: '<path d="M12 20.5s-7.5-4.6-7.5-10.4A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.4-7.5 10.4z"/><path d="M12 11v3.5M10.3 12.7h3.4"/>',
    sources: '<path d="M4 4.5h4.5v15H4z"/><path d="M8.5 4.5H13v15H8.5z"/><path d="m14.6 5.3 4.3-1.1 3.3 14.4-4.3 1.1z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h11"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    print: '<path d="M7 9V3.5h10V9"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
    pen: '<path d="M12 20h8.5"/><path d="M16.5 3.6a2.1 2.1 0 0 1 3 3L7.2 18.9 3.5 20l1.1-3.7z"/>',
    type: '<path d="M4 7V4.5h16V7"/><path d="M12 4.5v15"/><path d="M9 19.5h6"/>',
    size: '<path d="m3 19 5-13 5 13"/><path d="M4.9 14.5h6.2"/><path d="m14.5 19 3-8 3 8"/><path d="M15.4 16.8h4.2"/>',
    digits: '<path d="M5 9h14M5 15h14M10 3.5 8.5 20.5M15.5 3.5 14 20.5"/>',
    reset: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v5h5"/>',
    check: '<path d="M5 12.5 9.5 17 19 7"/>',
    chev: '<path d="M15 6l-6 6 6 6"/>',
    /* بطاقات الرئيسية والوصايا */
    listen: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="6.5" rx="1.5"/><rect x="16.5" y="14" width="4.5" height="6.5" rx="1.5"/>',
    tafsir: '<path d="M12 6.5C10 5 7 4.4 3 4.9v13.2c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V4.9c-4-.5-7 .1-9 1.6z"/><path d="M12 6.5v13M6 9.5h3M6 12.5h3M15 9.5h3M15 12.5h3"/>',
    record: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21M9 21h6"/>',
    yesterday: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v5h5"/><path d="M12 8v4.5l3 2"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    review: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>',
    heart: '<path d="M12 20.5s-7.5-4.6-7.5-10.4A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.4-7.5 10.4z"/>',
    mushaf: '<path d="M5 19.5V4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5 1.5 1.5 0 0 0 6.5 21H19v-3"/><path d="M9 7.5h6M9 10.5h4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
    hidden: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c5.5 0 9 7 9 7a16 16 0 0 1-2.6 3.5M6.6 6.6C4.3 8.1 3 12 3 12s3.5 7 9 7a9 9 0 0 0 4.4-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4.5h12l-2.5 4 2.5 4H5"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4.5a3.5 3.5 0 0 0 3.8 4.4M16 6h3.5a3.5 3.5 0 0 1-3.8 4.4"/><path d="M12 13v4M8.5 21h7l-1-4h-5z"/>',
    round: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
    done: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.3 2.4 2.4 4.6-4.9"/>'
  };
  /* تُرسم الأيقونات مرة واحدة كرموز SVG، ويُشار إليها بـ <use> في كل مكان */
  const sprite = '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>'
    + Object.keys(P).map(k => `<symbol id="i-${k}" viewBox="0 0 24 24">${P[k]}</symbol>`).join('') + '</defs></svg>';
  const icon = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;

  /* ---------- القائمة ---------- */
  const NAV = [
    { v: 'home',    href: base + '#/home',    short: 'الرئيسية',   title: 'الرئيسية',        sub: 'وِردُ اليوم وتقدّمك في الختمة' },
    { v: 'plan',    href: base + '#/plan',    short: 'خطة الحفظ',  title: 'خطة الحفظ',       sub: 'وجهان كل يوم — ٣٢٠ يومًا' },
    { v: 'takrar',  href: base + '#/takrar',  short: 'التكرار',    title: 'عدّاد التكرار',    sub: 'كرّر الوجه بعدّاد ومؤقّت' },
    { v: 'mind',    href: 'niyyah.html',      short: 'النية',      title: 'صياغة النية',     sub: 'اكتب رسالة نيّتك وكرّرها' },
    { v: 'sources', href: base + '#/sources', short: 'المصادر',    title: 'المصادر الأصلية', sub: 'صور الخطوات وأسئلة التكرار' }
  ];

  /* ---------- الخطوط (على نمط تطبيقات الأذكار) ---------- */
  const TEXT_FONTS = [
    { id: 'amiri',        name: 'أميري',        fam: "'Amiri'", note: 'النسخ الكلاسيكي — الافتراضي' },
    { id: 'amiri-quran',  name: 'أميري قرآن',   fam: "'Amiri Quran'", note: 'بخط المصحف' },
    { id: 'scheherazade', name: 'شهرزاد',       fam: "'Scheherazade New'", note: 'نسخ واضح كبير الحروف' },
    { id: 'naskh',        name: 'نسخ عصري',     fam: "'Noto Naskh Arabic'", note: 'مريح للقراءة الطويلة' },
    { id: 'markazi',      name: 'مركزي',        fam: "'Markazi Text'", note: 'نسخ أنيق متوازن' },
    { id: 'lateef',       name: 'لطيف',         fam: "'Lateef'", note: 'نسخ رقيق' },
    { id: 'messiri',      name: 'المسيري',      fam: "'El Messiri'", note: 'حديث مستدير' },
    { id: 'reem',         name: 'ريم الكوفي',   fam: "'Reem Kufi'", note: 'كوفي زخرفي' },
    { id: 'ruqaa',        name: 'رقعة',         fam: "'Aref Ruqaa'", note: 'بخط الرقعة' }
  ];
  const UI_FONTS = [
    { id: 'tajawal', name: 'تجوّل',          fam: "'Tajawal'", note: 'الافتراضي' },
    { id: 'cairo',   name: 'القاهرة',        fam: "'Cairo'", note: 'عريض واضح' },
    { id: 'almarai', name: 'المراعي',        fam: "'Almarai'", note: 'بسيط هادئ' },
    { id: 'plex',    name: 'بلكس',           fam: "'IBM Plex Sans Arabic'", note: 'عصري مضغوط' },
    { id: 'notosans',name: 'نوتو',           fam: "'Noto Sans Arabic'", note: 'متعدد الأوزان' }
  ];
  const SAMPLE = 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ';
  const UI_SAMPLE = 'خطة الحفظ — وِرد اليوم: وجهان';
  const K_TEXT = 'hufiz-font-text', K_UI = 'hufiz-font-ui', K_FS = 'wajhan-fs';
  const FS_MIN = 14, FS_MAX = 24;

  /* كل الخطوط محلية في fonts/ ومعرّفة في fonts.css؛ المتصفح يحمّل الخط عند استعماله فقط،
     وعامل الخدمة (sw.js) يخزّنها كلها عند التثبيت فتعمل دون إنترنت */
  const find = (list, id) => list.find(f => f.id === id) || list[0];
  let textFont = find(TEXT_FONTS, ls.get(K_TEXT));
  let uiFont = find(UI_FONTS, ls.get(K_UI));

  function applyFonts() {
    root.style.setProperty('--f-ar', textFont.fam + ",'Amiri',serif");
    root.style.setProperty('--f-q', textFont.id === 'amiri' ? "'Amiri Quran','Amiri',serif" : textFont.fam + ",'Amiri Quran','Amiri',serif");
    root.style.setProperty('--f-ui', uiFont.fam + ",'Tajawal','Segoe UI',Tahoma,sans-serif");
  }

  /* ---------- حجم الخط ---------- */
  const savedFs = () => parseFloat(ls.get(K_FS)) || 0;
  function defaultFs() {
    const prev = root.style.fontSize; root.style.fontSize = '';
    const d = parseFloat(getComputedStyle(root).fontSize) || 18;
    root.style.fontSize = prev; return d;
  }
  const curFs = () => savedFs() || defaultFs();
  function setFs(v) {
    v = Math.max(FS_MIN, Math.min(FS_MAX, Math.round(v)));
    root.style.fontSize = v + 'px'; ls.set(K_FS, v); syncSize();
  }
  function resetFs() { ls.del(K_FS); root.style.fontSize = ''; syncSize(); }

  /* نطبّق المحفوظ فورًا قبل رسم الصفحة */
  applyFonts();
  if (savedFs()) root.style.fontSize = savedFs() + 'px';

  /* ---------- بناء الشريط واللوحات ---------- */
  const brand = `<a class="brand" href="${base}#/home" aria-label="حفظ القرآن — الرئيسية"><span class="emblem"><img src="icons/favicon.svg" alt="" width="42" height="42"></span><span class="bt"><b>حفظ القرآن</b><small>منهاج · تكرار · نيّة</small></span></a>`;
  const topNav = NAV.map(n => `<a href="${n.href}" data-view="${n.v}" title="${n.title}">${icon(n.v)}<span class="nl">${n.short}</span></a>`).join('');
  const drNav = NAV.map(n => `<a href="${n.href}" data-view="${n.v}"><span class="di">${icon(n.v)}</span><span class="dt"><b>${n.title}</b><small>${n.sub}</small></span>${icon('chev').replace('class="ico"', 'class="ico chev"')}</a>`).join('');

  const fontOpts = (list, kind) => list.map(f => `
    <button type="button" class="opt" role="radio" data-kind="${kind}" data-id="${f.id}" aria-checked="false">
      <span class="on">${icon('check')}</span>
      <span class="ot"><small>${f.name} · ${f.note}</small><span class="smp${kind === 'ui' ? ' ui' : ''}" style="font-family:${f.fam},${kind === 'ui' ? "'Tajawal'" : "'Amiri'"},serif">${kind === 'ui' ? UI_SAMPLE : SAMPLE}</span></span>
    </button>`).join('');

  const html = sprite + `
<header class="appbar">
  <div class="wrap">
    ${brand}
    <nav class="mainnav" aria-label="التنقل الرئيسي">${topNav}</nav>
    <div class="tools">
      <button type="button" class="icon-btn" id="settingsBtn" title="الإعدادات" aria-label="الإعدادات" aria-haspopup="dialog" aria-controls="settingsPanel">${icon('settings')}</button>
      <button type="button" class="icon-btn" id="menuBtn" title="القائمة" aria-label="فتح القائمة" aria-haspopup="dialog" aria-controls="menuPanel" aria-expanded="false">${icon('menu')}</button>
    </div>
  </div>
</header>
<div class="scrim" id="shellScrim" aria-hidden="true"></div>

<aside class="drawer" id="menuPanel" role="dialog" aria-modal="true" aria-label="القائمة" aria-hidden="true">
  <div class="dr-head">
    <img src="icons/favicon.svg" alt="" width="48" height="48">
    <div class="t"><b>حفظ القرآن الكريم</b><small>منهاج الوجهين · التكرار · النية</small></div>
    <button type="button" class="dr-close" data-close title="إغلاق" aria-label="إغلاق القائمة">${icon('close')}</button>
  </div>
  <div class="dr-body">
    <div class="dr-label">الأقسام</div>
    <nav class="dr-nav" aria-label="أقسام التطبيق">${drNav}</nav>
    <div class="dr-label">التطبيق</div>
    <div class="dr-nav">
      <button type="button" id="drSettings"><span class="di">${icon('settings')}</span><span class="dt"><b>الإعدادات</b><small>الخطوط وحجمها ونوع الأرقام</small></span>${icon('chev').replace('class="ico"', 'class="ico chev"')}</button>
      <button type="button" id="printBtn"><span class="di">${icon('print')}</span><span class="dt"><b>طباعة الصفحة</b><small>اطبع الصفحة الحالية</small></span></button>
    </div>
  </div>
  <div class="dr-foot">﴿وَلَقَدْ يَسَّرْنَا الْقُرْآنَ لِلذِّكْرِ فَهَلْ مِن مُّدَّكِرٍ﴾</div>
</aside>

<aside class="drawer wide" id="settingsPanel" role="dialog" aria-modal="true" aria-labelledby="setTitle" aria-hidden="true">
  <div class="dr-head">
    <span class="dr-close" style="pointer-events:none;border:0;background:rgba(255,255,255,.12)">${icon('settings')}</span>
    <div class="t"><b id="setTitle">الإعدادات</b><small>تُحفظ تلقائيًّا على هذا الجهاز</small></div>
    <button type="button" class="dr-close" data-close title="إغلاق" aria-label="إغلاق الإعدادات">${icon('close')}</button>
  </div>
  <div class="dr-body">
    <section class="set-sec">
      <h4>${icon('pen')} خط الآيات والأذكار</h4>
      <p class="hint">للآيات والعناوين وأسماء السور والأوجه.</p>
      <div class="opts" role="radiogroup" aria-label="خط الآيات والأذكار">${fontOpts(TEXT_FONTS, 'text')}</div>
    </section>
    <section class="set-sec">
      <h4>${icon('type')} خط الواجهة</h4>
      <p class="hint">للأزرار والقوائم والشروح.</p>
      <div class="opts" role="radiogroup" aria-label="خط الواجهة">${fontOpts(UI_FONTS, 'ui')}</div>
    </section>
    <section class="set-sec">
      <h4>${icon('size')} حجم الخط</h4>
      <div class="size-row">
        <button type="button" class="icon-btn" id="fsMinus" aria-label="تصغير الخط">أ−</button>
        <input type="range" id="fsRange" min="${FS_MIN}" max="${FS_MAX}" step="1" aria-label="حجم الخط">
        <button type="button" class="icon-btn" id="fsPlus" aria-label="تكبير الخط">أ+</button>
        <span class="size-val" id="fsVal"></span>
      </div>
      <div class="set-preview" id="setPreview">${SAMPLE}</div>
    </section>
    <section class="set-sec">
      <h4>${icon('digits')} الأرقام</h4>
      <div class="seg" role="group" aria-label="نوع الأرقام">
        <button type="button" id="digArab" data-keep-digits aria-pressed="true">عربية ١٢٣</button>
        <button type="button" id="digLatn" data-keep-digits aria-pressed="false">لاتينية 123</button>
      </div>
    </section>
    <div class="set-actions">
      <button type="button" id="setReset">${icon('reset')} استعادة الخطوط والعرض الافتراضية</button>
    </div>
  </div>
</aside>`;
  if (me) me.insertAdjacentHTML('beforebegin', html);
  else document.body.insertAdjacentHTML('afterbegin', html);

  const $ = id => document.getElementById(id);
  const scrim = $('shellScrim'), menu = $('menuPanel'), sets = $('settingsPanel'), menuBtn = $('menuBtn');

  /* ---------- مزامنة واجهة الإعدادات ---------- */
  const digitsFmt = s => (typeof Digits !== 'undefined' ? Digits.fmt(String(s)) : String(s));
  function syncSize() {
    const v = curFs();
    $('fsRange').value = v;
    $('fsVal').textContent = digitsFmt(v);
    $('fsRange').setAttribute('aria-valuetext', String(v));
  }
  function syncFonts() {
    sets.querySelectorAll('.opt').forEach(b => {
      const cur = b.dataset.kind === 'ui' ? uiFont : textFont;
      b.setAttribute('aria-checked', String(b.dataset.id === cur.id));
    });
  }
  function syncDigits() {
    const latn = root.classList.contains('latn');
    $('digArab').setAttribute('aria-pressed', String(!latn));
    $('digLatn').setAttribute('aria-pressed', String(latn));
  }
  function setDigits(latn) {
    if (typeof Digits !== 'undefined' && Digits.set) Digits.set(latn);
    syncDigits(); syncSize();
  }

  /* ---------- فتح وإغلاق اللوحات ---------- */
  let open = null, returnTo = null;
  function show(panel, from) {
    if (open && open !== panel) hide(false);
    open = panel; returnTo = from || document.activeElement;
    panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false');
    scrim.classList.add('open'); document.body.classList.add('lock');
    if (panel === menu) menuBtn.setAttribute('aria-expanded', 'true');
    if (panel === sets) { syncFonts(); syncSize(); syncDigits(); }
    setTimeout(() => panel.querySelector('[data-close]')?.focus(), 60);
  }
  function hide(restore = true) {
    if (!open) return;
    open.classList.remove('open'); open.setAttribute('aria-hidden', 'true');
    if (open === menu) menuBtn.setAttribute('aria-expanded', 'false');
    open = null;
    scrim.classList.remove('open'); document.body.classList.remove('lock');
    if (restore && returnTo && returnTo.focus) returnTo.focus();
  }

  menuBtn.onclick = () => show(menu, menuBtn);
  $('settingsBtn').onclick = () => show(sets, $('settingsBtn'));
  $('drSettings').onclick = () => show(sets, menuBtn);
  $('printBtn').onclick = () => { hide(false); setTimeout(() => print(), 320); };
  scrim.onclick = () => hide();
  document.querySelectorAll('.drawer [data-close]').forEach(b => b.onclick = () => hide());
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => hide(false)));
  document.addEventListener('keydown', e => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); hide(); return; }
    if (e.key === 'Tab') { /* إبقاء التركيز داخل اللوحة المفتوحة */
      if (document.querySelector('.modal.open')) return; /* نافذة تأكيد مفتوحة فوق اللوحة */
      const f = [...open.querySelectorAll('a[href],button:not([disabled]),input')].filter(el => el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  /* السحب لليسار يغلق اللوحة على الجوال */
  let sx = null;
  [menu, sets].forEach(p => {
    p.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    p.addEventListener('touchend', e => {
      if (sx !== null && sx - e.changedTouches[0].clientX > 70) hide();
      sx = null;
    }, { passive: true });
  });
  addEventListener('resize', () => { if (open === menu && innerWidth > 860) hide(false); });

  /* ---------- عناصر الإعدادات ---------- */
  sets.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    if (b.dataset.kind === 'ui') { uiFont = find(UI_FONTS, b.dataset.id); ls.set(K_UI, uiFont.id); }
    else { textFont = find(TEXT_FONTS, b.dataset.id); ls.set(K_TEXT, textFont.id); }
    applyFonts(); syncFonts();
  });
  $('fsRange').oninput = e => setFs(+e.target.value);
  $('fsPlus').onclick = () => setFs(curFs() + 1);
  $('fsMinus').onclick = () => setFs(curFs() - 1);
  $('digArab').onclick = () => setDigits(false);
  $('digLatn').onclick = () => setDigits(true);
  $('setReset').onclick = () => {
    ls.del(K_TEXT); ls.del(K_UI);
    textFont = TEXT_FONTS[0]; uiFont = UI_FONTS[0];
    applyFonts(); resetFs(); setDigits(false); syncFonts();
  };

  /* ---------- القسم النشط ---------- */
  function setActive(view) {
    document.querySelectorAll('.mainnav a[data-view], .dr-nav a[data-view]').forEach(a => {
      const on = a.dataset.view === view;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  if (onNiyyah) setActive('mind');

  return { setActive, icon, open: () => show(sets), close: hide };
})();
