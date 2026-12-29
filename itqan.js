/* =====================================================================
   منهجية ٩-٣٠ للحفظ والإتقان (عبدالله عنتر — itqan930.com)
   صفحةٌ مستقلّة: #/itqan المنهجية، و#/itqan/sheet ورقة المتابعة، و#/itqan/log سجل
   المتابعة: ما كُرِّر في كل يوم. والسجل إضافةٌ من التطبيق ليست من الملف.
   النصّ من ملف المنهجية كما كتبه صاحبها، والورقة تفاعلية: دوائرها تُلمس
   ويُحفظ تقدّم كل صفحة وحدها في 'hufiz-itqan' (يدخل في النسخة الاحتياطية).
   يُحمَّل قبل السكربت الرئيسي، فلا يمسّ store ولا toAr إلا عند الفتح.
   ===================================================================== */
const Itqan = (() => {
  'use strict';
  const PAGES = 604, KEY = 'hufiz-itqan', SITE = 'https://itqan930.com';
  const HIFZ = [
    { name: 'الاستماع', hint: 'والعين تتبع', do: 'استمع إلى الصفحة كاملة من قارئ متقن مجوِّد، وعينك تتبع الكلمات حرفًا حرفًا. لا تحاول الحفظ في هذه المرحلة.' },
    { name: 'القراءة', hint: 'بصوت مسموع', do: 'اقرأ الصفحة بنفسك بصوت مسموع وبتركيز.' },
    { name: 'التسميع', hint: 'والمصحف قريب', do: 'سمّع الصفحة من حفظك والمصحف قريب منك. إذا شككت في موضع فانظر ثم أغلق وأكمل.' },
  ];
  const SALAH = ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'];
  const PER = { h: 3, i: 6 };
  const LINKS = [['إنستقرام', 'https://www.instagram.com/a.antar2/'], ['يوتيوب', 'https://www.youtube.com/@antar1'],
    ['تيك توك', 'https://www.tiktok.com/@a_antar'], ['سناب شات', 'https://snapchat.com/t/NiFTiNxc'], ['تيليقرام', 'https://t.me/antar_channel']];

  const ico = n => Shell.icon(n);
  const out = (href, text, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  const sum = a => a.reduce((x, y) => x + y, 0);
  const total = e => sum(e.h) + sum(e.i), ALL = 39;
  const num = v => parseInt(String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), 10);

  /* ---------- المحفوظ ---------- */
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  const blank = () => ({ d: today(), h: [0, 0, 0], i: [0, 0, 0, 0, 0] });
  const okPage = v => { const n = num(v); return n >= 1 && n <= PAGES ? n : 0; };
  const counts = (a, len, max) => Array.from({ length: len }, (_, k) => Math.max(0, Math.min(max, Math.trunc(Number(a?.[k])) || 0)));
  const okDate = v => /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v));
  /* السجل: log[اليوم][الصفحة] = { h, i, f } ما زيد من تكراراتٍ في ذلك اليوم، وf اكتمال الصفحة فيه */
  const readLog = raw => {
    const log = {};
    for (const [d, day] of Object.entries(raw || {})) {
      if (!okDate(d)) continue;
      for (const [k, v] of Object.entries(day || {})) {
        const p = okPage(k); if (!p || !v) continue;
        const r = { h: counts(v.h, 3, 99), i: counts(v.i, 5, 99) };
        if (v.f) r.f = 1;
        if (sum(r.h) + sum(r.i)) (log[d] ||= {})[p] = r;
      }
    }
    return log;
  };
  /* يُقرأ من المحفوظ كل مرة ويُصلح ما فسد منه، فقد يأتي من نسخةٍ مستعادة */
  function read() {
    const raw = store.get(KEY, null) || {}, pages = {};
    for (const [k, v] of Object.entries(raw.pages || {})) {
      const p = okPage(k);
      if (p && v) pages[p] = { d: okDate(v.d) ? v.d : today(), h: counts(v.h, 3, PER.h), i: counts(v.i, 5, PER.i) };
    }
    const log = readLog(raw.log);
    /* أول مرةٍ بعد إضافة السجل: يُبنى من الصفحات المحفوظة قبله */
    if (!raw.log) for (const [p, v] of Object.entries(pages)) {
      if (sum(v.h) + sum(v.i)) (log[v.d] ||= {})[p] = { h: [...v.h], i: [...v.i], ...(total(v) === ALL ? { f: 1 } : {}) };
    }
    return { cur: okPage(raw.cur) || okPage(Plan.summary().entry?.wajhFrom) || 1, pages, log };
  }
  let D = null;
  /* يومٌ اختاره صاحبه لهذه الصفحة في خانة التاريخ: تُسجَّل فيه تكراراتها ما دامت الورقة مفتوحة عليها */
  let pick = '';
  const day = () => pick || today();
  /* السجل كما كان قبل تصحيح التاريخ: عجلة الآيفون تمرّ بكل يومٍ في طريقها إلى اليوم المقصود،
     فيُنقل ما سُجّل من موضعه الأول كل مرة، ولا يختلط بسجل يومٍ مرّت به */
  let moved = null;
  /* زيادةٌ تُسجَّل في يومها، ونقصٌ يُطرح من آخر يومٍ فيه هذه المرحلة */
  function note(p, kind, g, diff) {
    if (diff > 0) {
      const r = (D.log[day()] ||= {})[p] ||= { h: [0, 0, 0], i: [0, 0, 0, 0, 0] };
      r[kind][g] += diff;
    }
    const days = Object.keys(D.log).filter(d => D.log[d][p]).sort().reverse();
    for (const d of days) {
      if (diff >= 0) break;
      const r = D.log[d][p], cut = Math.min(-diff, r[kind][g]);
      r[kind][g] -= cut; diff += cut;
    }
    tidy();
  }
  const tidy = () => {
    for (const [d, x] of Object.entries(D.log)) {
      for (const [p, r] of Object.entries(x)) if (!total(r)) delete x[p];
      if (!Object.keys(x).length) delete D.log[d];
    }
  };
  /* نقل ما سُجّل للصفحة من يومٍ إلى يوم، إذا صُحِّح تاريخها */
  function shift(p, from, to) {
    const r = D.log[from]?.[p];
    if (!r || from === to) return;
    const x = (D.log[to] ||= {})[p];
    if (x) { ['h', 'i'].forEach(k => r[k].forEach((n, g) => { x[k][g] += n; })); if (r.f) x.f = 1; }
    else D.log[to][p] = r;
    delete D.log[from][p];
    tidy();
  }
  const save = () => {
    /* صفحةٌ لم يبدأ فيها شيء لا تُحفظ */
    for (const [k, v] of Object.entries(D.pages)) if (!sum(v.h) && !sum(v.i)) delete D.pages[k];
    if (!store.set(KEY, D)) UI.toast('تعذّر الحفظ على هذا الجهاز');
  };
  const entry = () => D.pages[D.cur] || { ...blank(), d: day() };

  /* ---------- المنهجية ---------- */
  const strip = (n, cls, label) => `<div class="iq-strip" role="img" aria-label="${label}">${Array.from({ length: n }, (_, k) => `<i class="${cls(k + 1)}">${toAr(k + 1)}</i>`).join('')}</div>`;
  const method = () => `
    <div class="card iq-intro">
      <h2 class="sec-title">المنهجية</h2>
      <p>تقوم المنهجية على التفريق بين حفظٍ يُستحضَر بجهد، وإتقانٍ يُقرأ بلا جهد. الوصول إلى الثاني لا يحتاج موهبة، بل عددًا محددًا من التكرارات موزّعًا بطريقة صحيحة، ثم مراجعةً تعتمد على الاسترجاع من الذاكرة لا على النظر.</p>
      <div class="iq-pair">
        <div><small>الحفظ الأولي (المحفوظ العقلي)</small><h3>الحافظ</h3>
          <p>يستطيع تسميع الصفحة بعد أن حفظها، لكنه يستحضرها بجهد، ويتعثر إذا ابتعد عنها أيامًا. يتوقف عند أول تسميع صحيح.</p></div>
        <div class="to"><small>الإتقان (المحفوظ اللساني)</small><h3>المتقن</h3>
          <p>كرّر الصفحة بعد حفظها حتى صار يقرؤها كاملة دون جهد في الاستذكار، وفي كل مرة دون الرجوع إلى المصحف.</p></div>
      </div>
    </div>

    <section class="card iq-stage" aria-labelledby="iq-h9">
      <header><b class="iq-num" aria-hidden="true">٩</b><div><h2 id="iq-h9">الحفظ</h2><small>ثلاث مراحل × ثلاث مرات</small></div></header>
      <div class="iq-body">
        <ol class="iq-steps">${HIFZ.map(s => `<li><b>${s.name} <span>٣ مرات</span></b><p>${s.do}</p></li>`).join('')}</ol>
        <p class="iq-why">تبدأ المنهجية بالاستماع والقراءة لبناء صورة صحيحة للصفحة قبل الحفظ، ثم تنتقل إلى الاسترجاع؛ فالاسترجاع من الذاكرة يثبّت المعلومة أكثر من إعادة النظر إليها.</p>
      </div>
    </section>

    <section class="card iq-stage" aria-labelledby="iq-h30">
      <header><b class="iq-num" aria-hidden="true">٣٠</b><div><h2 id="iq-h30">الإتقان</h2><small>خمس جلسات × ست مرات</small></div></header>
      <div class="iq-body">
        <ul class="iq-list">
          <li>بعد أن تسمّع الصفحة صحيحة، لا تعدّها منتهية. كرّرها ٣٠ مرة على الأقل في اليوم نفسه.</li>
          <li>وزّع التكرار على خمس جلسات قصيرة، مثلًا بعد كل صلاة من الصلوات الخمس: ست مرات في ٥ إلى ١٠ دقائق.</li>
          <li>كرّر من حفظك والمصحف مغلق. إذا أخطأت فانظر لتعرف الصواب، ثم أعد من بداية الصفحة لا من موضع الخطأ.</li>
        </ul>
        <div class="iq-five">${SALAH.map(s => `<div><span>${s}</span><b>٦</b></div>`).join('')}</div>
        <p class="iq-tip"><b>نصيحة إضافية:</b> اذهب إلى المسجد مبكرًا وكرّر الصفحة بين الأذان والإقامة. هذا وقت جاهز كل يوم، فلا يقتطع من وقتك شيئًا، وتصل إلى المطلوب بأقل جهد. <small>(ليست من نص الملف)</small></p>
        <p class="iq-why">التكرار بعد الحفظ (التعلّم الزائد) يرفع بقاء المحفوظ أضعافًا، وتوزيعه على فترات (التكرار المتباعد) أقوى من تكديسه في جلسة واحدة، ويكشف المواضع الضعيفة من اليوم الأول.</p>
      </div>
    </section>

    <section class="card iq-rev" aria-labelledby="iq-hr">
      <h2 class="sec-title" id="iq-hr">المراجعة <small>يومية، والمصحف مغلق</small></h2>
      <dl>
        <div><dt>أقل من ٣ أجزاء<small>المراجعة الشاملة</small></dt>
          <dd><p>راجع كل يوم من أول صفحة حفظتها إلى آخر صفحة وصلت إليها. المراجعة قصيرة في البداية وتزيد مع المحفوظ تدريجيًا.</p></dd></div>
        <div><dt>٣ أجزاء فأكثر<small>المراجعة الدوّارة</small></dt>
          <dd><p>راجع ٣ أجزاء يوميًا بالتناوب على كل محفوظك. من يحفظ ١٥ جزءًا يختم مراجعته كل ٥ أيام تقريبًا.</p>
            ${strip(15, k => k <= 3 ? 'a' : '', 'مثال: خمسة عشر جزءًا، يراجع منها اليوم الأجزاء ١ و٢ و٣')}
            <div class="iq-key"><span><i class="a"></i>مراجعة اليوم</span></div></dd></div>
        <div><dt>محفوظ كبير<small>الصغرى والكبرى</small></dt>
          <dd><p><b>المراجعة الصغرى:</b> الجزء الملاصق للحفظ الجديد، لربطه وتثبيته. <b>المراجعة الكبرى:</b> جزءان من أول المحفوظ يدوران عليه كله. مثال: يحفظ ١٠ أجزاء ويحفظ الآن في الحادي عشر.</p>
            ${strip(11, k => k <= 2 ? 'b' : k === 10 ? 'a' : k === 11 ? 'n' : '', 'مثال: الكبرى في الجزأين ١ و٢، والصغرى في الجزء ١٠، والحفظ الجديد في الجزء ١١')}
            <div class="iq-key"><span><i class="b"></i>الكبرى</span><span><i class="a"></i>الصغرى</span><span><i class="n"></i>الحفظ الجديد</span></div></dd></div>
        <div class="bad"><dt>الخطأ الشائع<small>المراجعة بالنظر</small></dt>
          <dd><p>المراجعة والمصحف مفتوح تُشغّل العين لا الذاكرة، فيضعف المحفوظ وصاحبه يظن أنه يراجع. أغلق المصحف، واسترجع من ذاكرتك، وامنح نفسك وقتًا عند التعثر، ثم انظر عند الحاجة فقط، وأعد من بداية الصفحة.</p></dd></div>
      </dl>
    </section>

    <a class="btn primary iq-start" href="#/itqan/sheet">${ico('check')}ابدأ ورقة المتابعة</a>`;

  /* ---------- ورقة المتابعة ---------- */
  const dots = (kind, g, name, n) => `<div class="iq-dots" role="group" aria-label="${name}">${Array.from({ length: PER[kind] }, (_, k) =>
    `<button type="button" data-dot="${kind}:${g}:${k}" class="${k < n ? 'on' : ''}" aria-pressed="${k < n}" aria-label="${name}، المرة ${toAr(k + 1)}"></button>`).join('')}</div>`;
  /* ما بقي في الصفحة: أول مرحلةٍ لم تكتمل */
  const nextStep = e => {
    let g = e.h.findIndex(n => n < PER.h);
    if (g >= 0) return `<b>التالي: ${HIFZ[g].name}، المرة ${toAr(e.h[g] + 1)} من ٣</b><p>${HIFZ[g].do}</p>`;
    g = e.i.findIndex(n => n < PER.i);
    if (g >= 0) return `<b>التالي: بعد صلاة ${SALAH[g]}، المرة ${toAr(e.i[g] + 1)} من ٦</b><p>كرّر من حفظك والمصحف مغلق.</p>`;
    return `<b>اكتملت الصفحة</b><p>أضفها إلى مراجعتك اليومية، وابدأ صفحة جديدة في الغد.</p>`;
  };
  /* أحدث الصفحات ومعها المفتوحة، والباقي عند الطلب: من أتمّ مئة صفحةٍ لا يمرّ عليها كلها */
  const FEW = 12;
  let every = false;
  const chips = () => {
    const list = Object.keys(D.pages).map(Number).sort((a, b) => D.pages[b].d.localeCompare(D.pages[a].d) || b - a);
    if (!list.length) return '';
    const some = every ? list : list.filter((p, k) => k < FEW || p === D.cur);
    return `<div class="card iq-log"><h2>صفحاتك</h2><div>${some.map(p => {
      const n = sum(D.pages[p].h) + sum(D.pages[p].i), full = n === ALL;
      return `<button type="button" data-open="${p}" class="${p === D.cur ? 'on' : ''}"${p === D.cur ? ' aria-current="true"' : ''}><b>${toAr(p)}</b><small>${full ? 'مكتملة' : `${toAr(n)} من ٣٩`}</small></button>`;
    }).join('')}</div>${some.length < list.length ? `<button type="button" class="btn outline sm" data-all>${ico('list')}عرض كل الصفحات</button>` : ''}</div>`;
  };
  const rechip = () => { view.querySelector('[data-chips]').innerHTML = chips(); };
  const sheet = () => {
    const e = entry(), h = sum(e.h), i = sum(e.i), names = Plan.surahsFor(D.cur, D.cur);
    return `
    <div class="card iq-sheet">
      <div class="iq-top">
        <button type="button" class="icon-btn" data-move="-1" aria-label="الصفحة السابقة" ${D.cur <= 1 ? 'disabled' : ''}>${ico('chev').replace('class="ico"', 'class="ico flipx"')}</button>
        <label>رقم الصفحة<input type="text" inputmode="numeric" enterkeyhint="go" class="input" id="iq-page" value="${toAr(D.cur)}"></label>
        <button type="button" class="icon-btn" data-move="1" aria-label="الصفحة التالية" ${D.cur >= PAGES ? 'disabled' : ''}>${ico('chev')}</button>
        <label>التاريخ<input type="date" class="input" id="iq-date" value="${e.d}" max="${today()}"></label>
      </div>
      <p class="iq-where">${surahWord(names)} ${names} · <a href="#/mushaf/${D.cur}">${ico('mushaf')}افتحها في المصحف</a></p>
      <div class="iq-next${h + i === ALL ? ' done' : ''}">${nextStep(e)}</div>
      <h2>الحفظ <span>${toAr(h)} من ٩</span></h2>
      <div class="iq-groups">${HIFZ.map((s, g) => `<div class="${e.h[g] === PER.h ? 'full' : ''}"><b>${s.name}<small>${s.hint}</small></b>${dots('h', g, s.name, e.h[g])}</div>`).join('')}</div>
      <h2>الإتقان <span>${toAr(i)} من ٣٠</span></h2>
      <p class="iq-sub">٦ بعد كل صلاة، والمصحف مغلق</p>
      <div class="iq-groups five">${SALAH.map((s, g) => `<div class="${e.i[g] === PER.i ? 'full' : ''}"><b>${s}</b>${dots('i', g, s, e.i[g])}</div>`).join('')}</div>
      <p class="iq-rule"><b>عند الخطأ:</b> انظر لتعرف الصواب، ثم أعد من بداية الصفحة.</p>
      ${h + i ? `<button type="button" class="btn danger-o sm" data-clear>${ico('reset')}مسح تكرارات هذه الصفحة</button>` : ''}
    </div>
    <div data-chips>${chips()}</div>`;
  };

  /* ---------- سجل المتابعة ---------- */
  const STEP = 30;
  let shown = STEP;
  const at = d => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n, 12); };
  const say = (d, o) => { try { return toAr(new Intl.DateTimeFormat('ar-SA-u-ca-' + o.cal, o.f).format(at(d))); } catch (e) { return toAr(d); } };
  const greg = (d, short) => say(d, { cal: 'gregory', f: { ...(short ? {} : { weekday: 'long' }), day: 'numeric', month: 'long', ...(d.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) } });
  const hijri = d => say(d, { cal: 'islamic-umalqura', f: { day: 'numeric', month: 'long', year: 'numeric' } });
  const before = () => { const x = at(today()); x.setDate(x.getDate() - 1); return [x.getFullYear(), x.getMonth() + 1, x.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  /* سطرٌ لكل صفحة على أعمدة ثابتة: الصفحة، الحفظ، الإتقان. والتفصيل والحذف عند الضغط عليه */
  const row = (d, p) => {
    const r = D.log[d][p], names = Plan.surahsFor(p, p), h = sum(r.h), i = sum(r.i);
    /* of: اسم العمود، يُنطق ولا يُرى */
    const num = (n, max, of = '') => `<span class="iq-n${n >= max ? ' full' : n ? '' : ' none'}">${of ? `<span class="sr-only">${of} </span>` : ''}${n ? toAr(n) : '—'}</span>`;
    const part = (list, arr, per) => `<dl style="--n:${list.length}">${arr.map((n, g) => `<div><dt>${list[g]}</dt><dd>${num(n, per)}</dd></div>`).join('')}</dl>`;
    return `<li>
      <button type="button" class="iq-row" data-more aria-expanded="false">
        <span class="iq-pg"><span class="sr-only">الصفحة </span><b>${toAr(p)}</b><small>${names}</small>${r.f ? `${ico('done')}<span class="sr-only">اكتملت</span>` : ''}</span>${num(h, 9, 'الحفظ')}${num(i, 30, 'الإتقان')}${ico('chev')}
      </button>
      <div class="iq-more" hidden>
        ${part(HIFZ.map(x => x.name), r.h, PER.h)}${part(SALAH, r.i, PER.i)}
        <p><button type="button" class="btn outline sm" data-go="${p}">${ico('check')}افتح ورقتها</button>
          <button type="button" class="btn outline sm iq-del" data-drop="${d}:${p}">${ico('trash')}حذف من السجل</button></p>
      </div></li>`;
  };
  const log = () => {
    const days = Object.keys(D.log).sort().reverse();
    if (!days.length) return `
      <div class="card iq-empty">${ico('calendar')}<h2>سجل المتابعة فارغ</h2>
        <p>كل تكرار تضع علامته في ورقة المتابعة يُكتب هنا في يومه: الصفحة، وما أنجزته من الحفظ والإتقان.</p>
        <a class="btn primary" href="#/itqan/sheet">${ico('check')}افتح ورقة المتابعة</a></div>`;
    const all = days.flatMap(d => Object.entries(D.log[d]));
    const done = new Set(all.filter(([, r]) => r.f).map(([p]) => p)).size;
    const fig = (n, t) => `<div><b>${toAr(n)}</b><span>${t}</span></div>`;
    /* «اليوم» و«أمس» بدل اسم اليوم، فيبقى التاريخ في سطر واحد */
    const now = today(), last = before();
    const name = d => d === now || d === last ? `${d === now ? 'اليوم' : 'أمس'}، ${greg(d, true)}` : greg(d);
    return `
      <div class="card iq-figs">${fig(days.length, 'الأيام')}${fig(done, 'المكتملة')}${fig(all.reduce((n, [, r]) => n + total(r), 0), 'التكرارات')}</div>
      ${days.slice(0, shown).map(d => {
        const ps = Object.keys(D.log[d]).map(Number).sort((a, b) => a - b);
        return `<section class="card iq-day"><header><h2>${name(d)}</h2><small>${hijri(d)}</small></header>
          <div class="iq-cols" aria-hidden="true"><span>الصفحة</span><span>الحفظ</span><span>الإتقان</span></div>
          <ul>${ps.map(p => row(d, p)).join('')}</ul></section>`;
      }).join('')}
      ${days.length > shown ? `<button type="button" class="btn outline iq-older" data-older>${ico('calendar')}عرض أيام أقدم</button>` : ''}`;
  };

  /* ---------- الصفحة ---------- */
  let view = null, tab = 'method';
  const paint = () => {
    moved = null;
    /* يبقى التركيز على الدائرة أو السهم نفسه بعد إعادة الرسم */
    const on = document.activeElement?.dataset || {}, key = ['dot', 'move'].find(k => on[k]);
    const held = key ? `[data-${key}="${on[key]}"]` : '';
    const box = view.querySelector('[data-box]');
    box.innerHTML = tab === 'sheet' ? sheet() : tab === 'log' ? log() : method();
    view.querySelectorAll('.subtabs a').forEach(a => {
      const on = a.dataset.sub === tab;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (held) box.querySelector(held)?.focus({ preventScroll: true });
  };
  const open = p => { pick = ''; D.cur = Math.max(1, Math.min(PAGES, p)); save(); paint(); };

  function build(el) {
    view = el;
    el.innerHTML = `
      <header class="hero sm iq-hero">
        <h1>منهجية <em>٩-٣٠</em></h1>
        <p>احفظ الصفحة بـ٩ تكرارات، وأتقنها بـ٣٠ تكرارًا موزّعة على يومك، وراجعها والمصحف مغلق.</p>
        <p class="iq-by">عبدالله عنتر</p>
      </header>
      <div class="wrap iq">
        <nav class="subtabs" aria-label="أقسام المنهجية">
          <a href="#/itqan" data-sub="method">${ico('plan')}المنهجية</a>
          <a href="#/itqan/sheet" data-sub="sheet">${ico('check')}ورقة المتابعة</a>
          <a href="#/itqan/log" data-sub="log">${ico('calendar')}سجل المتابعة</a>
        </nav>
        <div data-box></div>
        <footer class="iq-src">
          <p>المصدر: ملف «منهجية ٩-٣٠ للحفظ والإتقان» لعبدالله عنتر، وموقعه ${out(SITE + '/#/method', '<bdi>itqan930.com</bdi>')}. وهي منهجية مستقلة عن خطة الوجهين في هذا التطبيق، فلا تغيّر ورقتها شيئًا في خطتك.</p>
          <p class="iq-links">${LINKS.map(([t, u]) => out(u, t)).join('')}</p>
        </footer>
      </div>`;
    el.onclick = e => {
      const dot = e.target.closest('[data-dot]');
      if (dot) {
        const [kind, g, k] = dot.dataset.dot.split(':').map((v, n) => n ? Number(v) : v);
        const x = D.pages[D.cur] ||= { ...blank(), d: day() }, was = total(x), had = x[kind][g];
        /* لمس الدائرة يملأ ما قبلها، ولمس آخر ممتلئةٍ يفرغها */
        x[kind][g] = x[kind][g] === k + 1 ? k : k + 1;
        const n = total(x);
        note(D.cur, kind, g, x[kind][g] - had);
        /* الاكتمال يُكتب في يومه، ويُرفع إن أُفرغت دائرةٌ بعده */
        if (n === ALL && was < ALL) { const r = D.log[day()]?.[D.cur]; if (r) r.f = 1; }
        if (n < ALL && was === ALL) { const d = Object.keys(D.log).sort().reverse().find(k => D.log[k][D.cur]?.f); if (d) delete D.log[d][D.cur].f; }
        save(); paint();
        if (n === ALL && was < ALL) UI.toast('اكتملت الصفحة، ثبّتها الله في صدرك');
        else UI.announce(view.querySelector('.iq-next b').textContent); /* الورقة يُعاد رسمها، فلا ينطق قارئ الشاشة ما تغيّر فيها */
        return;
      }
      const mv = e.target.closest('[data-move]');
      if (mv) return open(D.cur + Number(mv.dataset.move));
      const op = e.target.closest('[data-open]');
      if (op) { open(Number(op.dataset.open)); view.querySelector('.iq-sheet').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (e.target.closest('[data-all]')) { every = true; rechip(); view.querySelectorAll('[data-open]')[FEW]?.focus({ preventScroll: true }); return; }
      if (e.target.closest('[data-clear]')) {
        const p = D.cur;
        UI.confirm({ title: 'مسح التكرارات', message: `ستُمسح تكرارات الصفحة ${toAr(p)} من الورقة، ويبقى ما كُتب منها في سجل المتابعة. هل تريد المتابعة؟`, okLabel: 'مسح', danger: true,
          onConfirm: () => { delete D.pages[p]; save(); paint(); } });
        return;
      }
      const more = e.target.closest('[data-more]');
      if (more) { const x = more.nextElementSibling; x.hidden = !x.hidden; more.setAttribute('aria-expanded', String(!x.hidden)); return; }
      const go = e.target.closest('[data-go]');
      if (go) { D.cur = Number(go.dataset.go); save(); location.hash = '#/itqan/sheet'; return; }
      const drop = e.target.closest('[data-drop]');
      if (drop) {
        const [d, p] = drop.dataset.drop.split(':');
        UI.confirm({ title: 'حذف من السجل', message: `ستُحذف الصفحة ${toAr(p)} من سجل ${greg(d)}، وتبقى دوائرها في ورقة المتابعة كما هي. هل تريد المتابعة؟`, okLabel: 'حذف', danger: true,
          onConfirm: () => { if (D.log[d]) delete D.log[d][p]; tidy(); save(); paint(); } });
        return;
      }
      if (e.target.closest('[data-older]')) { shown += STEP; paint(); }
    };
    el.onchange = e => {
      if (e.target.id === 'iq-page') { const p = okPage(e.target.value); if (p) open(p); else { e.target.value = toAr(D.cur); UI.toast(`رقم الصفحة من ١ إلى ${toAr(PAGES)}`); } }
      if (e.target.id === 'iq-date') {
        const v = e.target.value, x = D.pages[D.cur];
        if (v > today()) UI.toast('التاريخ لم يأتِ بعد');
        /* مُسح أو لم يأتِ بعد: تعود الخانة إلى تاريخها */
        if (!okDate(v) || v > today()) { e.target.value = entry().d; return; }
        pick = v;
        if (x) {
          if (moved) D.log = JSON.parse(moved.log); else moved = { from: x.d, log: JSON.stringify(D.log) };
          shift(D.cur, moved.from, v); x.d = v; save();
        }
        /* الخانة نفسها لا يُعاد رسمها: منتقي التاريخ في الآيفون يبقى مفتوحًا عليها */
        rechip();
      }
    };
    el.addEventListener('focusout', e => { if (e.target.id === 'iq-date') moved = null; });
    el.onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'iq-page') e.target.blur(); };
  }

  function render(el, sub) {
    D = read(); pick = ''; shown = STEP; every = false;
    tab = sub === 'sheet' || sub === 'log' ? sub : 'method';
    if (view !== el) build(el);
    paint();
  }
  /* حفظت نافذةٌ أخرى للتطبيق: يُؤخذ ما حفظته، وتبقى هذه على صفحتها */
  function reread() {
    if (!view?.classList.contains('active')) return; /* تُقرأ من جديد عند فتحها */
    const { cur } = D;
    D = read(); D.cur = cur; paint();
  }
  return { render, reread };
})();
