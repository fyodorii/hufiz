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
    { id: 'basit', name: 'عبد الباسط عبد الصمد — مجوّد', dir: 'Abdul_Basit_Mujawwad_128kbps', mirror: true },
    /* ليس للأخضر تسجيلٌ مجوّد آيةً آية في everyayah، وإنما المرتّل */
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
  /* أصغر مقاسٍ للوجه أن يملأ الشاشة كاملاً (١)، فلا يصغر عنه؛ وما قاربه يُردّ إليه */
  const SCALE_MAX = 2.5;
  const sized = v => { const n = Math.round(Math.min(SCALE_MAX, Number(v) || 1) * 100) / 100; return n < 1.08 ? 1 : n; };
  let read = false;
  /* المحفوظ قد يأتي من ملف نسخةٍ أعدّه غيره، ومنه ما يُكتب في الصفحة: لا يُؤخذ منه إلا القيم المعروفة */
  const prefs = () => {
    if (!read) {
      const p = store.get(KEY, null) || {}, ids = list => list.map(x => x.id);
      const int = (k, lo, hi) => { const n = Math.trunc(Number(p[k])); if (n >= lo && n <= hi) S[k] = n; };
      const one = (k, list) => { if (list.includes(p[k])) S[k] = p[k]; };
      S.tajweed = p.tajweed !== false;
      S.scale = sized(p.scale);
      int('each', 1, 20); int('rounds', 1, 20); int('from', 1, 286); int('to', 0, 286);
      one('rate', RATES); one('scope', ids(SCOPES)); one('reciter', ids(RECITERS)); one('paper', ids(PAPERS));
      read = true;
    }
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

  /* وجه الآية، ليسير الوجه مع التلاوة إذا جاوزته */
  let where = null;
  const pageOf = k => {
    if (!pages) return 0;
    if (!where) {
      where = new Map();
      for (let p = 1; p <= PAGES; p++)
        for (const x of (pages[p]?.l || [])) if (x[0] === 't') for (const [a] of x[1]) if (!where.has(a)) where.set(a, p);
    }
    return where.get(k) || 0;
  };

  /* ---------- خطوط الأوجه ---------- */
  const faces = new Map(); /* اسم الخط ← عنصر إعلانه */
  const fails = new Map(); /* اسم الخط ← كم مرةً سقط */
  const family = p => (S.tajweed ? `qcf4-p${p}, qcf2-p${p}` : `qcf2-p${p}`);
  function declare(p) {
    for (const [fam, url] of [[`qcf2-p${p}`, FONT2(p)], [`qcf4-p${p}`, FONT4(p)]]) {
      if (faces.has(fam)) continue;
      const st = document.createElement('style');
      st.textContent = `@font-face{font-family:${fam};src:url(${url}${fails.has(fam) ? `#${fails.get(fam)}` : ''}) format('woff2');font-display:block}`;
      document.head.append(st);
      faces.set(fam, st);
    }
  }
  /* خطوط ما ابتعد عن الوجه تُرفع: من قلّب مئة وجهٍ في جلسةٍ لا تمتلئ ذاكرة جهازه. وملفها محفوظ
     (sw.js) فيعود من الجهاز نفسه إن رجع إليه */
  function release(p) {
    for (const [fam, st] of faces) {
      const n = Number(fam.split('-p')[1]);
      if (n !== BSML_PAGE && Math.abs(n - p) > 6) { st.remove(); faces.delete(fam); }
    }
  }
  /* 'colour' وصل الملوّن · 'plain' وصل العادي وحده · false لم يصل شيء */
  async function fontReady(p) {
    const got = async fam => {
      /* اتصالٌ معلّق لا يردّ ولا ينقطع: لا يبقى القارئ على «يُفتح الوجه» بلا نهاية. والخط يُكمل
         وصوله، فتجده «إعادة المحاولة» حاضرًا */
      const slow = new Promise(r => setTimeout(r, 10000, 'slow'));
      try {
        const x = await Promise.race([document.fonts.load(`32px ${fam}`, 'ﱁ'), slow]);
        if (x === 'slow') return false;
        if (x.length) return true;
      } catch (e) { /* لم يصل */ }
      /* ما سقط لا يعيد المتصفّح طلبه بعنوانه، فيُرفع إعلانه ليُعلَن عند الفتح التالي برقم
         محاولةٍ بعد #، وهو لا يغيّر الملف ولا موضعه في الذاكرة (sw.js) */
      fails.set(fam, (fails.get(fam) || 0) + 1);
      faces.get(fam)?.remove();
      faces.delete(fam);
      return false;
    };
    if (S.tajweed && (await got(`qcf4-p${p}`))) return 'colour';
    return (await got(`qcf2-p${p}`)) ? 'plain' : false;
  }

  /* ---------- التلاوة ---------- */
  const audio = new Audio();
  audio.preload = 'auto';
  const A = { list: [], i: 0, each: 1, rounds: 1, done: 0, key: '', playing: false, src: 0, tried: false, err: false };
  let watch = null;
  const tell = () => watch?.();

  function play(list, each = 1, rounds = 1, i = 0) {
    if (!list.length) return;
    Object.assign(A, { list, i, each, rounds, done: 0, src: 0, err: false });
    current();
  }
  function current() {
    A.key = A.list[A.i] || '';
    A.done = 0;
    A.tried = false;
    if (!A.key) return stop();
    sound();
  }
  function sound(go = true) {
    const [s, a] = A.key.split(':').map(Number);
    audio.src = srcs(s, a)[A.src] || srcs(s, a)[0];
    /* Safari يعيد السرعة إلى الافتراضية مع كل ملف، فتُضبط الافتراضية أيضًا */
    audio.playbackRate = audio.defaultPlaybackRate = S.rate || 1;
    if (go) audio.play().catch(() => {});
    tell();
  }
  /* الإيقاف يقف عند موضع الآية فيتابع منه، والإلغاء وحده يرفع المقطع كلّه */
  function pause() {
    audio.pause();
    tell();
  }
  function resume() {
    if (!A.key) return false;
    /* بعد التعذّر يُطلب الصوت من جديد، فالملف الذي سقط لا يُستأنف */
    if (A.err) { Object.assign(A, { err: false, tried: false }); sound(); return true; }
    audio.play().catch(() => {});
    return true;
  }
  function stop() {
    audio.pause();
    Object.assign(A, { list: [], key: '', playing: false, err: false });
    tell();
  }
  audio.addEventListener('ended', () => {
    if (++A.done < A.each) { audio.currentTime = 0; audio.play().catch(() => {}); return; }
    if (++A.i < A.list.length) return current();
    if (--A.rounds > 0) { A.i = 0; return current(); }
    stop();
  });
  /* إن سقط المصدران معًا فالتلاوة لم تصل؛ يُقال ذلك ولا تُترك اللوحة صامتة */
  audio.addEventListener('error', () => {
    if (A.key && !A.tried) { A.tried = true; A.src = 1 - A.src; return sound(); }
    A.playing = false;
    A.err = !!A.key;
    if (A.err) UI.toast('تعذّر جلب التلاوة — تحقّق من الاتصال');
    tell();
  });
  audio.addEventListener('play', () => { A.playing = true; A.err = false; tell(); });
  audio.addEventListener('pause', () => { A.playing = false; tell(); });

  /* ---------- الزخرفة ---------- */
  /* ألوان لوحة رقم الوجه، وحبر اسم السورة */
  const BAND = { frame: '#1f6b4f', edge: '#14432f', flower: '#e9c6d2', gold: '#d8c79a', ink: '#14432f' };

  /* لون ورق الوجه */
  const PAPERS = [
    { id: 'cream', name: 'كريمي', bg: '#fdf6e3', ink: '#111c33' },
    { id: 'white', name: 'أبيض', bg: '#fffdf8', ink: '#111c33' },
    { id: 'sand', name: 'رملي', bg: '#f1e4ca', ink: '#2b2317' },
    { id: 'mint', name: 'أخضر فاتح', bg: '#e9f1ea', ink: '#13261c' },
  ];
  const paper = () => PAPERS.find(t => t.id === S.paper) || PAPERS[0];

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

  /* bs: وصل خط البسملة — وإلا كُتبت بخط التطبيق، فرموزُها بغير خطّها حروفٌ أخرى */
  /* seen: عند التغطية وحدها، مجموعة أرقام الكلمات المكشوفة؛ فتُلفّ كل كلمة لتُغطّى وحدها.
     وآخر رمزٍ في الآية رقمُها، فيبقى ظاهراً ليعرف المسمِّع موضعه */
  const sheet = (rows, bs, seen) => {
    const last = new Map();
    if (seen) rows.forEach((r, y) => { if (r[0] === 't') r[1].forEach(([k], x) => last.set(k, `${y}:${x}`)); });
    let w = 0;
    const words = (k, codes, at) => {
      if (!seen) return codes;
      const all = codes.split(' ');
      return all.map((c, i) => (last.get(k) === at && i === all.length - 1 ? c
        : `<span class="mu-w${seen.has(w) ? '' : ' hid'}" data-w="${w++}"><span>${c}</span></span>`)).join(' ');
    };
    return rows.map((r, y) => {
      if (r[0] === 's') return `<div class="mu-band"><span>سورة ${surahName(r[1])}</span></div>`;
      if (r[0] === 'b' && !bs) return '<div class="mu-bsml plain">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</div>';
      if (r[0] === 'b') return `<div class="mu-bsml" style="font-family:${family(BSML_PAGE)}">${BSML}</div>`;
      return `<div class="mu-line">${r[1].map(([k, codes], x) => `<span class="mu-ayah" data-a="${k}">${words(k, codes, `${y}:${x}`)}</span>`).join(' ')}</div>`;
    }).join('');
  };

  /* ---------- الشاشة ---------- */
  function render(view, arg, from) {
    prefs();
    const first = () => {
      const e = typeof Plan !== 'undefined' ? Plan.summary().entry : null;
      return (e && e.wajhFrom) || 1;
    };
    let page = Math.max(1, Math.min(PAGES, parseNum(arg) || first()));
    let rows = [], meta = {}, sel = [];
    /* turn: رقم آخر رسمٍ للوجه، فلا يكتب رسمٌ متأخّر فوق ما بعده؛ وdead: خرج القارئ من المصحف */
    let turn = 0, dead = false, slide = null;
    /* التغطية للتسميع: seen المكشوف من كلمات الوجه، وtaps كم كلمةً استُعين بها، وcur آخر ما كُشف */
    let cover = null, bsOk = false;
    const el = s => view.querySelector(s);
    document.body.classList.add('mu-read', 'mu-hide');
    view.querySelectorAll('.mu-pick').forEach(n => { n.hidden = true; }); /* رُجع إلى وجهٍ آخر والورقة مفتوحة: لا تبقى فوقه */

    const order = k => ayat(rows).indexOf(k);
    const onPage = k => order(k) >= 0;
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
              <button class="mu-round flip" data-step="-1" aria-label="الآية السابقة">${ico('chev')}</button>
              <button class="mu-round big" data-play aria-label="تشغيل">${ico(A.playing ? 'pause' : 'play')}</button>
              <button class="mu-round" data-step="1" aria-label="الآية التالية">${ico('chev')}</button>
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
            <label><small>إلى الآية</small><input type="text" inputmode="numeric" data-to placeholder="آخرها" value="${toAr(S.to || '')}"></label>
            <small class="mu-range-note" data-surah></small>
          </div>
          <div class="mu-pl-foot"><b data-left>الاستماع</b><span class="mu-dots" data-dots></span></div>
        </div>
      </div>`;

    /* موضع الوجه في شريط الانتقال: من صفرٍ في اليمين إلى واحدٍ في اليسار */
    const at = p => ((p - 1) / (PAGES - 1)).toFixed(4);
    const keyIn = () => `<button class="mu-btn wide mu-keys" data-bars>إظهار الأدوات</button><h1 class="sr-only">المصحف، الوجه ${toAr(page)}</h1>`;
    const bars = () => `
      <div class="mu-bar top">
        <a class="mu-btn mu-back" href="${from || '#/plan/today'}" aria-label="${from ? 'رجوع إلى ورقة المتابعة' : 'رجوع إلى خطة اليوم'}">${ico('chev')}</a>
        <span class="mu-name">الوجه ${toAr(page)}</span>
        <span class="mu-tools">
          <button class="mu-btn${S.tajweed ? ' on' : ''}" data-tj aria-pressed="${S.tajweed}" aria-label="ألوان التجويد">${ico('pen')}</button>
          <button class="mu-btn${cover ? ' on' : ''}" data-cover aria-pressed="${!!cover}" aria-label="تغطية الوجه للتسميع">${ico('cover')}</button>
          <button class="mu-btn" data-listen aria-label="الاستماع">${ico('listen')}</button>
          <button class="mu-btn mu-more" data-tools aria-label="أدوات الوجه">${ico('menu')}</button>
        </span>
      </div>
      <div class="mu-dock">
        <div class="mu-tip" data-tip hidden></div>
        <div class="mu-slide" data-slide role="slider" tabindex="0" aria-label="الانتقال بين الأوجه"
          aria-valuemin="1" aria-valuemax="${PAGES}" aria-valuenow="${page}" aria-valuetext="الوجه ${toAr(page)}"
          style="--at:${at(page)}"><i class="mu-track"></i><i class="mu-thumb"></i></div>
        <div class="mu-bar bottom" hidden>
          <div class="mu-sel" data-sel></div>
        </div>
      </div>
      <div class="mu-pick" data-tools-sheet hidden>
        <div class="mu-pick-box" role="dialog" aria-modal="true" aria-label="أدوات الوجه">
          <div class="mu-pick-head"><b>أدوات الوجه</b>
            <button class="mu-btn" data-pick-close aria-label="إغلاق">${ico('chev')}</button></div>
          <p class="mu-pick-lbl">لون الصفحة</p>
          <div class="mu-pick-papers">
            ${PAPERS.map(t => `<button class="mu-paper${t.id === S.paper ? ' on' : ''}" data-paper="${t.id}" aria-pressed="${t.id === S.paper}"
              style="background:${t.bg}" title="${t.name}" aria-label="${t.name}"></button>`).join('')}
          </div>
          <p class="mu-pick-lbl">الانتقال</p>
          <div class="mu-row">
            <form class="mu-jump" data-jump><label>رقم الوجه
              <input type="text" inputmode="numeric" enterkeyhint="go" value="${toAr(page)}"></label>
              <button class="mu-btn wide">انتقال</button></form>
          </div>
        </div>
      </div>
      <div class="mu-cover" role="group" aria-label="التسميع والوجه مغطّى" ${cover ? '' : 'hidden'}>
        <button class="mu-x" data-cover aria-label="إنهاء التغطية">${ico('close')}</button>
        <span class="mu-cover-n" data-taps aria-live="polite"></span>
        <button class="mu-btn wide" data-show="word" aria-label="كلمة: كشف الكلمة التالية">كلمة</button>
        <button class="mu-btn wide" data-show="ayah" aria-label="آية: كشف بقية الآية">آية</button>
        <button class="mu-btn wide" data-show="all"></button>
      </div>
      ${player()}
`;

    /* يُلبس الوجهُ الإطارَ المختار دون إعادة رسمه */
    const dress = () => {
      const t = BAND, w = paper();
      const scr = view.querySelector('.mu-screen');
      if (scr) {
        scr.style.setProperty('--mu-band-ink', t.ink);
        scr.style.setProperty('--paper', w.bg);
        scr.style.setProperty('--mink', w.ink);
      }
      document.body.style.background = w.bg;
      const bg = view.querySelector('.mu-badge');
      if (bg) { bg.querySelector('svg')?.remove(); bg.insertAdjacentHTML('afterbegin', badgeSvg(t)); }
    };

    /* أثناء التلاوة يبقى الوجه وحده: تختفي الأدوات كلها بعد لحظاتٍ من آخر لمسة، ولمسةٌ تعيدها */
    const REST = 2500;
    let rest = 0, byKeys = false; /* byKeys: يتنقّل بلوحة المفاتيح، فلا تُنزع الأدوات وهو عليها */
    const calm = again => {
      if (again || !A.playing) { clearTimeout(rest); rest = 0; }
      if (dead || rest || !A.playing || document.body.classList.contains('mu-hide')) return;
      rest = setTimeout(() => {
        rest = 0;
        /* ورقةٌ مفتوحة أو سحبٌ جارٍ: لا يُنزع من يد القارئ، وتُعاد المهلة عند لمسته التالية */
        if (dead || !A.playing || slide || sheetUp() || (byKeys && document.activeElement?.closest(TOOLS))) return;
        document.body.classList.add('mu-hide');
      }, REST);
    };

    let lit = '';
    const paint = () => {
      /* تعذّرت التلاوة: تظهر الأدوات، فلا يُترك القارئ في صمتٍ لا يدري سببه */
      if (A.err) document.body.classList.remove('mu-hide');
      calm();
      /* جاوزت التلاوةُ الوجهَ (إلى آخر السورة مثلاً): يُقلَّب إلى وجه الآية المتلوّة */
      if (A.key && rows.length && !onPage(A.key)) {
        const p = pageOf(A.key);
        if (p && p !== page) {
          if (sel.length === 1) sel = [A.key];
          turnTo(p);
          return;
        }
      }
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
      /* لوحة الاستماع: الآية الجارية، وعدد ما تكرّر منها، وما بقي من المدى */
      const now = el('[data-now]');
      if (now) {
        const a = A.key ? A.key.split(':')[1] : '';
        now.innerHTML = A.key
          ? `<b>الآية ${toAr(a)}</b> · التكرار ${toAr(Math.min(A.done + 1, A.each))} من ${toAr(A.each)}`
          : 'لم تبدأ التلاوة';
        const left = A.list.length ? A.list.length - A.i - 1 : 0;
        const lf = el('[data-left]');
        if (lf) lf.textContent = A.err ? 'تعذّر جلب التلاوة — تحقّق من الاتصال'
          : A.list.length ? `بقي من المدى ${ayahCount(left)}` : 'الاستماع';
        if (lf) lf.classList.toggle('bad', A.err);
        const dots = el('[data-dots]');
        if (dots) dots.innerHTML = Array.from({ length: A.each || 1 },
          (_, i) => `<i${i < A.done ? ' class="on"' : ''}></i>`).join('');
        const pb = el('[data-listen-sheet] [data-play]');
        if (pb) { pb.innerHTML = ico(A.playing ? 'pause' : 'play'); pb.setAttribute('aria-label', A.playing ? 'إيقاف' : 'تشغيل'); }
        const sn = el('[data-surah]');
        if (sn) { const sr = surahHere(); sn.textContent = `من سورة ${surahName(sr)} (آياتها ${toAr(AYAT[sr - 1] || 0)})`; }
      }
      const bottom = el('.mu-bar.bottom');
      if (bottom) bottom.hidden = !sel.length;
      const box = el('[data-sel]');
      if (box) box.innerHTML = !sel.length ? ''
        : `<button class="mu-btn" data-play aria-label="${A.playing ? 'إيقاف' : 'استماع'}">${ico(A.playing ? 'pause' : 'play')}</button>
           <span class="mu-selt">${sel[1]
             ? `المقطع: <b>${ayahName(sel[0])}</b> ← <b>${ayahName(sel[1])}</b>`
             : `<b>${ayahName(sel[0])}</b> · اختر آية أخرى لتحديد مقطع`}</span>
           <button class="mu-btn wide" data-clear>إلغاء</button>`;
    };

    /* ---------- التغطية ---------- */
    const hidden = () => [...view.querySelectorAll('.mu-w.hid')];
    const paintCover = () => {
      const bar = el('.mu-cover');
      if (!bar) return;
      bar.hidden = !cover;
      document.body.classList.toggle('mu-covered', !!cover);
      const b = el('.mu-bar [data-cover]');
      b.classList.toggle('on', !!cover);
      b.setAttribute('aria-pressed', !!cover);
      if (!cover) return;
      const left = hidden().length;
      el('[data-taps]').innerHTML = `<small><i>كلمات </i>كُشفت</small><b>${toAr(cover.taps)}</b>`;
      el('[data-show="word"]').disabled = el('[data-show="ayah"]').disabled = !left;
      const all = el('[data-show="all"]');
      all.textContent = left ? 'الكل' : 'غطِّ';
      all.setAttribute('aria-label', left ? 'الكل: كشف الوجه كله' : 'غطِّ: تغطية الوجه من جديد');
    };
    /* يُعاد نصّ الوجه وحده ملفوفاً أو غير ملفوف، ثم يُقاس: شريط التغطية يأخذ من طول الشاشة */
    const recover = on => {
      cover = on ? { seen: new Set(), taps: 0, cur: -1 } : null;
      const sh = el('.mu-sheet');
      if (sh) sh.innerHTML = sheet(rows, bsOk, cover?.seen);
      paintCover();
      paint();
      refit();
    };
    const show = list => {
      for (const n of list) {
        n.classList.remove('hid');
        cover.cur = Number(n.dataset.w);
        cover.seen.add(cover.cur);
      }
    };
    const reveal = what => {
      const hid = hidden();
      if (!hid.length) { if (what === 'all') recover(true); return; }
      /* التالية: ما بعد آخر كلمةٍ كُشفت، فمن بدأ من وسط الوجه مضى منه */
      const next = hid.find(n => Number(n.dataset.w) > cover.cur) || hid[0];
      const ayah = next.closest('.mu-ayah').dataset.a;
      if (what === 'word') cover.taps++;
      show(what === 'word' ? [next] : what === 'all' ? hid : hid.filter(n => n.closest('.mu-ayah').dataset.a === ayah));
      /* مكبَّراً قد يقع المكشوف خارج الشاشة */
      if (what !== 'all' && S.scale > 1) next.scrollIntoView({ block: 'nearest' });
      paintCover();
    };

    /* نصّ الوجه رموزٌ لا تُقرأ إلا بخطّه، فينطقها قارئ الشاشة حروفًا لا معنى لها: يُذكر له ما في الوجه، ويُدلّ على التلاوة */
    const spoken = () => {
      const a = ayat(rows);
      return a.length ? `الوجه ${toAr(page)}: من ${ayahName(a[0])} إلى ${ayahName(a.at(-1))}. لسماعه افتح «الاستماع» من الأدوات` : '';
    };
    const draw = async () => {
      const mine = ++turn, stale = () => dead || mine !== turn;
      /* ما كان مفتوحاً من الأوراق يبقى مفتوحاً إذا قُلب الوجه مع التلاوة */
      const open = ['[data-listen-sheet]', '[data-tools-sheet]'].filter(q => el(q) && !el(q).hidden);
      /* ويبقى التركيز على الأداة نفسها */
      const controls = () => [...view.querySelectorAll('.mu-keys, .mu-bar.top :is(a, button), [data-slide], .mu-cover button, .mu-pick :is(button, input, select)')];
      const held = controls().indexOf(document.activeElement);
      /* الأدوات تُرسم مرةً واحدة، ثم يحلّ الوجه وحده محلّ «يُفتح»، فلا تنقطع لمسةٌ عليها */
      const put = html => { const s = el('.mu-screen'); if (s) s.outerHTML = html; else view.insertAdjacentHTML('afterbegin', html); };
      view.innerHTML = `${keyIn()}<div class="mu-screen"><div class="mu-page busy"><p>يُفتح الوجه…</p></div></div>${bars()}`;
      open.forEach(q => { el(q).hidden = false; });
      paintCover();
      controls()[held]?.focus({ preventScroll: true });
      dress();
      declare(page);
      let data;
      try {
        data = await load();
      } catch (e) {
        if (stale()) return;
        put(`<div class="mu-screen"><div class="mu-err">${ico('alert')}
          <p>تعذّر فتح نص المصحف. افتح التطبيق مرة وأنت متصل بالإنترنت ليُحفظ على جهازك، ثم يعمل بعدها دون اتصال.</p>
          <button class="mu-btn" data-retry>إعادة المحاولة</button></div></div>`);
        dress();
        document.body.classList.remove('mu-hide');
        return;
      }
      if (stale()) return;
      meta = data[page] || {};
      rows = meta.l || [];
      /* البسملة بخط الوجه الأول: يُجلب معه إن كان في الوجه سورةٌ تبدأ */
      const starts = rows.some(r => r[0] === 'b');
      if (starts) declare(BSML_PAGE);
      const [ok, bs] = await Promise.all([fontReady(page), starts ? fontReady(BSML_PAGE) : false]);
      if (stale()) return;
      bsOk = bs;
      /* رموز الوجه لا تُقرأ إلا بخطّه، فإن لم يصل لم تُعرض: تظهر بغيره حروفاً ليست من المصحف */
      if (!ok) {
        put(`<div class="mu-screen"><div class="mu-err">${ico('alert')}
          <p>خط الوجه ${toAr(page)} لم يصل بعد؛ يحتاج اتصالاً مرة واحدة ثم يبقى على جهازك.</p>
          <button class="mu-btn" data-retry>إعادة المحاولة</button></div></div>`);
        dress();
        document.body.classList.remove('mu-hide');
        return paint();
      }
      put(`
        <div class="mu-screen">
          <div class="mu-meta"><span>الحزب ${toAr(meta.h || '')}</span></div>
          ${ok === 'plain' && S.tajweed ? `<p class="mu-note">${ico('info')} ألوان التجويد لهذا الوجه لم تصل بعد؛ يُعرض بالخط العادي.</p>` : ''}
          <div class="mu-page" style="--mu-scale:1">
            <div class="mu-sheet${page <= 2 ? ' opening' : ''}" role="img" aria-label="${spoken()}" style="font-family:${family(page)}">${sheet(rows, bs, cover?.seen)}</div>
          </div>
          <div class="mu-foot ${page % 2 ? 'right' : 'left'}">
            <div class="mu-badge">${badgeSvg(BAND)}<b>${toAr(page)}</b></div>
          </div>
        </div>`);
      dress();
      paintCover();
      paint();
      /* يُقاس الوجه أولاً وهو بحجمه، ثم يُطبَّق التكبير المحفوظ عليه */
      fit();
      zoom(S.scale);
      bsfit();
      release(page);
      document.fonts?.ready?.then(refit);
      setTimeout(refit, 400);
    };

    const LEAD = 2.05, LEAD_MAX = 2.42, FIT_MAX = 2.2;
    /* الوجه كاملاً في الشاشة: يُصغَّر الخط حتى يتّسع أعرضُ سطر عرضاً، ثم حتى يتّسع الوجه طولاً */
    const fit = () => {
      const box = view.querySelector('.mu-page');
      const sh = view.querySelector('.mu-sheet');
      if (!box || !sh || !sh.clientWidth) return;
      /* مكبَّراً تنعطف السطور، فقياسها لا يدل على مقاس الوجه: يبقى المقاس الذي ضُبط عليه */
      if (box.classList.contains('zoomed')) return;
      /* يُقاس أعرض سطرٍ على طبيعته بلا ضبط، ثم يُكبَّر الخط أو يُصغَّر حتى يملأ الشاشة */
      box.style.setProperty('--mu-fit', 1);
      sh.style.width = 'max-content';
      const natural = sh.getBoundingClientRect().width;
      /* السطر القصير في آخر السورة يُوسَّط كما طُبع، ولا تُباعَد كلماته ليملأ العرض */
      sh.classList.add('measure');
      const rg = document.createRange();
      const lens = [...sh.querySelectorAll('.mu-line')].map(n => { rg.selectNodeContents(n); return [n, rg.getBoundingClientRect().width]; });
      const usual = lens.map(x => x[1]).sort((x, y) => x - y)[lens.length >> 1];
      sh.classList.remove('measure');
      lens.forEach(([n, w]) => n.classList.toggle('short', w < usual * 0.8));
      const across = sh.parentElement.clientWidth - parseFloat(getComputedStyle(box).paddingLeft) * 2;
      sh.style.width = '';
      let f = natural ? Math.min(FIT_MAX, across / natural) : 1;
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
      /* على الشاشة العريضة يبقى الوجه بعرض سطره المطبوع، فلا تتباعد الكلمات */
      if (!natural) return;
      const wide = Math.min(across, Math.ceil(natural * f) + 2);
      sh.style.width = `${wide}px`;
      /* الحزب أعلاه ورقم الوجه أسفله عند حافتَي الوجه، لا عند حافتَي الشاشة */
      for (const n of view.querySelectorAll('.mu-meta, .mu-foot')) {
        n.style.width = `${Math.min(across, wide + 24)}px`;
        n.style.alignSelf = 'center';
      }
    };
    /* البسملة سطرٌ واحد لا ينعطف، فإن ضاق عنه العرض صُغِّرت حتى تتّسع */
    const bsfit = () => {
      view.querySelectorAll('.mu-bsml').forEach(n => {
        n.style.setProperty('--bs', 1);
        const room = n.clientWidth, w = n.scrollWidth;
        if (room && w > room) n.style.setProperty('--bs', (room / w).toFixed(3));
      });
    };
    const refit = () => { if (!dead) { fit(); bsfit(); } };
    addEventListener('resize', refit);
    document.fonts?.addEventListener?.('loadingdone', refit);

    /* التكبير بالقرص بإصبعين (التطبيق يمنع تكبير المتصفح نفسه، فنكبّر نحن)،
       والسحب أفقياً يقلّب الأوجه */
    const zoom = v => {
      const n = sized(v);
      S.scale = n;
      const box = view.querySelector('.mu-page');
      if (box) {
        box.style.setProperty('--mu-scale', n);
        /* مكبَّراً لا يتّسع الوجه للشاشة، فيُسحب بالإصبع في الجهتين بدل أن يُقَصّ */
        const was = box.classList.contains('zoomed');
        box.classList.toggle('zoomed', n > 1);
        /* كبّر أو صغّر، يبدأ الوجه من أوله: لا يبقى القارئ في وسط ما كان يقرؤه */
        box.scrollTop = 0;
        if (was && n === 1) fit();
        bsfit();
      }
    };
    const TOOLS = '.mu-bar, .mu-dock, .mu-pick, .mu-cover';
    let pinch = null, swipe = null;
    const span = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = e => {
      if (e.touches.length === 2 && !e.target.closest(TOOLS)) { pinch = { from: span(e.touches), scale: S.scale }; swipe = null; return; }
      /* السحب على الأدوات وأوراقها لا يقلّب الوجه. والمكبَّر تنعطف سطوره فلا يُسحب إلا طولًا،
         فيُقلَّب بالسحب عرضًا كغيره */
      if (e.touches.length === 1 && !e.target.closest(TOOLS))
        swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const onMove = e => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const now = span(e.touches);
      if (pinch.from > 10) zoom(pinch.scale * (now / pinch.from));
    };
    const onEnd = e => {
      if (pinch) {
        if (S.scale !== pinch.scale) {
          keep();
          if (typeof UI !== 'undefined') UI.toast(S.scale === 1 ? 'الوجه كاملاً' : `حجم الوجه ${toAr(Math.round(S.scale * 100))}٪`);
        }
        pinch = null;
        return;
      }
      if (!swipe || !e.changedTouches || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - swipe.x;
      const dy = e.changedTouches[0].clientY - swipe.y;
      swipe = null;
      /* الوجه التالي عن يسار القارئ، كما يُقلَّب المصحف: يُسحب إليه من اليسار إلى اليمين */
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(page + (dx > 0 ? 1 : -1));
    };
    const onCancel = () => { pinch = null; swipe = null; };
    view.addEventListener('touchstart', onStart, { passive: true });
    view.addEventListener('touchmove', onMove, { passive: false });
    view.addEventListener('touchend', onEnd);
    view.addEventListener('touchcancel', onCancel);

    const turnTo = p => {
      page = p;
      rows = [];
      /* الوجه الجديد يُغطّى من أوله، ويُعدّ له من جديد */
      if (cover) cover = { seen: new Set(), taps: 0, cur: -1 };
      history.replaceState(null, '', `#/mushaf/${page}`);
      draw();
    };
    /* الورقة المفتوحة: تأخذ التركيز عند فتحها، ويعود إلى زرّها عند إغلاقها */
    const sheetUp = () => [...view.querySelectorAll('.mu-pick')].find(n => !n.hidden);
    const openSheet = name => {
      const n = el(`[data-${name}-sheet]`);
      n.hidden = false;
      n.querySelector('[data-pick-close]').focus({ preventScroll: true });
    };
    const shut = () => {
      const n = sheetUp();
      if (!n) return;
      n.hidden = true;
      el('toolsSheet' in n.dataset ? '[data-tools]' : '[data-listen]')?.focus({ preventScroll: true });
    };
    const go = n => {
      const p = Math.max(1, Math.min(PAGES, n));
      shut();
      if (p === page) return;
      if (!document.activeElement?.matches('[data-slide]')) UI.announce(`الوجه ${toAr(p)}`); /* والشريط ينطق قيمته بنفسه */
      sel = [];
      rows = [];
      stop();
      turnTo(p);
    };

    /* شريط الانتقال: يُسحب الزرّ أو يُلمس أيّ موضعٍ من الشريط، فيظهر اسم السورة ورقم الوجه،
       ولا يُفتح الوجه إلا عند رفع الإصبع. وأوّل المصحف عن اليمين. */
    const THUMB = 18, INSET = 11; /* كما في mushaf.css */
    const slideTo = x => {
      const bar = el('[data-slide]');
      if (!bar) return;
      const b = bar.getBoundingClientRect(), pad = INSET + THUMB / 2;
      const f = Math.max(0, Math.min(1, (b.right - pad - (x - slide.grab)) / (b.width - pad * 2)));
      slide.page = 1 + Math.round(f * (PAGES - 1));
      showAt(slide.page, true);
    };
    const showAt = (p, tip) => {
      const bar = el('[data-slide]'), t = el('[data-tip]');
      if (!bar) return;
      bar.style.setProperty('--at', at(p));
      bar.setAttribute('aria-valuenow', p);
      bar.setAttribute('aria-valuetext', `الوجه ${toAr(p)}`);
      t.hidden = !tip;
      const m = pages?.[p];
      if (tip) t.innerHTML = `${m ? `<b>سورة ${surahName(m.s)}</b><span>الجزء ${toAr(m.j)}</span>` : ''}<span>الوجه ${toAr(p)}</span>`;
    };
    const slideOn = e => {
      byKeys = false;
      const bar = e.target.closest('[data-slide]');
      if (!bar || slide || (e.pointerType === 'mouse' && e.button)) return;
      const th = bar.querySelector('.mu-thumb').getBoundingClientRect(), mid = (th.left + th.right) / 2;
      /* من أمسك الزرّ نفسه لا يقفز تحت إصبعه */
      slide = { id: e.pointerId, page, grab: Math.abs(e.clientX - mid) <= 22 ? e.clientX - mid : 0 };
      try { bar.setPointerCapture(e.pointerId); } catch (_) {}
      bar.classList.add('held');
      slideTo(e.clientX);
    };
    const slideMove = e => { if (slide && e.pointerId === slide.id) slideTo(e.clientX); };
    const slideOff = e => {
      if (!slide || e.pointerId !== slide.id) return;
      const p = slide.page;
      slide = null;
      el('[data-slide]')?.classList.remove('held');
      if (e.type === 'pointercancel' || p === page) return showAt(page, false);
      go(p);
    };
    view.addEventListener('pointerdown', slideOn);
    view.addEventListener('pointermove', slideMove);
    view.addEventListener('pointerup', slideOff);
    view.addEventListener('pointercancel', slideOff);

    /* لوحة المفاتيح: السهم الأيسر للوجه التالي والأيمن للسابق، وEsc يغلق الورقة المفتوحة ثم يخفي الأدوات */
    const onKey = e => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const open = sheetUp();
      if (e.key === 'Tab') {
        byKeys = true;
        if (!open) return;
        /* لا يخرج التركيز من الورقة إلى ما تحتها */
        const f = [...open.querySelectorAll('button, input, select')].filter(n => n.offsetParent);
        const i = f.indexOf(document.activeElement), d = e.shiftKey ? -1 : 1;
        e.preventDefault();
        f[i < 0 ? 0 : (i + d + f.length) % f.length].focus();
        return;
      }
      if (e.key === 'Escape') {
        if (open) shut();
        else if (!document.body.classList.contains('mu-hide')) { document.body.classList.add('mu-hide'); el('[data-bars]').focus({ preventScroll: true }); }
        return calm(true);
      }
      if (open || slide || e.target.closest?.('input, select, textarea, [role="dialog"]')) return;
      const on = e.target.matches?.('[data-slide]');
      const to = e.key === 'ArrowLeft' || (on && e.key === 'ArrowUp') ? page + 1
        : e.key === 'ArrowRight' || (on && e.key === 'ArrowDown') ? page - 1
        : !on ? 0
        : e.key === 'PageUp' ? page + 20 : e.key === 'PageDown' ? page - 20
        : e.key === 'Home' ? 1 : e.key === 'End' ? PAGES : 0;
      if (!to && !(on && /^(Arrow|Page)/.test(e.key))) return;
      e.preventDefault();
      go(to);
    };
    document.addEventListener('keydown', onKey);

    /* تغيّر المدى والتلاوة قائمة: يسري على ما بقي منها، ولا يُستأنف المدى القديم */
    const rescope = () => {
      if (!A.key) return;
      const list = chosen(), i = list.indexOf(A.key);
      if (i >= 0) Object.assign(A, { list, i });
      else if (A.playing) play(list, S.each, S.rounds);
      else stop();
    };

    watch = () => { if (!dead) paint(); };

    view.onclick = e => {
      if (e.target.closest('[data-bars]')) {
        document.body.classList.remove('mu-hide');
        el('.mu-back').focus({ preventScroll: true });
        return calm(true);
      }
      /* الكلمة المغطّاة تُكشف بلمسها، ولو كانت التلاوة جارية */
      const w = e.target.closest('.mu-w.hid');
      if (w) { cover.taps++; show([w]); return paintCover(); }
      /* التلاوة جارية والأدوات مخفية: اللمسة تُظهرها ولا تختار آيةً أخرى */
      if (A.playing && document.body.classList.contains('mu-hide') && !e.target.closest(TOOLS)) {
        document.body.classList.remove('mu-hide');
        return calm(true);
      }
      tap(e);
      calm(true);
    };
    const tap = e => {
      if (e.target.closest('[data-tj]')) { S.tajweed = !S.tajweed; keep(); return draw(); }
      if (e.target.closest('[data-cover]')) {
        sel = [];
        stop();
        recover(!cover);
        return;
      }
      const sw = e.target.closest('[data-show]');
      if (sw) return reveal(sw.dataset.show);
      /* الورقتان: المظهر، والتلاوة والانتقال */
      if (e.target.closest('[data-tools]')) return openSheet('tools');
      if (e.target.closest('[data-listen]')) { openSheet('listen'); return paint(); }
      const st = e.target.closest('[data-step]');
      if (st) {
        const d = Number(st.dataset.step);
        if (!A.list.length) play(chosen(), S.each, S.rounds);
        else { A.i = Math.max(0, Math.min(A.list.length - 1, A.i + d)); current(); }
        return;
      }
      if (e.target.closest('[data-pick-close]') || e.target.matches('.mu-pick')) {
        shut();
        return;
      }
      const pr = e.target.closest('[data-paper]');
      if (pr) {
        S.paper = pr.dataset.paper;
        keep();
        dress();
        view.querySelectorAll('[data-paper]').forEach(o => { const on = o.dataset.paper === S.paper; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on); });
        return;
      }
      if (e.target.closest('[data-retry]')) return draw();
      if (e.target.closest('[data-clear]')) { sel = []; stop(); return paint(); }
      if (e.target.closest('[data-play]')) {
        if (A.playing) return pause();
        if (resume()) return;
        return play(chosen(), S.each, sel[1] || e.target.closest('[data-listen-sheet]') ? S.rounds : 1);
      }
      /* والوجه مغطّى لا تُختار الآيات: اللمسة على المكشوف كاللمسة على الورق */
      const a = !cover && e.target.closest('.mu-ayah');
      if (a) {
        const k = a.dataset.a;
        if (!sel.length || sel[1]) sel = [k];
        else if (sel[0] === k) sel = [];
        else sel = [sel[0], k];
        /* اختيار آية يُظهر الأدوات، ففيها التلاوة والتكرار واسم المختار */
        document.body.classList.remove('mu-hide');
        paint();
        if (sel.length === 1) {
          /* تبدأ التلاوة من الآية الملموسة، ولو كان المدى «من–إلى» يبدأ من غيرها */
          const list = chosen(), i = list.indexOf(k);
          if (i >= 0) play(list, S.each, 1, i);
          else play(ayat(rows).slice(order(k)), S.each, 1);
        }
        else if (sel.length === 2) play(chosen(), S.each, S.rounds);
        else stop();
        return;
      }
      /* لمسة على الوجه نفسه: تُظهر الأدوات أو تخفيها */
      if (!e.target.closest(TOOLS)) document.body.classList.toggle('mu-hide');
    };

    view.onchange = e => {
      const t = e.target;
      if (t.matches('[data-reciter]')) { S.reciter = t.value; keep(); if (A.key) { Object.assign(A, { src: 0, tried: false }); sound(A.playing || A.err); } return; }
      if (t.matches('[data-rate]')) { S.rate = Number(t.value); keep(); audio.playbackRate = audio.defaultPlaybackRate = S.rate; return; }
      if (t.matches('[data-rep]')) {
        S[t.dataset.rep] = Number(t.value); keep();
        if (A.list.length) A[t.dataset.rep] = S[t.dataset.rep];
        return paint();
      }
      if (t.matches('[data-scope]')) {
        S.scope = t.value; keep();
        const r = el('[data-range]'); if (r) r.hidden = S.scope !== 'range';
        rescope();
        return paint();
      }
      if (t.matches('[data-from]') || t.matches('[data-to]')) {
        const sr = surahHere(), max = AYAT[sr - 1] || 1;
        const v = Math.max(1, Math.min(max, parseNum(t.value) || 1));
        const isFrom = t.matches('[data-from]');
        S[isFrom ? 'from' : 'to'] = v;
        t.value = toAr(v);
        /* لا تسبق آخرُ المدى أوّلَه */
        if (S.to && S.from > S.to) {
          S[isFrom ? 'to' : 'from'] = v;
          el(isFrom ? '[data-to]' : '[data-from]').value = toAr(v);
        }
        keep();
        rescope();
        return;
      }
    };

    view.onsubmit = e => {
      const f = e.target.closest('[data-jump]');
      if (!f) return;
      e.preventDefault();
      const v = parseNum(f.querySelector('input').value);
      f.querySelector('input').blur();
      if (Number.isFinite(v)) go(v);
      else f.querySelector('input').value = toAr(page);
    };

    draw();
    return {
      destroy() {
        dead = true;
        clearTimeout(rest);
        watch = null;
        stop();
        document.removeEventListener('keydown', onKey);
        view.removeEventListener('pointerdown', slideOn);
        view.removeEventListener('pointermove', slideMove);
        view.removeEventListener('pointerup', slideOff);
        view.removeEventListener('pointercancel', slideOff);
        document.body.classList.remove('mu-read', 'mu-hide', 'mu-covered');
        document.body.style.background = '';
        removeEventListener('resize', refit);
        document.fonts?.removeEventListener?.('loadingdone', refit);
        view.removeEventListener('touchstart', onStart);
        view.removeEventListener('touchmove', onMove);
        view.removeEventListener('touchend', onEnd);
        view.removeEventListener('touchcancel', onCancel);
        view.onclick = view.onchange = view.onsubmit = null;
      },
    };
  }

  /* في تلاوةٍ أو تسميع: لا تُحدَّث الصفحة تحته (index.html) */
  const busy = () => A.playing || document.body.classList.contains('mu-covered');
  return { render, stop, busy, PAGES };
})();
