/* =====================================================================
   المصحف: الشاشة كلها وجهٌ من مصحف المدينة كما طُبع — خط المجمع لكل صفحة،
   وسطورها كسطور المصحف، وألوان التجويد، وسطر الجزء والحزب في أعلاه، وبند
   السورة المزخرف، ورقم الوجه في إطاره أسفله. وتلاوة الشيخ محمود خليل الحصري
   (مجوّد) آيةً آية مع تكرار الآية أو المقطع للحفظ.

   البيانات: data/mushaf.json — سطور كل وجه برموز حروفه، وجزؤه وحزبه،
   مولَّدة بـ scripts/mushaf.mjs.
   الخطوط: خط لكل وجه يُجلب عند فتحه أول مرة ويبقى على الجهاز (sw.js).
   يُحمَّل قبل السكربت الرئيسي، فلا يمسّ store ولا toAr إلا عند أول فتح.
   ===================================================================== */
const Mushaf = (() => {
  'use strict';
  const PAGES = 604;
  const DATA = 'data/mushaf.json';
  /* خط الوجه من مجمع الملك فهد عبر quran.com: ٢ عادي، و٤ ملوَّن بالتجويد */
  const FONT2 = p => `https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p${p}.woff2`;
  const FONT4 = p => `https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p${p}.woff2`;
  /* القرّاء آيةً آية من everyayah: الأول من المرآة إن كانت تحمله، وإلا فمن الأصل، والآخر احتياط */
  const RECITERS = [
    { id: 'husary', name: 'محمود خليل الحصري — مجوّد', dir: 'Husary_128kbps_Mujawwad', mirror: true },
    { id: 'minshawy', name: 'محمد صديق المنشاوي — مجوّد', dir: 'Minshawy_Mujawwad_192kbps', mirror: true },
    { id: 'akhdar', name: 'إبراهيم الأخضر — مرتّل', dir: 'Ibrahim_Akhdar_32kbps', mirror: false },
  ];
  const reciter = () => RECITERS.find(r => r.id === S.reciter) || RECITERS[0];
  const srcs = (s, a) => {
    const r = reciter(), f = `${pad(s)}${pad(a)}.mp3`;
    const two = [`https://mirrors.quranicaudio.com/everyayah/${r.dir}/${f}`, `https://everyayah.com/data/${r.dir}/${f}`];
    return r.mirror ? two : two.reverse();
  };
  /* عدد آي كل سورة، ليُعرف آخر السورة في «للنهاية» و«من–إلى» */
  const AYAT = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
    112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37,
    35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28,
    28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8,
    8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];
  const SCOPES = [{ id: 'page', name: 'الصفحة' }, { id: 'end', name: 'للنهاية' }, { id: 'range', name: 'من–إلى' }];
  const RATES = [0.75, 1, 1.25, 1.5];
  /* البسملة برسم المجمع: حروفها في خط الوجه الأول (الفاتحة ١:١)، إذ لا يحمل خطُّ وجهٍ
     إلا كلمات وجهه — فتُرسم بخط الوجه الأول حيثما وقعت، فتوافق سطور المصحف. */
  const BSML = 'ﱁ ﱂ ﱃ ﱄ';
  const BSML_PAGE = 1;
  const pad = n => String(n).padStart(3, '0');
  const parseNum = v => parseInt(String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10);
  /* الجزء بالترتيب العربي: «الجزء الأول» … «الجزء الثلاثون» */
  const ORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
    'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر',
    'التاسع عشر', 'العشرون', 'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون',
    'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون'];

  const KEY = 'hufiz-mushaf';
  /* يُقرأ المحفوظ عند أول فتح، لا عند تحميل الملف (فهو يسبق السكربت الرئيسي) */
  const S = { tajweed: true, scale: 1, each: 3, rounds: 3, band: 'hafs', paper: 'cream',
    reciter: 'husary', scope: 'page', from: 1, to: 0, rate: 1 };
  let read = false;
  const prefs = () => {
    if (!read) { Object.assign(S, store.get(KEY, {}) || {}); read = true; }
    return S;
  };
  const keep = () => store.set(KEY, S);

  /* ---------- نص المصحف ---------- */
  let pages = null, loading = null;
  const load = () => {
    if (pages) return Promise.resolve(pages);
    loading ||= fetch(DATA)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then(j => (pages = j))
      .catch(e => { loading = null; throw e; });
    return loading;
  };

  /* ---------- خطوط الأوجه ---------- */
  const declared = new Set();
  const family = p => (S.tajweed ? `qcf4-p${p}, qcf2-p${p}` : `qcf2-p${p}`);
  function declare(p) {
    if (declared.has(p)) return;
    declared.add(p);
    const st = document.createElement('style');
    st.textContent = `@font-face{font-family:qcf2-p${p};src:url(${FONT2(p)}) format('woff2');font-display:swap}
@font-face{font-family:qcf4-p${p};src:url(${FONT4(p)}) format('woff2');font-display:swap}`;
    document.head.append(st);
  }
  /* 'colour' وصل الملوّن · 'plain' وصل العادي وحده · false لم يصل شيء */
  async function fontReady(p) {
    const got = async fam => {
      try { return (await document.fonts.load(`32px ${fam}`, 'ﱁ')).length > 0; } catch (e) { return false; }
    };
    if (S.tajweed && (await got(`qcf4-p${p}`))) return 'colour';
    return (await got(`qcf2-p${p}`)) ? 'plain' : false;
  }

  /* ---------- التلاوة ---------- */
  const audio = new Audio();
  audio.preload = 'auto';
  const A = { list: [], i: 0, each: 1, rounds: 1, done: 0, key: '', playing: false, src: 0 };
  let watch = null;
  const tell = () => watch?.();

  function play(list, each = 1, rounds = 1) {
    if (!list.length) return;
    Object.assign(A, { list, i: 0, each, rounds, done: 0, src: 0 });
    current();
  }
  function current() {
    A.key = A.list[A.i] || '';
    A.done = 0;
    if (!A.key) return stop();
    sound();
  }
  function sound() {
    const [s, a] = A.key.split(':').map(Number);
    audio.src = srcs(s, a)[A.src] || srcs(s, a)[0];
    audio.playbackRate = S.rate || 1;
    audio.play().catch(() => {});
    tell();
  }
  function stop() {
    audio.pause();
    Object.assign(A, { list: [], key: '', playing: false });
    tell();
  }
  audio.addEventListener('ended', () => {
    if (++A.done < A.each) { audio.currentTime = 0; audio.play().catch(() => {}); return; }
    if (++A.i < A.list.length) return current();
    if (--A.rounds > 0) { A.i = 0; return current(); }
    stop();
  });
  audio.addEventListener('error', () => {
    if (A.key && A.src < 1) { A.src++; return sound(); }
    A.playing = false;
    tell();
  });
  audio.addEventListener('play', () => { A.playing = true; tell(); });
  audio.addEventListener('pause', () => { A.playing = false; tell(); });

  /* ---------- الزخرفة ---------- */
  /* إطار اسم السورة: رسمٌ واحد بألوان مطابع المصحف المعروفة، يختار القارئ منها */
  const BANDS = [
    { id: 'hafs', name: 'حفص', frame: '#1f6b4f', edge: '#14432f', leaf: '#2f8a66', flower: '#e9c6d2', gold: '#d8c79a', ink: '#14432f' },
    { id: 'warsh', name: 'ورش', frame: '#c98ba4', edge: '#7d4257', leaf: '#dba8bc', flower: '#9ec6de', gold: '#f2dce6', ink: '#7d4257' },
  ];
  const band = () => BANDS.find(t => t.id === S.band) || BANDS[0];

  /* لون ورق الوجه */
  const PAPERS = [
    { id: 'cream', name: 'كريمي', bg: '#fdf6e3', ink: '#111c33' },
    { id: 'white', name: 'أبيض', bg: '#fffdf8', ink: '#111c33' },
    { id: 'sand', name: 'رملي', bg: '#f1e4ca', ink: '#2b2317' },
    { id: 'mint', name: 'أخضر فاتح', bg: '#e9f1ea', ink: '#13261c' },
  ];
  const paper = () => PAPERS.find(t => t.id === S.paper) || PAPERS[0];

  /* بند اسم السورة: إطار بزهرات على طول البند ولوحة بيضاء في وسطه، كبنود المصحف.
     المعرّف يختلف بين الرسم والمعاينة، فلا يرث أحدهما زخرفة الآخر. */
  const bandSvg = (t, tag = 'p') => `<svg viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true">
    <defs><pattern id="mu-flo-${tag}-${t.id}" width="24" height="40" patternUnits="userSpaceOnUse">
      <path d="M12 6c3 4 3 8 0 11-3-3-3-7 0-11M12 34c3-4 3-8 0-11-3 3-3 7 0 11
               M2 20c4-3 8-3 11 0-3 3-7 3-11 0M22 20c-4-3-8-3-11 0 3 3 7 3 11 0"
            fill="${t.leaf}" stroke="${t.gold}" stroke-width=".7"/>
      <circle cx="12" cy="20" r="3.1" fill="${t.flower}" stroke="${t.edge}" stroke-width=".8"/>
      <circle cx="12" cy="20" r="1" fill="${t.edge}"/>
    </pattern></defs>
    <rect x="1" y="1" width="298" height="38" fill="${t.frame}" stroke="${t.edge}" stroke-width="2"/>
    <rect x="4" y="4" width="292" height="32" fill="url(#mu-flo-${tag}-${t.id})" opacity=".9"/>
    <rect x="72" y="3.5" width="156" height="33" rx="6" fill="#fdf6e3" stroke="${t.edge}" stroke-width="1.4"/>
    <path d="M72 20q-7-8.5-15-8.5 8 0 15-8.5M228 20q7-8.5 15-8.5-8 0-15-8.5M72 20q-7 8.5-15 8.5 8 0 15 8.5M228 20q7 8.5 15 8.5-8 0-15 8.5"
      fill="none" stroke="#fdf6e3" stroke-width="1.4" opacity=".95"/>
  </svg>`;

  /* رقم الوجه في لوحته، وإلى جانبها زخرفة تتجه إلى داخل الوجه (تُقلب للجهة الأخرى) */
  const badgeSvg = t => `<svg viewBox="0 0 140 44" aria-hidden="true">
    <g fill="none" stroke="${t.frame}" stroke-width="2" stroke-linejoin="round">
      <path d="M17 6l12 16-12 16L5 22z"/><path d="M11 22h12"/><path d="M29 22h7"/>
    </g>
    <circle cx="17" cy="22" r="4.2" fill="${t.flower}" stroke="${t.edge}" stroke-width=".8"/>
    <rect x="36" y="5" width="102" height="34" rx="8" fill="#fdf6e3" stroke="${t.frame}" stroke-width="2.2"/>
    <rect x="40" y="9" width="94" height="26" rx="5" fill="none" stroke="${t.gold}" stroke-width="1"/>
  </svg>`;

  /* ---------- الرسم ---------- */
  const surahName = n => (typeof Plan !== 'undefined' && Plan.surahName ? Plan.surahName(n) : '');
  const ico = n => (typeof Shell !== 'undefined' ? Shell.icon(n) : '');
  const ayat = rows => [...new Set(rows.filter(r => r[0] === 't').flatMap(r => r[1].map(x => x[0])))];
  /* «بقي من المدى ثلاثُ آيات» — العدد بالعربية على وجهه، لا رقمٌ مجرّد */
  const ayahCount = n => n === 0 ? 'آخر آية'
    : n === 1 ? 'آيةٌ واحدة'
    : n === 2 ? 'آيتان'
    : n <= 10 ? `${toAr(n)} آيات`
    : `${toAr(n)} آية`;
  const ayahName = k => { const [s, a] = k.split(':'); return `${surahName(+s)} ${toAr(a)}`; };

  const sheet = rows => rows.map(r => {
    if (r[0] === 's') return `<div class="mu-band">${bandSvg(band())}<span>سورة ${surahName(r[1])}</span></div>`;
    if (r[0] === 'b') return `<div class="mu-bsml" style="font-family:${family(BSML_PAGE)}">${BSML}</div>`;
    return `<div class="mu-line">${r[1].map(([k, codes]) => `<span class="mu-ayah" data-a="${k}">${codes}</span>`).join(' ')}</div>`;
  }).join('');

  /* ---------- الشاشة ---------- */
  function render(view, arg) {
    prefs();
    const first = () => {
      const e = typeof Plan !== 'undefined' ? Plan.summary().entry : null;
      return (e && e.wajhFrom) || 1;
    };
    let page = Math.max(1, Math.min(PAGES, parseNum(arg) || first()));
    let rows = [], meta = {}, sel = [];
    const el = s => view.querySelector(s);
    document.body.classList.add('mu-read', 'mu-hide');

    const order = k => ayat(rows).indexOf(k);
    const inSel = k => {
      if (!sel.length) return false;
      if (!sel[1]) return k === sel[0];
      const i = order(k), a = order(sel[0]), b = order(sel[1]);
      return i >= Math.min(a, b) && i <= Math.max(a, b);
    };
    const keys = (s, f, t) => { const out = []; for (let a = f; a <= t; a++) out.push(`${s}:${a}`); return out; };
    const surahHere = () => Number((sel[0] || ayat(rows)[0] || `${meta.s || 1}:1`).split(':')[0]);
    /* ما يُتلى: مقطعٌ مختار، أو مدى القارئ — الصفحة، أو إلى آخر السورة، أو من آيةٍ إلى آية */
    const chosen = () => {
      const all = ayat(rows);
      if (sel[1]) {
        const a = order(sel[0]), b = order(sel[1]);
        return all.slice(Math.min(a, b), Math.max(a, b) + 1);
      }
      const sr = surahHere(), max = AYAT[sr - 1] || 1;
      if (S.scope === 'range') {
        const f = Math.max(1, Math.min(max, S.from || 1));
        return keys(sr, f, Math.max(f, Math.min(max, S.to || max)));
      }
      const start = sel[0] || all[0] || `${sr}:1`;
      if (S.scope === 'end') {
        const [s2, a2] = start.split(':').map(Number);
        return keys(s2, a2, AYAT[s2 - 1] || a2);
      }
      const i = all.indexOf(start);
      return i < 0 ? all : all.slice(i);
    };

    const opts = (list, now, label = v => v) =>
      list.map(v => `<option value="${v}"${String(v) === String(now) ? ' selected' : ''}>${label(v)}</option>`).join('');
    const upto = n => Array.from({ length: n }, (_, i) => i + 1);
    /* لوحة الاستماع: القارئ، وتكرار الآية والكل، والسرعة، ومدى التلاوة */
    const player = () => `
      <div class="mu-pick" data-listen-sheet hidden>
        <div class="mu-pick-box mu-player" role="dialog" aria-modal="true" aria-label="الاستماع">
          <div class="mu-pl-top">
            <button class="mu-x" data-pick-close aria-label="إغلاق">${ico('close')}</button>
            <span class="mu-pl-now" data-now></span>
            <span class="mu-pl-keys">
              <button class="mu-round" data-step="-1" aria-label="الآية السابقة">${ico('chev')}</button>
              <button class="mu-round big" data-play aria-label="تشغيل">${ico(A.playing ? 'pause' : 'play')}</button>
              <button class="mu-round flip" data-step="1" aria-label="الآية التالية">${ico('chev')}</button>
            </span>
          </div>
          <label class="mu-field wide">
            <select data-reciter aria-label="القارئ">${opts(RECITERS.map(r => r.id), S.reciter, v => RECITERS.find(r => r.id === v).name)}</select>
          </label>
          <div class="mu-fields">
            <label class="mu-field"><small>الآية</small>
              <select data-rep="each" aria-label="تكرار الآية">${opts(upto(20), S.each, v => `${toAr(v)}×`)}</select></label>
            <label class="mu-field"><small>الكل</small>
              <select data-rep="rounds" aria-label="إعادة الكل">${opts(upto(20), S.rounds, v => `${toAr(v)}×`)}</select></label>
            <label class="mu-field"><small>السرعة</small>
              <select data-rate aria-label="سرعة التلاوة">${opts(RATES, S.rate, v => `${toAr(v)}×`)}</select></label>
            <label class="mu-field"><small>المدى</small>
              <select data-scope aria-label="مدى التلاوة">${opts(SCOPES.map(c => c.id), S.scope, v => SCOPES.find(c => c.id === v).name)}</select></label>
          </div>
          <div class="mu-range" data-range ${S.scope === 'range' ? '' : 'hidden'}>
            <label><small>من الآية</small><input type="text" inputmode="numeric" data-from value="${toAr(S.from || 1)}"></label>
            <label><small>إلى الآية</small><input type="text" inputmode="numeric" data-to value="${toAr(S.to || '')}"></label>
            <small class="mu-range-note" data-surah></small>
          </div>
          <div class="mu-pl-foot"><b data-left>الاستماع</b><span class="mu-dots" data-dots></span></div>
        </div>
      </div>`;

    const bars = () => `
      <div class="mu-bar top">
        <a class="mu-btn" href="#/plan/today" aria-label="رجوع إلى خطة اليوم">${ico('chev')}</a>
        <span class="mu-name">الوجه ${toAr(page)}</span>
        <button class="mu-btn${S.tajweed ? ' on' : ''}" data-tj aria-pressed="${S.tajweed}" aria-label="ألوان التجويد">${ico('pen')}</button>
        <button class="mu-btn mu-bandbtn" data-pick aria-label="المظهر">${bandSvg(band(), 'b')}</button>
        <button class="mu-btn" data-listen aria-label="الاستماع">${ico('listen')}</button>
        <button class="mu-btn mu-more" data-tools aria-label="الانتقال">···</button>
      </div>
      <div class="mu-sel" data-sel></div>
      <div class="mu-bar bottom">
        <span class="mu-at"><b>${toAr(page)}</b><small>الصفحة</small></span>
        <span class="mu-at end"><b>${surahName(meta.s || 1)}</b><small>الجزء ${toAr(meta.j || '')}</small></span>
      </div>
      <div class="mu-pick" data-tools-sheet hidden>
        <div class="mu-pick-box" role="dialog" aria-modal="true" aria-label="الانتقال">
          <div class="mu-pick-head"><b>الانتقال</b>
            <button class="mu-btn" data-pick-close aria-label="إغلاق">${ico('chev')}</button></div>
          <p class="mu-pick-lbl">الانتقال</p>
          <div class="mu-row">
            <button class="mu-btn mu-prev" data-go="-1" aria-label="الوجه السابق" ${page <= 1 ? 'disabled' : ''}>${ico('chev')}</button>
            <form class="mu-jump" data-jump><input type="text" inputmode="numeric" value="${toAr(page)}" aria-label="رقم الوجه"></form>
            <button class="mu-btn" data-go="1" aria-label="الوجه التالي" ${page >= PAGES ? 'disabled' : ''}>${ico('chev')}</button>
          </div>
        </div>
      </div>
      ${player()}
      <div class="mu-pick" data-sheet hidden>
        <div class="mu-pick-box" role="dialog" aria-modal="true" aria-label="إطار اسم السورة">
          <div class="mu-pick-head"><b>المظهر</b>
            <button class="mu-btn" data-pick-close aria-label="إغلاق">${ico('chev')}</button></div>
          <p class="mu-pick-lbl">لون الصفحة</p>
          <div class="mu-pick-papers">
            ${PAPERS.map(t => `<button class="mu-paper${t.id === S.paper ? ' on' : ''}" data-paper="${t.id}"
              style="background:${t.bg}" title="${t.name}" aria-label="${t.name}"></button>`).join('')}
          </div>
          <p class="mu-pick-lbl">إطار اسم السورة</p>
          <div class="mu-pick-grid">
            ${BANDS.map(t => `<button class="mu-pick-opt${t.id === S.band ? ' on' : ''}" data-band="${t.id}">
              <span class="mu-pick-prev">${bandSvg(t, 'k')}</span><small>${t.name}</small></button>`).join('')}
          </div>
        </div>
      </div>`;

    /* يُلبس الوجهُ الإطارَ المختار دون إعادة رسمه */
    const dress = () => {
      const t = band(), w = paper();
      const scr = view.querySelector('.mu-screen');
      if (scr) {
        scr.style.setProperty('--mu-band-ink', t.ink);
        scr.style.setProperty('--paper', w.bg);
        scr.style.setProperty('--mink', w.ink);
      }
      document.body.style.background = w.bg;
      view.querySelectorAll('.mu-band').forEach(n => {
        n.querySelector('svg')?.remove();
        n.insertAdjacentHTML('afterbegin', bandSvg(t));
      });
      const bg = view.querySelector('.mu-badge');
      if (bg) { bg.querySelector('svg')?.remove(); bg.insertAdjacentHTML('afterbegin', badgeSvg(t)); }
      const bt = view.querySelector('.mu-bandbtn');
      if (bt) bt.innerHTML = bandSvg(t, 'b');
    };

    let lit = '';
    const paint = () => {
      view.querySelectorAll('.mu-ayah').forEach(n => {
        n.classList.toggle('now', n.dataset.a === A.key);
        n.classList.toggle('sel', inSel(n.dataset.a));
      });
      /* مكبَّراً لا يسع الوجهُ الشاشةَ، فيسير معه الوجه كلما انتقلت التلاوة إلى آية */
      if (A.key && A.key !== lit) {
        lit = A.key;
        const box = view.querySelector('.mu-page.zoomed');
        const at = box && view.querySelector(`.mu-ayah[data-a="${A.key}"]`);
        if (at) {
          const r = at.getBoundingClientRect(), b = box.getBoundingClientRect();
          if (r.top < b.top + 8 || r.bottom > b.bottom - 8)
            box.scrollTop += r.top - b.top - b.height / 3;
        }
      }
      if (!A.key) lit = '';
      const b = el('[data-tools-sheet] [data-play]');
      if (b) b.innerHTML = `${ico(A.playing ? 'pause' : 'play')}<span>${A.playing ? 'إيقاف' : sel[1] ? 'المقطع' : sel.length ? 'الآية' : 'استمع'}</span>`;
      /* لوحة الاستماع: الآية الجارية، وعدد ما تكرّر منها، وما بقي من المدى */
      const now = el('[data-now]');
      if (now) {
        const a = A.key ? A.key.split(':')[1] : '';
        now.innerHTML = A.key
          ? `<b>الآية ${toAr(a)}</b> · التكرار ${toAr(Math.min(A.done + 1, A.each))} من ${toAr(A.each)}`
          : 'لم تبدأ التلاوة';
        const left = A.list.length ? A.list.length - A.i - 1 : 0;
        const lf = el('[data-left]');
        if (lf) lf.textContent = A.list.length ? `بقي من المدى ${ayahCount(left)}` : 'الاستماع';
        const dots = el('[data-dots]');
        if (dots) dots.innerHTML = Array.from({ length: A.each || 1 },
          (_, i) => `<i${i < A.done ? ' class="on"' : ''}></i>`).join('');
        const pb = el('[data-listen-sheet] [data-play]');
        if (pb) pb.innerHTML = ico(A.playing ? 'pause' : 'play');
        const sn = el('[data-surah]');
        if (sn) { const sr = surahHere(); sn.textContent = `من سورة ${surahName(sr)} (آياتها ${toAr(AYAT[sr - 1] || 0)})`; }
      }
      const box = el('[data-sel]');
      if (box) box.innerHTML = !sel.length ? ''
        : `<button class="mu-btn" data-play aria-label="${A.playing ? 'إيقاف' : 'استماع'}">${ico(A.playing ? 'pause' : 'play')}</button>
           <span class="mu-selt">${sel[1]
             ? `المقطع: <b>${ayahName(sel[0])}</b> ← <b>${ayahName(sel[1])}</b>`
             : `<b>${ayahName(sel[0])}</b> · اختر آية أخرى لتحديد مقطع`}</span>
           <button class="mu-btn wide" data-clear>إلغاء</button>`;
    };

    const draw = async () => {
      view.innerHTML = `<div class="mu-screen"><div class="mu-page busy"><p>يُفتح الوجه…</p></div></div>${bars()}`;
      declare(page);
      let data;
      try {
        data = await load();
      } catch (e) {
        view.innerHTML = `<div class="mu-screen"><div class="mu-err">${ico('alert')}
          <p>تعذّر فتح نص المصحف. افتح التطبيق مرة وأنت متصل بالإنترنت ليُحفظ على جهازك، ثم يعمل بعدها دون اتصال.</p>
          <button class="mu-btn" data-retry>إعادة المحاولة</button></div></div>${bars()}`;
        document.body.classList.remove('mu-hide');
        return;
      }
      if (!view.isConnected) return;
      meta = data[page] || {};
      rows = meta.l || [];
      const ok = await fontReady(page);
      if (!view.isConnected) return;
      /* البسملة بخط الوجه الأول: يُجلب معه إن كان في الوجه سورةٌ تبدأ */
      if (rows.some(r => r[0] === 'b')) { declare(BSML_PAGE); fontReady(BSML_PAGE).then(refit); }
      const names = [...new Set(rows.filter(r => r[0] === 't').flatMap(r => r[1].map(x => surahName(+x[0].split(':')[0]))))];
      view.innerHTML = `
        <div class="mu-screen" style="--mu-band-ink:${band().ink};--paper:${paper().bg};--mink:${paper().ink}">
          <div class="mu-meta"><span>${names.join(' · ')}</span><span>الجزء ${ORD[meta.j] || toAr(meta.j || '')}، الحزب ${toAr(meta.h || '')}</span></div>
          ${ok ? '' : `<p class="mu-note">${ico('alert')} خط هذا الوجه لم يصل بعد؛ يحتاج اتصالاً مرة واحدة ثم يبقى على جهازك.</p>`}
          ${ok === 'plain' && S.tajweed ? `<p class="mu-note">${ico('info')} ألوان التجويد لهذا الوجه لم تصل بعد؛ يُعرض بالخط العادي.</p>` : ''}
          <div class="mu-page" style="--mu-scale:1">
            <div class="mu-sheet" style="font-family:${family(page)}">${sheet(rows)}</div>
          </div>
          <div class="mu-foot ${page % 2 ? 'right' : 'left'}">
            <div class="mu-badge">${badgeSvg(band())}<b>${toAr(page)}</b></div>
          </div>
        </div>
        ${bars()}`;
      dress();
      paint();
      /* يُقاس الوجه أولاً وهو بحجمه، ثم يُطبَّق التكبير المحفوظ عليه */
      fit();
      zoom(S.scale);
      document.fonts?.ready?.then(refit);
      setTimeout(refit, 400);
    };

    const LEAD = 2.1, LEAD_MAX = 2.6;
    /* الوجه كاملاً في الشاشة: يُصغَّر الخط حتى يتّسع أعرضُ سطر عرضاً، ثم حتى يتّسع الوجه طولاً */
    const fit = () => {
      const box = view.querySelector('.mu-page');
      const sh = view.querySelector('.mu-sheet');
      if (!box || !sh || !sh.clientWidth) return;
      /* مكبَّراً تنعطف السطور، فقياسها لا يدل على مقاس الوجه: يبقى المقاس الذي ضُبط عليه */
      if (box.classList.contains('zoomed')) return;
      box.style.setProperty('--mu-fit', 1);
      let widest = 0;
      for (const l of sh.querySelectorAll('.mu-line')) widest = Math.max(widest, l.scrollWidth);
      let f = widest ? Math.min(1, sh.clientWidth / widest) : 1;
      box.style.setProperty('--mu-fit', f.toFixed(4));
      const room = box.clientHeight;
      if (!room) return;
      /* ما بين السطور كالمصحف المطبوع، ويتّسع قليلاً ليملأ الوجه الشاشة فلا يبقى بياض */
      box.style.setProperty('--mu-lead', LEAD);
      const tall = sh.getBoundingClientRect().height;
      if (tall && tall < room)
        box.style.setProperty('--mu-lead', Math.min(LEAD_MAX, LEAD * room / tall).toFixed(3));
      for (let i = 0; i < 2; i++) {
        const h = sh.getBoundingClientRect().height;
        if (h <= room) break;
        f = Math.max(0.3, f * (room / h));
        box.style.setProperty('--mu-fit', f.toFixed(4));
      }
    };
    const refit = () => { if (view.isConnected) fit(); };
    addEventListener('resize', refit);
    document.fonts?.addEventListener?.('loadingdone', refit);

    /* التكبير بالقرص بإصبعين (التطبيق يمنع تكبير المتصفح نفسه، فنكبّر نحن)،
       والسحب أفقياً يقلّب الأوجه */
    const zoom = (v, tell) => {
      const n = Math.round(Math.max(0.8, Math.min(2.5, v)) * 100) / 100;
      const moved = n !== S.scale;
      S.scale = n;
      const box = view.querySelector('.mu-page');
      if (box) {
        box.style.setProperty('--mu-scale', n);
        /* مكبَّراً لا يتّسع الوجه للشاشة، فيُسحب بالإصبع في الجهتين بدل أن يُقَصّ */
        const was = box.classList.contains('zoomed');
        box.classList.toggle('zoomed', n > 1.01);
        /* كبّر أو صغّر، يبدأ الوجه من أوله: لا يبقى القارئ في وسط ما كان يقرؤه */
        box.scrollTop = 0;
        if (was && n <= 1.01) fit();
      }
      if (tell && moved && typeof UI !== 'undefined') UI.toast(`حجم الوجه ${toAr(Math.round(n * 100))}٪`);
    };
    let pinch = null, swipe = null;
    const span = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = e => {
      if (e.touches.length === 2) { pinch = { from: span(e.touches), scale: S.scale }; swipe = null; return; }
      if (e.touches.length === 1 && !e.target.closest('.mu-bar') && S.scale <= 1.01)
        swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const onMove = e => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const now = span(e.touches);
      if (pinch.from > 10) zoom(pinch.scale * (now / pinch.from));
    };
    const onEnd = e => {
      if (pinch) { pinch = null; keep(); zoom(S.scale, true); return; }
      if (!swipe || !e.changedTouches || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - swipe.x;
      const dy = e.changedTouches[0].clientY - swipe.y;
      swipe = null;
      /* الوجه التالي عن يسار القارئ، كما يُقلَّب المصحف */
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(page + (dx > 0 ? -1 : 1));
    };
    const onCancel = () => { pinch = null; swipe = null; };
    view.addEventListener('touchstart', onStart, { passive: true });
    view.addEventListener('touchmove', onMove, { passive: false });
    view.addEventListener('touchend', onEnd);
    view.addEventListener('touchcancel', onCancel);

    const go = n => {
      const p = Math.max(1, Math.min(PAGES, n));
      if (p === page) return;
      page = p;
      sel = [];
      stop();
      history.replaceState(null, '', `#/mushaf/${page}`);
      draw();
    };

    watch = () => { if (view.isConnected) paint(); };

    view.onclick = e => {
      if (e.target.closest('[data-tj]')) { S.tajweed = !S.tajweed; keep(); return draw(); }
      /* الورقتان: المظهر، والتلاوة والانتقال */
      if (e.target.closest('[data-pick]')) { el('[data-sheet]').hidden = false; return; }
      if (e.target.closest('[data-tools]')) { el('[data-tools-sheet]').hidden = false; return; }
      if (e.target.closest('[data-listen]')) { el('[data-listen-sheet]').hidden = false; paint(); return; }
      const st = e.target.closest('[data-step]');
      if (st) {
        const d = Number(st.dataset.step);
        if (!A.list.length) play(chosen(), S.each, sel[1] ? S.rounds : 1);
        else { A.i = Math.max(0, Math.min(A.list.length - 1, A.i + d)); current(); }
        return;
      }
      if (e.target.closest('[data-pick-close]') || e.target.matches('.mu-pick')) {
        view.querySelectorAll('.mu-pick').forEach(n => { n.hidden = true; });
        return;
      }
      const pr = e.target.closest('[data-paper]');
      if (pr) {
        S.paper = pr.dataset.paper;
        keep();
        dress();
        view.querySelectorAll('[data-paper]').forEach(o => o.classList.toggle('on', o.dataset.paper === S.paper));
        return;
      }
      const bn = e.target.closest('[data-band]');
      if (bn) {
        S.band = bn.dataset.band;
        keep();
        dress();
        view.querySelectorAll('[data-band]').forEach(o => o.classList.toggle('on', o.dataset.band === S.band));
        return;
      }
      const g = e.target.closest('[data-go]');
      if (g) return go(page + Number(g.dataset.go));
      if (e.target.closest('[data-retry]')) return draw();
      if (e.target.closest('[data-clear]')) { sel = []; stop(); return paint(); }
      if (e.target.closest('[data-play]')) {
        if (A.playing) return stop();
        return play(chosen(), S.each, sel[1] ? S.rounds : 1);
      }
      const a = e.target.closest('.mu-ayah');
      if (a) {
        const k = a.dataset.a;
        if (!sel.length || sel[1]) sel = [k];
        else if (sel[0] === k) sel = [];
        else sel = [sel[0], k];
        /* اختيار آية يُظهر الأدوات، ففيها التلاوة والتكرار واسم المختار */
        document.body.classList.remove('mu-hide');
        paint();
        if (sel.length === 1) play(chosen(), S.each, 1);
        else if (sel.length === 2) play(chosen(), S.each, S.rounds);
        else stop();
        return;
      }
      /* لمسة على الوجه نفسه: تُظهر الأدوات أو تخفيها */
      if (!e.target.closest('.mu-bar')) document.body.classList.toggle('mu-hide');
    };

    view.onchange = e => {
      const t = e.target;
      if (t.matches('[data-reciter]')) { S.reciter = t.value; keep(); if (A.key) sound(); return; }
      if (t.matches('[data-rate]')) { S.rate = Number(t.value); keep(); audio.playbackRate = S.rate; return; }
      if (t.matches('[data-rep]')) {
        S[t.dataset.rep] = Number(t.value); keep();
        if (t.dataset.rep === 'each' && A.list.length) A.each = S.each;
        return paint();
      }
      if (t.matches('[data-scope]')) {
        S.scope = t.value; keep();
        const r = el('[data-range]'); if (r) r.hidden = S.scope !== 'range';
        return paint();
      }
      if (t.matches('[data-from]') || t.matches('[data-to]')) {
        const sr = surahHere(), max = AYAT[sr - 1] || 1;
        const v = Math.max(1, Math.min(max, parseNum(t.value) || 1));
        S[t.matches('[data-from]') ? 'from' : 'to'] = v;
        t.value = toAr(v);
        keep();
        return;
      }
    };

    view.onsubmit = e => {
      const f = e.target.closest('[data-jump]');
      if (!f) return;
      e.preventDefault();
      const v = parseNum(f.querySelector('input').value);
      if (Number.isFinite(v)) go(v);
      else f.querySelector('input').value = toAr(page);
      f.querySelector('input').blur();
    };

    draw();
    return {
      destroy() {
        watch = null;
        stop();
        document.body.classList.remove('mu-read', 'mu-hide');
        document.body.style.background = '';
        removeEventListener('resize', refit);
        document.fonts?.removeEventListener?.('loadingdone', refit);
        view.removeEventListener('touchstart', onStart);
        view.removeEventListener('touchmove', onMove);
        view.removeEventListener('touchend', onEnd);
        view.removeEventListener('touchcancel', onCancel);
        view.onclick = view.onsubmit = null;
      },
    };
  }

  return { render, stop, PAGES };
})();
