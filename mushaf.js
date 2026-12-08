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
  /* الحصري المجوّد آيةً آية؛ والثاني احتياط إن تعذّر الأول */
  const AUDIO = [
    (s, a) => `https://mirrors.quranicaudio.com/everyayah/Husary_128kbps_Mujawwad/${pad(s)}${pad(a)}.mp3`,
    (s, a) => `https://everyayah.com/data/Husary_128kbps_Mujawwad/${pad(s)}${pad(a)}.mp3`,
  ];
  const RECITER = 'الحصري — مجوّد';
  const pad = n => String(n).padStart(3, '0');
  const parseNum = v => parseInt(String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10);
  /* الجزء بالترتيب العربي: «الجزء الأول» … «الجزء الثلاثون» */
  const ORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
    'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر',
    'التاسع عشر', 'العشرون', 'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون',
    'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون'];

  const KEY = 'hufiz-mushaf';
  /* يُقرأ المحفوظ عند أول فتح، لا عند تحميل الملف (فهو يسبق السكربت الرئيسي) */
  const S = { tajweed: true, scale: 1, each: 3, rounds: 3 };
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
    audio.src = AUDIO[A.src](s, a);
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
    if (A.key && A.src + 1 < AUDIO.length) { A.src++; return sound(); }
    A.playing = false;
    tell();
  });
  audio.addEventListener('play', () => { A.playing = true; tell(); });
  audio.addEventListener('pause', () => { A.playing = false; tell(); });

  /* ---------- الزخرفة ---------- */
  /* بند اسم السورة: إطار أخضر بزهرات على طرفيه ولوحة في وسطه، كبنود المصحف */
  const BAND = `<svg viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true">
    <defs><pattern id="mu-flo" width="24" height="40" patternUnits="userSpaceOnUse">
      <path d="M12 6c3 4 3 8 0 11-3-3-3-7 0-11M12 34c3-4 3-8 0-11-3 3-3 7 0 11
               M2 20c4-3 8-3 11 0-3 3-7 3-11 0M22 20c-4-3-8-3-11 0 3 3 7 3 11 0"
            fill="#2f8a66" stroke="#d8c79a" stroke-width=".7"/>
      <circle cx="12" cy="20" r="3.1" fill="#e9c6d2" stroke="#14432f" stroke-width=".8"/>
      <circle cx="12" cy="20" r="1" fill="#14432f"/>
    </pattern></defs>
    <rect x="1" y="1" width="298" height="38" fill="#1f6b4f" stroke="#14432f" stroke-width="2"/>
    <rect x="4" y="4" width="292" height="32" fill="url(#mu-flo)" opacity=".9"/>
    <rect x="72" y="3.5" width="156" height="33" rx="6" fill="#fdf6e3" stroke="#14432f" stroke-width="1.4"/>
    <path d="M72 20q-7-8.5-15-8.5 8 0 15-8.5M228 20q7-8.5 15-8.5-8 0-15-8.5M72 20q-7 8.5-15 8.5 8 0 15 8.5M228 20q7 8.5 15 8.5-8 0-15 8.5"
      fill="none" stroke="#fdf6e3" stroke-width="1.4" opacity=".95"/>
  </svg>`;
  /* إطار رقم الوجه */
  const BADGE = `<svg viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true">
    <rect x="1.5" y="1.5" width="117" height="31" rx="5" fill="#fdf6e3" stroke="#1f6b4f" stroke-width="1.6"/>
    <rect x="5" y="5" width="110" height="24" rx="3" fill="none" stroke="#d8c79a" stroke-width="1"/>
    <g fill="#1f6b4f"><circle cx="100" cy="17" r="6" opacity=".9"/><circle cx="100" cy="17" r="2.2" fill="#e9c6d2"/>
      <circle cx="112" cy="17" r="3.4" opacity=".75"/><circle cx="20" cy="17" r="6" opacity=".9"/>
      <circle cx="20" cy="17" r="2.2" fill="#e9c6d2"/><circle cx="8" cy="17" r="3.4" opacity=".75"/></g>
  </svg>`;

  /* ---------- الرسم ---------- */
  const surahName = n => (typeof Plan !== 'undefined' && Plan.surahName ? Plan.surahName(n) : '');
  const ico = n => (typeof Shell !== 'undefined' ? Shell.icon(n) : '');
  const ayat = rows => [...new Set(rows.filter(r => r[0] === 't').flatMap(r => r[1].map(x => x[0])))];
  const ayahName = k => { const [s, a] = k.split(':'); return `${surahName(+s)} ${toAr(a)}`; };

  const sheet = rows => rows.map(r => {
    if (r[0] === 's') return `<div class="mu-band">${BAND}<span>سورة ${surahName(r[1])}</span></div>`;
    if (r[0] === 'b') return `<div class="mu-bsml">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</div>`;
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
    const chosen = () => {
      const all = ayat(rows);
      if (!sel.length) return all;
      if (!sel[1]) return [sel[0]];
      const a = order(sel[0]), b = order(sel[1]);
      return all.slice(Math.min(a, b), Math.max(a, b) + 1);
    };

    const bars = () => `
      <div class="mu-bar top">
        <a class="mu-btn" href="#/plan/today" aria-label="رجوع إلى خطة اليوم">${ico('chev')}</a>
        <span class="mu-name">الوجه ${toAr(page)}</span>
        <button class="mu-btn${S.tajweed ? ' on' : ''}" data-tj aria-pressed="${S.tajweed}" aria-label="ألوان التجويد">${ico('pen')}</button>
        <button class="mu-btn" data-z="-1" aria-label="تصغير">أ−</button>
        <button class="mu-btn" data-z="1" aria-label="تكبير">أ+</button>
      </div>
      <div class="mu-bar bottom">
        <button class="mu-btn mu-prev" data-go="-1" aria-label="الوجه السابق" ${page <= 1 ? 'disabled' : ''}>${ico('chev')}</button>
        <form class="mu-jump" data-jump><input type="text" inputmode="numeric" value="${toAr(page)}" aria-label="رقم الوجه"></form>
        <button class="mu-btn" data-go="1" aria-label="الوجه التالي" ${page >= PAGES ? 'disabled' : ''}>${ico('chev')}</button>
        <button class="mu-btn wide" data-play>${ico(A.playing ? 'pause' : 'play')}<span>استمع</span></button>
        <div class="mu-reps">
          <span class="mu-rep">تكرار الآية
            <span class="mu-step"><button data-rep="each" data-d="-1" aria-label="إنقاص">−</button><b data-v="each">${toAr(S.each)}</b><button data-rep="each" data-d="1" aria-label="زيادة">+</button></span></span>
          <span class="mu-rep">إعادة المقطع
            <span class="mu-step"><button data-rep="rounds" data-d="-1" aria-label="إنقاص">−</button><b data-v="rounds">${toAr(S.rounds)}</b><button data-rep="rounds" data-d="1" aria-label="زيادة">+</button></span></span>
          <span class="mu-rep">${RECITER}</span>
        </div>
        <div class="mu-sel" data-sel></div>
      </div>`;

    const paint = () => {
      view.querySelectorAll('.mu-ayah').forEach(n => {
        n.classList.toggle('now', n.dataset.a === A.key);
        n.classList.toggle('sel', inSel(n.dataset.a));
      });
      const b = el('[data-play]');
      if (b) b.innerHTML = `${ico(A.playing ? 'pause' : 'play')}<span>${A.playing ? 'إيقاف' : sel[1] ? 'المقطع' : sel.length ? 'الآية' : 'استمع'}</span>`;
      const box = el('[data-sel]');
      if (box) box.innerHTML = !sel.length ? ''
        : sel[1] ? `المقطع: <b>${ayahName(sel[0])}</b> ← <b>${ayahName(sel[1])}</b> <button class="mu-btn wide" data-clear>إلغاء</button>`
          : `<b>${ayahName(sel[0])}</b> · اختر آية أخرى لتحديد مقطع <button class="mu-btn wide" data-clear>إلغاء</button>`;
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
      const names = [...new Set(rows.filter(r => r[0] === 't').flatMap(r => r[1].map(x => surahName(+x[0].split(':')[0]))))];
      view.innerHTML = `
        <div class="mu-screen">
          <div class="mu-meta"><span>${names.join(' · ')}</span><span>الجزء ${ORD[meta.j] || toAr(meta.j || '')}، الحزب ${toAr(meta.h || '')}</span></div>
          ${ok ? '' : `<p class="mu-note">${ico('alert')} خط هذا الوجه لم يصل بعد؛ يحتاج اتصالاً مرة واحدة ثم يبقى على جهازك.</p>`}
          ${ok === 'plain' && S.tajweed ? `<p class="mu-note">${ico('info')} ألوان التجويد لهذا الوجه لم تصل بعد؛ يُعرض بالخط العادي.</p>` : ''}
          <div class="mu-page" style="--mu-scale:${S.scale}">
            <div class="mu-sheet" style="font-family:${family(page)}">${sheet(rows)}</div>
          </div>
          <div class="mu-badge">${BADGE}<b>${toAr(page)}</b></div>
        </div>
        ${bars()}`;
      paint();
      fit();
      document.fonts?.ready?.then(refit);
      setTimeout(refit, 400);
    };

    /* الوجه كاملاً في الشاشة: يُصغَّر الخط حتى يتّسع أعرضُ سطر عرضاً، ثم حتى يتّسع الوجه طولاً */
    const fit = () => {
      const box = view.querySelector('.mu-page');
      const sh = view.querySelector('.mu-sheet');
      if (!box || !sh || !sh.clientWidth) return;
      box.style.setProperty('--mu-fit', 1);
      let widest = 0;
      for (const l of sh.querySelectorAll('.mu-line')) widest = Math.max(widest, l.scrollWidth);
      let f = widest ? Math.min(1, sh.clientWidth / widest) : 1;
      box.style.setProperty('--mu-fit', f.toFixed(4));
      const room = box.clientHeight;
      if (!room) return;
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
    const zoom = v => {
      S.scale = Math.round(Math.max(0.8, Math.min(3, v)) * 100) / 100;
      view.querySelector('.mu-page')?.style.setProperty('--mu-scale', S.scale);
    };
    let pinch = null, swipe = null;
    const span = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = e => {
      if (e.touches.length === 2) { pinch = { from: span(e.touches), scale: S.scale }; swipe = null; return; }
      if (e.touches.length === 1 && !e.target.closest('.mu-bar')) swipe = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const onMove = e => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const now = span(e.touches);
      if (pinch.from > 10) zoom(pinch.scale * (now / pinch.from));
    };
    const onEnd = e => {
      if (pinch) { pinch = null; keep(); return; }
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
      const z = e.target.closest('[data-z]');
      if (z) { zoom(S.scale + Number(z.dataset.z) * 0.12); keep(); return; }
      if (e.target.closest('[data-tj]')) { S.tajweed = !S.tajweed; keep(); return draw(); }
      const g = e.target.closest('[data-go]');
      if (g) return go(page + Number(g.dataset.go));
      if (e.target.closest('[data-retry]')) return draw();
      const r = e.target.closest('[data-rep]');
      if (r) {
        const k = r.dataset.rep;
        S[k] = Math.max(1, Math.min(20, S[k] + Number(r.dataset.d)));
        keep();
        el(`[data-v="${k}"]`).textContent = toAr(S[k]);
        return;
      }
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
        if (sel.length === 1) play([sel[0]], S.each, 1);
        else if (sel.length === 2) play(chosen(), S.each, S.rounds);
        else stop();
        return;
      }
      /* لمسة على الوجه نفسه: تُظهر الأدوات أو تخفيها */
      if (!e.target.closest('.mu-bar')) document.body.classList.toggle('mu-hide');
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
