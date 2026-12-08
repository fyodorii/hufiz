/* =====================================================================
   المصحف: وجه كامل من مصحف المدينة كما طُبع — خط المجمع لكل صفحة، وسطورُه
   كسطور المصحف نفسها، وألوان التجويد، والتلاوة بصوت الشيخ محمود خليل الحصري
   (مجوّد) آيةً آية، مع تكرار الآية أو المقطع للحفظ.

   البيانات: data/mushaf.json — رموز حروف كل سطر، مولَّدة بـ scripts/mushaf.mjs.
   الخطوط: خط لكل صفحة يُجلب عند فتحها أول مرة ويبقى في ذاكرة المتصفح، فلا
   يُنزَّل إلا ما تقرؤه. والصوت كذلك آيةً آية.
   يُحمَّل بعد السكربت الرئيسي في index.html، ويستعمل store و toAr و Shell و Plan.
   ===================================================================== */
const Mushaf = (() => {
  'use strict';
  const PAGES = 604;
  const DATA = 'data/mushaf.json';
  /* خط الصفحة من مجمع الملك فهد عبر quran.com: ٢ عادي، و٤ ملوَّن بالتجويد */
  const FONT2 = p => `https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p${p}.woff2`;
  const FONT4 = p => `https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p${p}.woff2`;
  /* الحصري المجوّد آيةً آية؛ والثاني احتياط إن تعذّر الأول */
  const AUDIO = [
    (s, a) => `https://mirrors.quranicaudio.com/everyayah/Husary_128kbps_Mujawwad/${pad(s)}${pad(a)}.mp3`,
    (s, a) => `https://everyayah.com/data/Husary_128kbps_Mujawwad/${pad(s)}${pad(a)}.mp3`,
  ];
  const RECITER = 'محمود خليل الحصري — مجوّد';
  const pad = n => String(n).padStart(3, '0');
  const parseNum = v => parseInt(String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10);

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

  /* ---------- خطوط الصفحات ---------- */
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
  /* 'colour' وصل الخط الملوّن · 'plain' وصل العادي وحده · false لم يصل شيء */
  async function fontReady(p) {
    const got = async (fam) => {
      try { return (await document.fonts.load(`32px ${fam}`, 'ﱁ')).length > 0; } catch (e) { return false; }
    };
    if (S.tajweed && (await got(`qcf4-p${p}`))) return 'colour';
    return (await got(`qcf2-p${p}`)) ? 'plain' : false;
  }

  /* ---------- التلاوة ---------- */
  const audio = new Audio();
  audio.preload = 'auto';
  /* عنصر الصوت في الصفحة، ليظهر في أدوات المتصفح ويعمل على كل الأجهزة */
  audio.hidden = true;
  addEventListener('DOMContentLoaded', () => document.body.append(audio), { once: true });
  /* list: الآيات بالترتيب · each: تكرار كل آية · rounds: إعادة المقطع كله */
  const A = { list: [], i: 0, each: 1, rounds: 1, done: 0, key: '', playing: false, src: 0 };
  let watch = null; /* الشاشة المفتوحة تُحدَّث عند كل تغيّر */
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
    /* العنوان الأول لم يعمل: نجرّب الاحتياطي مرة واحدة لكل آية */
    if (A.key && A.src + 1 < AUDIO.length) { A.src++; return sound(); }
    A.playing = false;
    tell();
  });
  audio.addEventListener('play', () => { A.playing = true; tell(); });
  audio.addEventListener('pause', () => { A.playing = false; tell(); });

  /* ---------- الرسم ---------- */
  const surahName = n => (typeof Plan !== 'undefined' && Plan.surahName ? Plan.surahName(n) : '');
  const ico = n => (typeof Shell !== 'undefined' ? Shell.icon(n) : '');
  const ayat = rows => [...new Set(rows.filter(r => r[0] === 't').flatMap(r => r[1].map(x => x[0])))];
  const ayahName = k => { const [s, a] = k.split(':'); return `${surahName(+s)} ${toAr(a)}`; };

  const sheet = rows => rows.map(r => {
    if (r[0] === 's') return `<div class="mu-band"><span>سورة ${surahName(r[1])}</span></div>`;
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
    let rows = [], sel = [];
    const el = s => view.querySelector(s);

    const top = head => `
      <div class="mu-top">
        <a class="icon-btn" href="#/plan/today" aria-label="رجوع إلى خطة اليوم">${ico('chev')}</a>
        <div class="mu-title"><b>الوجه ${toAr(page)}</b><small>${head || ''}</small></div>
        <div class="mu-tools">
          <button class="icon-btn${S.tajweed ? ' on' : ''}" data-tj aria-pressed="${S.tajweed}" title="ألوان التجويد" aria-label="ألوان التجويد">${ico('pen')}</button>
          <button class="icon-btn" data-z="-1" aria-label="تصغير الخط">أ−</button>
          <button class="icon-btn" data-z="1" aria-label="تكبير الخط">أ+</button>
        </div>
      </div>`;

    const bar = () => `
      <section class="card mu-bar">
        <div class="mu-bar-top">
          <span class="mu-rec">${ico('listen')}<span><b>التلاوة</b><small>${RECITER}</small></span></span>
          <button class="btn primary" data-play>${ico(A.playing ? 'pause' : 'play')}<span data-playt>${A.playing ? 'إيقاف' : 'استمع للوجه'}</span></button>
        </div>
        <div class="mu-reps">
          <div class="mu-rep"><span>تكرار كل آية</span>
            <span class="mu-step"><button data-rep="each" data-d="-1" aria-label="إنقاص">−</button><b data-v="each">${toAr(S.each)}</b><button data-rep="each" data-d="1" aria-label="زيادة">+</button></span></div>
          <div class="mu-rep"><span>إعادة المقطع</span>
            <span class="mu-step"><button data-rep="rounds" data-d="-1" aria-label="إنقاص">−</button><b data-v="rounds">${toAr(S.rounds)}</b><button data-rep="rounds" data-d="1" aria-label="زيادة">+</button></span></div>
        </div>
        <div class="mu-sel" data-sel></div>
        <p class="mu-hint">${ico('info')} اضغط آيةً لتسمعها مكرَّرة، واضغط آيةً ثانية لتحدّد مقطعاً من الأولى إليها يُعاد كاملاً.</p>
      </section>`;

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

    const paint = () => {
      view.querySelectorAll('.mu-ayah').forEach(n => {
        n.classList.toggle('now', n.dataset.a === A.key);
        n.classList.toggle('sel', inSel(n.dataset.a));
      });
      const b = el('[data-play]');
      if (b) {
        b.innerHTML = `${ico(A.playing ? 'pause' : 'play')}<span data-playt>${A.playing ? 'إيقاف' : sel[1] ? 'استمع للمقطع' : sel.length ? 'استمع للآية' : 'استمع للوجه'}</span>`;
        b.classList.toggle('on', A.playing);
      }
      const box = el('[data-sel]');
      if (box) box.innerHTML = !sel.length ? ''
        : `<span class="mu-chip">${ico('link')} ${sel[1] ? `المقطع: ${ayahName(sel[0])} ← ${ayahName(sel[1])}` : `${ayahName(sel[0])} · اختر آية أخرى لتحديد مقطع`}</span>
           <button class="btn outline sm" data-clear>إلغاء</button>`;
    };

    const draw = async () => {
      view.innerHTML = `<div class="wrap mu-wrap">${top('')}<div class="mu-page busy"><p>يُفتح الوجه…</p></div></div>`;
      declare(page);
      let data;
      try {
        data = await load();
      } catch (e) {
        view.innerHTML = `<div class="wrap mu-wrap">${top('')}
          <div class="card mu-err">${ico('alert')}<p>تعذّر فتح نص المصحف. افتح التطبيق مرة وأنت متصل بالإنترنت ليُحفظ على جهازك، ثم يعمل بعدها دون اتصال.</p>
          <button class="btn primary" data-retry>إعادة المحاولة</button></div></div>`;
        return;
      }
      if (!view.isConnected) return;
      rows = data[page] || [];
      const ok = await fontReady(page);
      if (!view.isConnected) return;
      const names = [...new Set(rows.filter(r => r[0] === 't').flatMap(r => r[1].map(x => surahName(+x[0].split(':')[0]))))];
      view.innerHTML = `<div class="wrap mu-wrap">
        ${top(names.join(' · '))}
        ${ok ? '' : `<p class="mu-note">${ico('alert')} خط هذا الوجه لم يصل بعد؛ يحتاج اتصالاً مرة واحدة ثم يبقى على جهازك.</p>`}
        ${ok === 'plain' && S.tajweed ? `<p class="mu-note">${ico('info')} ألوان التجويد لهذا الوجه لم تصل بعد؛ يُعرض بالخط العادي.</p>` : ''}
        <div class="mu-page" style="--mu-scale:${S.scale}">
          <div class="mu-sheet" style="font-family:${family(page)}">${sheet(rows)}</div>
          <div class="mu-foot">${toAr(page)}</div>
        </div>
        <div class="mu-nav">
          <button class="btn outline" data-go="-1" ${page <= 1 ? 'disabled' : ''}>${ico('chev')} السابق</button>
          <form class="mu-jump" data-jump><input type="text" inputmode="numeric" value="${toAr(page)}" aria-label="رقم الوجه"><button class="btn outline" type="submit">اذهب</button></form>
          <button class="btn outline" data-go="1" ${page >= PAGES ? 'disabled' : ''}>التالي ${ico('chev')}</button>
        </div>
        ${bar()}
      </div>`;
      paint();
      fit();
      /* ومرة بعد استقرار الخطوط، فمقاسات الحروف تتغيّر عند وصول خط الوجه */
      document.fonts?.ready?.then(refit);
      setTimeout(refit, 400);
    };

    /* الوجه كاملاً في الشاشة: يُصغَّر الخط حتى يتّسع أعرضُ سطر في عرض الوجه (وإلا انكسر السطر
       وركب على ما تحته)، ثم حتى يتّسع طول الوجه في الشاشة. والتكبير فوق ذلك بيد القارئ. */
    const fit = () => {
      const box = view.querySelector('.mu-page');
      const sh = view.querySelector('.mu-sheet');
      if (!box || !sh || !sh.clientWidth) return;
      box.style.setProperty('--mu-fit', 1);
      /* العرض: أعرض سطر (السطر لا ينكسر، فعرضه الحقيقي scrollWidth) */
      let widest = 0;
      for (const l of sh.querySelectorAll('.mu-line')) widest = Math.max(widest, l.scrollWidth);
      let f = widest ? Math.min(1, sh.clientWidth / widest) : 1;
      box.style.setProperty('--mu-fit', f.toFixed(4));
      /* الطول: هوامش الوجه لا تصغر مع الخط، فنقيس مرتين ليستقرّ المقاس */
      const bar = document.querySelector('.tabbar');
      const under = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().height : 0;
      const room = innerHeight - box.getBoundingClientRect().top - under - 16;
      if (room < 160) return;
      for (let i = 0; i < 2; i++) {
        const h = box.getBoundingClientRect().height;
        if (h <= room) break;
        f = Math.max(0.3, f * (room / h));
        box.style.setProperty('--mu-fit', f.toFixed(4));
      }
    };
    /* التكبير باليد: القرص بإصبعين على الوجه (shell.js يمنع تكبير المتصفح نفسه، فنكبّر نحن) */
    const zoom = v => {
      /* أصغر مقاس هو الوجه كاملاً في الشاشة، فلا نصغّر دونه إلا قليلاً */
      S.scale = Math.round(Math.max(0.8, Math.min(3, v)) * 100) / 100;
      view.querySelector('.mu-page')?.style.setProperty('--mu-scale', S.scale);
    };
    let pinch = null;
    const span = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = e => {
      if (e.touches.length !== 2 || !e.target.closest('.mu-page')) return;
      pinch = { from: span(e.touches), scale: S.scale };
    };
    const onMove = e => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const now = span(e.touches);
      if (pinch.from > 10) zoom(pinch.scale * (now / pinch.from));
    };
    const onEnd = () => {
      if (!pinch) return;
      pinch = null;
      keep();
    };
    view.addEventListener('touchstart', onStart, { passive: true });
    view.addEventListener('touchmove', onMove, { passive: false });
    view.addEventListener('touchend', onEnd);
    view.addEventListener('touchcancel', onEnd);

    /* الخط يصل بعد الرسم أحياناً فتتغيّر مقاسات السطور، فيُعاد الضبط حينئذ */
    const refit = () => { if (view.isConnected) fit(); };
    addEventListener('resize', refit);
    document.fonts?.addEventListener?.('loadingdone', refit);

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
      if (z) {
        zoom(S.scale + Number(z.dataset.z) * 0.12);
        keep();
        return;
      }
      if (e.target.closest('[data-tj]')) {
        S.tajweed = !S.tajweed;
        keep();
        return draw();
      }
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
        paint();
        if (sel.length === 1) play([sel[0]], S.each, 1);
        else if (sel.length === 2) play(chosen(), S.each, S.rounds);
        else stop();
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
        removeEventListener('resize', refit);
        document.fonts?.removeEventListener?.('loadingdone', refit);
        view.removeEventListener('touchstart', onStart);
        view.removeEventListener('touchmove', onMove);
        view.removeEventListener('touchend', onEnd);
        view.removeEventListener('touchcancel', onEnd);
        view.onclick = view.onsubmit = null;
      },
    };
  }

  return { render, stop, PAGES };
})();
