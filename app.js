/* =====================================================================
   منطق الصفحة الرئيسية (index.html): خطة الحفظ، عدّاد التكرار، المصادر،
   الرئيسية، والتوجيه بين الأقسام. الأدوات المشتركة في core.js.
   ===================================================================== */
'use strict';

/* =====================================================================
   مهام اليوم: الاسم والأيقونة ووصف كل مهمة — تستعملها الخطة والرئيسية
   ===================================================================== */
const range = (a, b) => a === b ? toAr(a) : `${toAr(a)}–${toAr(b)}`;
const TASKS = {
  listen:    { ic: 'listen',    t: 'السماع',      old: false, d: () => 'من قارئ مجوّد مع النظر في المصحف', n: e => '×' + toAr(e.listen) },
  tafsir:    { ic: 'tafsir',    t: 'التفسير',     old: false, d: () => 'الميسّر أو المختصر لمعرفة المعاني', n: e => '×' + toAr(e.tafsir) },
  record:    { ic: 'record',    t: 'التسجيل',     old: false, d: () => 'غيبًا متتاليًا ثم المقابلة بالمصحف', n: e => '×' + toAr(e.record) },
  repeat:    { ic: 'takrar',    t: 'التكرار',     old: false, d: () => 'لكل وجه وحده حتى الإتقان', n: e => '×' + toAr(e.repeat) },
  yesterday: { ic: 'yesterday', t: 'تكرار الأمس', old: true,  d: (e, y) => 'الوجه ' + range(y.wajhFrom, y.wajhTo) + ' غيبًا', n: e => '×' + toAr(e.repeatYesterday) },
  link:      { ic: 'link',      t: 'الربط',       old: true,  d: e => 'الوجه ' + range(e.linkFrom, e.linkTo) + ' (' + toAr(e.linkTo - e.linkFrom + 1) + ' وجهًا)', n: () => '×' + toAr(1) },
  review:    { ic: 'review',    t: 'المراجعة',    old: true,  d: e => 'الوجه ' + range(e.reviewFrom, e.reviewTo) + ' — الجولة ' + toAr(e.roundNum), n: () => '×' + toAr(1) }
};
/* بعد إعادة رسم القائمة يبقى التركيز على المهمة نفسها (لمستخدمي لوحة المفاتيح وقارئ الشاشة) */
const refocus = (box, key) => document.querySelector(`${box} [data-key="${key}"]`)?.focus({ preventScroll: true });
/* بطاقة مهمة قابلة للتعليم؛ compact للرئيسية (وصف مختصر بلا شارة العدد) */
function taskHTML(key, k, e, y, done, compact) {
  const m = TASKS[k];
  const sub = compact ? (m.old ? m.d(e, y).replace(/ غيبًا$| — الجولة.*$| \(.*\)$/, '') : m.n(e)) : m.d(e, y);
  return `<label class="task${m.old ? ' old' : ''}${done ? ' done' : ''}"><input type="checkbox" data-key="${key}"${done ? ' checked' : ''}>`
    + `<span class="task-ic">${icon(m.ic)}</span><span class="task-t"><b>${m.t}</b><small>${sub}</small></span>`
    + (compact ? '' : `<span class="task-n">${m.n(e)}</span>`)
    + `<span class="task-box">${icon('check')}</span></label>`;
}

/* =====================================================================
   خطة الحفظ
   ===================================================================== */
const Plan = (() => {
  /* [وجه البداية، وجه النهاية، الاسم] — مصحف المدينة ٦٠٤ وجهًا؛ أغلب السور تبدأ في الوجه الذي تنتهي فيه سابقتها */
  const SURAHS=[[1,1,'الفاتحة'],[2,49,'البقرة'],[50,76,'آل عمران'],[77,106,'النساء'],[106,127,'المائدة'],[128,150,'الأنعام'],[151,176,'الأعراف'],[177,186,'الأنفال'],[187,207,'التوبة'],[208,221,'يونس'],[221,235,'هود'],[235,248,'يوسف'],[249,255,'الرعد'],[255,261,'إبراهيم'],[262,267,'الحجر'],[267,281,'النحل'],[282,293,'الإسراء'],[293,304,'الكهف'],[305,312,'مريم'],[312,321,'طه'],[322,331,'الأنبياء'],[332,341,'الحج'],[342,349,'المؤمنون'],[350,359,'النور'],[359,366,'الفرقان'],[367,376,'الشعراء'],[377,385,'النمل'],[385,396,'القصص'],[396,404,'العنكبوت'],[404,410,'الروم'],[411,414,'لقمان'],[415,417,'السجدة'],[418,427,'الأحزاب'],[428,434,'سبأ'],[434,440,'فاطر'],[440,445,'يس'],[446,452,'الصافات'],[453,458,'ص'],[458,467,'الزمر'],[467,476,'غافر'],[477,482,'فصلت'],[483,489,'الشورى'],[489,495,'الزخرف'],[496,498,'الدخان'],[499,502,'الجاثية'],[502,506,'الأحقاف'],[507,510,'محمد'],[511,515,'الفتح'],[515,517,'الحجرات'],[518,520,'ق'],[520,523,'الذاريات'],[523,525,'الطور'],[526,528,'النجم'],[528,531,'القمر'],[531,534,'الرحمن'],[534,537,'الواقعة'],[537,541,'الحديد'],[542,545,'المجادلة'],[545,548,'الحشر'],[549,551,'الممتحنة'],[551,552,'الصف'],[553,554,'الجمعة'],[554,555,'المنافقون'],[556,557,'التغابن'],[558,559,'الطلاق'],[560,561,'التحريم'],[562,564,'الملك'],[564,566,'القلم'],[566,568,'الحاقة'],[568,570,'المعارج'],[570,571,'نوح'],[572,573,'الجن'],[574,575,'المزمل'],[575,577,'المدثر'],[577,578,'القيامة'],[578,580,'الإنسان'],[580,581,'المرسلات'],[582,583,'النبأ'],[583,584,'النازعات'],[585,585,'عبس'],[586,586,'التكوير'],[587,587,'الانفطار'],[587,589,'المطففين'],[589,589,'الانشقاق'],[590,590,'البروج'],[591,591,'الطارق'],[591,592,'الأعلى'],[592,592,'الغاشية'],[593,594,'الفجر'],[594,594,'البلد'],[595,595,'الشمس'],[595,596,'الليل'],[596,596,'الضحى'],[596,596,'الشرح'],[597,597,'التين'],[597,597,'العلق'],[598,598,'القدر'],[598,599,'البينة'],[599,599,'الزلزلة'],[599,600,'العاديات'],[600,600,'القارعة'],[600,600,'التكاثر'],[601,601,'العصر'],[601,601,'الهمزة'],[601,601,'الفيل'],[602,602,'قريش'],[602,602,'الماعون'],[602,602,'الكوثر'],[603,603,'الكافرون'],[603,603,'النصر'],[603,603,'المسد'],[604,604,'الإخلاص'],[604,604,'الفلق'],[604,604,'الناس']];
  function surahsFor(from, to) {
    return SURAHS.filter(([start, end]) => start <= to && end >= from).map(s => s[2]).join('، ');
  }
  function buildPlan() {
    const plan = [];
    for (let d = 1; d <= 320; d++) {
      const e = { day: d, surah: '', wajhFrom: null, wajhTo: null, repeatYesterday: null, listen: null, tafsir: null, record: null, repeat: null, linkFrom: null, linkTo: null, reviewFrom: null, reviewTo: null, roundNum: null };
      if (d <= 297) { e.wajhFrom = 2 * d - 1; e.wajhTo = 2 * d; }
      else if (d === 298) { e.wajhFrom = 595; e.wajhTo = 597; }
      else if (d === 299) { e.wajhFrom = 598; e.wajhTo = 600; }
      else if (d === 300) { e.wajhFrom = 601; e.wajhTo = 604; }
      if (e.wajhFrom) { e.listen = 3; e.tafsir = 1; e.record = 3; e.repeat = 40; }
      if (d >= 2 && d <= 301) e.repeatYesterday = 5;
      if (d >= 3) {
        e.linkFrom = (d <= 32) ? 1 : (13 + 12 * Math.floor((d - 33) / 6));
        if (d <= 297) e.linkTo = 2 * d - 4;
        else e.linkTo = { 298: 592, 299: 594, 300: 597, 301: 600 }[d] || 604;
      }
      if (d >= 33) {
        const r = Math.floor((d - 33) / 6) + 1, j = (d - 33) % 6;
        e.roundNum = r; e.reviewFrom = j * 2 * r + 1; e.reviewTo = (j + 1) * 2 * r;
      }
      e.surah = e.wajhFrom ? surahsFor(e.wajhFrom, e.wajhTo) : '—';
      plan.push(e);
    }
    return plan;
  }
  const PLAN = buildPlan();
  const KEY = 'wajhan-plan-data-v3';
  /* يضمن سلامة البيانات المخزّنة أو المستوردة: يوم ضمن ١–٣٢٠ وسجل مهام صالح */
  function sanitize(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
    if (!s.checks || typeof s.checks !== 'object' || Array.isArray(s.checks)) s.checks = {};
    s.currentDay = Math.max(1, Math.min(320, parseInt(s.currentDay) || 1));
    return s;
  }
  let state = sanitize(store.get(KEY, null));
  /* نقل تقدّم صفحة hifz.html القديمة (المفتاح qdone) مرة واحدة */
  try {
    const old = store.get('qdone', null);
    if (old && typeof old === 'object' && !state.migratedQdone) {
      const map = { ams: ['yesterday'], rabt: ['link'], mur: ['review'], hifz: ['listen', 'tafsir', 'record', 'repeat'] };
      Object.keys(old).forEach(day => {
        if (!(+day >= 1 && +day <= 320)) return;
        Object.keys(old[day] || {}).forEach(k => {
          if (!old[day][k] || !map[k]) return;
          map[k].forEach(t => { const key = 'd' + day + '-' + t; if (!(state.checks[key] && state.checks[key].done)) state.checks[key] = { done: true, date: null }; });
        });
      });
      state.migratedQdone = true;
      store.set(KEY, state);
    }
  } catch (e) {}

  /* النسخ الاحتياطي (ملف أو Google) في الإعدادات العامة — انظر gsync.js */
  function save() {
    if (!store.set(KEY, state)) UI.alert('تعذّر الحفظ محليًّا. تحقق من مساحة التخزين في المتصفح.');
  }
  const listeners = [];
  function changed() { render(); listeners.forEach(fn => fn()); }

  /* رقم غير صالح لا يُرجع المستخدم إلى اليوم الأول؛ نُبقي يومه الحالي كما هو */
  function setDay(d) {
    const n = parseNum(d);
    if (!Number.isFinite(n)) { renderToday(); return false; }
    state.currentDay = Math.max(1, Math.min(PLAN.length, n));
    save(); changed(); updateCurrentRow();
    return true;
  }
  /* الأوجه المحفوظة قبل ورد اليوم: نهاية حفظ الأمس، وبعد انتهاء الحفظ ٦٠٤ */
  const memorized = d => d <= 1 ? 0 : (PLAN[d - 2].wajhTo || 604);
  const isDone = key => !!(state.checks[key] && state.checks[key].done);
  function toggle(key, on) {
    const v = on === undefined ? !isDone(key) : !!on;
    state.checks[key] = v ? { done: true, date: new Date().toISOString() } : { done: false, date: null };
    save(); changed();
    /* إتمام ورد اليوم: احتفال صغير */
    const keys = applicableKeys(+key.slice(1, key.indexOf('-')));
    if (v && keys.every(isDone)) { UI.celebrate(document.querySelector(`[data-key="${key}"]`)?.closest('.task')); UI.toast('أتممت ورد اليوم — تقبّل الله منك', 'trophy'); }
  }
  /* التاريخ (هجري كما كان) بنوع الأرقام الذي اختاره المستخدم */
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return toAr(d.toLocaleDateString('ar-SA-u-nu-latn') + ' ' + d.toLocaleTimeString('ar-SA-u-nu-latn', { hour: '2-digit', minute: '2-digit' }));
  }
  function applicableKeys(d) {
    const e = PLAN[d - 1], pre = 'd' + d + '-', keys = [];
    if (!e) return keys;
    if (e.wajhFrom) keys.push(pre + 'listen', pre + 'tafsir', pre + 'record', pre + 'repeat');
    if (e.repeatYesterday) keys.push(pre + 'yesterday');
    if (e.linkFrom) keys.push(pre + 'link');
    if (e.reviewFrom) keys.push(pre + 'review');
    return keys;
  }
  const doneCount = () => Object.values(state.checks).filter(c => c && c.done).length;

  function renderStats() {
    const d = state.currentDay, e = PLAN[d - 1];
    const pct = Math.round(d / PLAN.length * 100);
    $('p-pct').textContent = toAr(pct) + '٪';
    $('p-bar').style.width = pct + '%';
    const st = (cls, ic, num, lbl) => `<div class="stat glass ${cls}"><span class="ic">${icon(ic)}</span><span class="tx"><span class="num">${num}</span><span class="lbl">${lbl}</span></span></div>`;
    $('p-stats').innerHTML =
      st('', 'calendar', `${toAr(d)} <small>/ ${toAr(PLAN.length)}</small>`, 'اليوم الحالي')
      + st('gold', 'plan', toAr(memorized(d)), 'وجهًا محفوظًا')
      + st('rose', 'round', fmtA(e.roundNum), 'الجولة')
      + st('sky', 'trophy', toAr(doneCount()), 'مهمة منجزة');
  }
  function renderToday() {
    const d = state.currentDay, e = PLAN[d - 1], y = PLAN[d - 2], pre = 'd' + d + '-';
    const inp = $('p-dayInput');
    if (document.activeElement !== inp) inp.value = toAr(d);
    $('p-dayOf').textContent = 'من ' + toAr(PLAN.length);
    $('p-prev').disabled = d <= 1; $('p-next').disabled = d >= PLAN.length;
    $('p-title').innerHTML = e.wajhFrom ? `سورة <span class="surah">${e.surah}</span>` : 'مرحلة التثبيت والمراجعة';
    $('p-pages').textContent = e.wajhFrom ? `الحفظ الجديد: الوجه ${range(e.wajhFrom, e.wajhTo)}` : 'لا حفظ جديد — ربط ومراجعة حتى يرسخ المحفوظ';
    $('p-pills').innerHTML = `<span class="pill ${e.wajhFrom ? 'hifz' : 'fix'}">${e.wajhFrom ? icon('plan') + 'مرحلة الحفظ' : icon('done') + 'مرحلة التثبيت'}</span>`
      + (e.roundNum ? `<span class="pill round">${icon('round')}الجولة ${toAr(e.roundNum)}</span>` : '');

    const keys = applicableKeys(d), doneN = keys.filter(isDone).length, all = keys.length;
    const pct = all ? Math.round(doneN / all * 100) : 0;
    $('p-dayDone').textContent = `أنجزت ${toAr(doneN)} من ${toAr(all)}`;
    $('p-dayBar').style.width = pct + '%';
    $('p-dayPct').textContent = toAr(pct) + '٪';

    const t = k => taskHTML(pre + k, k, e, y, isDone(pre + k));
    let h = '';
    if (d === 1) h += `<div class="start-note">${icon('seed')}يوم البداية: احفظ الوجهين ١ و٢ بطريقة الخطوات ١–٧.<a class="btn sm" href="#/plan/steps">${icon('list')}اقرأ الطريقة</a></div>`;
    if (e.wajhFrom) {
      h += `<section class="tgroup"><div class="tgroup-h"><h3>الحفظ الجديد</h3><span class="pill hifz">${icon('sparkle')}الوجه ${range(e.wajhFrom, e.wajhTo)}</span></div>`
        + `<div class="tlist">${['listen', 'tafsir', 'record', 'repeat'].map(t).join('')}</div></section>`;
    } else {
      h += `<div class="no-hifz">${icon('star')} لا حفظَ جديدًا — أنت في مرحلة التثبيت والربط والمراجعة.</div>`;
    }
    const old = ['yesterday', 'link', 'review'].filter(k => keys.includes(pre + k));
    if (old.length) h += `<section class="tgroup"><div class="tgroup-h"><h3>تثبيت ما سبق</h3><span class="pill round">${icon('review')}${toAr(old.length)} ${old.length > 2 ? 'مهام' : old.length === 2 ? 'مهمتان' : 'مهمة'}</span></div>`
      + `<div class="tlist">${old.map(t).join('')}</div></section>`;
    $('p-tasks').innerHTML = h;

    $('p-complete').innerHTML = all && doneN === all ? `<div class="day-complete">${icon('trophy')}ما شاء الله! أتممتَ ورد اليوم ${toAr(d)} كاملًا — تقبّل الله منك.</div>` : '';
  }
  function buildLog() {
    $('p-logBody').innerHTML = PLAN.map(d => `<tr id="p-row-${d.day}" data-d="${d.day}" tabindex="0"><td class="dnum">${toAr(d.day)}</td><td>${fmtA(d.repeatYesterday)}</td><td class="surah">${d.surah}</td><td>${fmtA(d.wajhFrom)}</td><td>${fmtA(d.wajhTo)}</td><td>${fmtA(d.listen)}</td><td>${fmtA(d.tafsir)}</td><td>${fmtA(d.record)}</td><td>${fmtA(d.repeat)}</td><td>${fmtA(d.linkFrom)}</td><td>${fmtA(d.linkTo)}</td><td>${fmtA(d.reviewFrom)}</td><td>${fmtA(d.reviewTo)}</td><td>${fmtA(d.roundNum)}</td></tr>`).join('');
    updateCurrentRow();
  }
  function updateCurrentRow() {
    $$('#p-logBody tr.current').forEach(r => r.classList.remove('current'));
    $('p-row-' + state.currentDay)?.classList.add('current');
  }
  function renderProgress() {
    const byDay = {};
    Object.keys(state.checks).forEach(key => {
      const c = state.checks[key]; if (!c || !c.done) return;
      const m = key.match(/^d(\d+)-(.+)$/); if (!m) return;
      const dn = parseInt(m[1]), e = PLAN[dn - 1]; if (!e) return;
      if (!byDay[dn]) byDay[dn] = { dn, surah: e.surah, tasks: {}, dates: [] };
      byDay[dn].tasks[m[2]] = true;
      if (c.date) byDay[dn].dates.push(c.date);
    });
    const rows = Object.values(byDay);
    rows.forEach(r => r.dates.sort((a, b) => new Date(b) - new Date(a)));
    rows.sort((a, b) => new Date(b.dates[0] || 0) - new Date(a.dates[0] || 0) || b.dn - a.dn);
    $('p-progEmpty').classList.toggle('hidden', rows.length > 0);
    $('p-progWrap').classList.toggle('hidden', !rows.length);
    $('p-csv').disabled = !rows.length;
    const T = `<span class="tick" role="img" aria-label="منجزة">${icon('check')}</span>`, t = (r, k) => `<td>${r.tasks[k] ? T : ''}</td>`;
    $('p-progBody').innerHTML = rows.map(r => `<tr><td class="dnum">${toAr(r.dn)}</td><td class="surah">${r.surah}</td>${['listen', 'tafsir', 'record', 'repeat', 'yesterday', 'link', 'review'].map(k => t(r, k)).join('')}<td>${r.dates[0] ? fmtDate(r.dates[0]) : '—'}</td></tr>`).join('');
  }
  function exportCSV() {
    const L = { listen: 'السماع', tafsir: 'التفسير', record: 'التسجيل', repeat: 'التكرار', yesterday: 'تكرار الأمس', link: 'الربط', review: 'المراجعة' };
    const q = s => '"' + String(s).replace(/"/g, '""') + '"';
    let csv = '﻿اليوم,السورة,المهمة,تاريخ الإنجاز\n';
    Object.keys(state.checks).forEach(key => {
      const c = state.checks[key]; if (!c || !c.done) return;
      const m = key.match(/^d(\d+)-(.+)$/); if (!m) return;
      const e = PLAN[parseInt(m[1]) - 1];
      csv += [m[1], q(e ? e.surah : ''), q(L[m[2]] || m[2]), q(fmtDate(c.date))].join(',') + '\n';
    });
    download('hufiz-progress.csv', csv, 'text/csv');
  }
  function render() { renderStats(); renderToday(); renderProgress(); }

  function tab(sub) {
    if (!$$('#v-plan .panel').some(p => p.dataset.panel === sub)) sub = 'today';
    $$('#v-plan .panel').forEach(p => p.classList.toggle('active', p.dataset.panel === sub));
    $$('#p-tabs a').forEach(a => {
      const on = a.dataset.sub === sub;
      a.classList.toggle('active', on);
      if (on) { a.setAttribute('aria-current', 'page'); a.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      else a.removeAttribute('aria-current');
    });
  }

  function init() {
    $('p-prev').onclick = () => setDay(state.currentDay - 1);
    $('p-next').onclick = () => setDay(state.currentDay + 1);
    const inp = $('p-dayInput');
    inp.addEventListener('focus', () => inp.select());
    inp.addEventListener('change', () => setDay(inp.value));
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
    inp.addEventListener('blur', () => { inp.value = toAr(state.currentDay); });
    $('p-tasks').addEventListener('change', e => { const k = e.target.dataset.key; if (k) { toggle(k, e.target.checked); refocus('#p-tasks', k); } });
    $('p-goCurrent').onclick = () => $('p-row-' + state.currentDay)?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    const openRow = tr => { setDay(tr.dataset.d); location.hash = '#/plan/today'; };
    $('p-logBody').addEventListener('click', e => { const tr = e.target.closest('tr[data-d]'); if (tr) openRow(tr); });
    $('p-logBody').addEventListener('keydown', e => { const tr = e.target.closest('tr[data-d]'); if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openRow(tr); } });
    $('p-csv').onclick = exportCSV;
    buildLog(); render();
    Digits.onChange(() => { buildLog(); render(); });
  }
  const summary = () => {
    const d = state.currentDay, e = PLAN[d - 1];
    const tasks = applicableKeys(d).map(key => ({ key, k: key.slice(key.indexOf('-') + 1), done: isDone(key) }));
    return { day: d, total: PLAN.length, surah: e.surah, done: doneCount(), entry: e, prev: PLAN[d - 2] || null, tasks, memo: memorized(d) };
  };
  return { init, tab, summary, toggle, onChange: fn => listeners.push(fn) };
})();

/* =====================================================================
   عدّاد التكرار
   ===================================================================== */
const Takrar = (() => {
  const CONFIG = {
    storageKey: 'takrar_final_data_v1', soundKey: 'takrar_final_sound_enabled',
    goals: { new: 40, mastery: 30 },
    limits: {
      full: { min: 60, max: 90, typeLabel: 'وجه كامل', rangeLabel: 'من ٦٠ إلى ٩٠ ثانية (دقيقة إلى دقيقة ونصف)' },
      half: { min: 30, max: 60, typeLabel: 'نصف وجه', rangeLabel: 'من ٣٠ إلى ٦٠ ثانية (نصف دقيقة إلى دقيقة)' }
    },
    rules: [
      ['كم الوقت المسموح في قراءة الوجه الواحد؟', 'لا يُسمح بقراءة الوجه بأقل من دقيقة صافية، ولا يزيد عن دقيقة ونصف. وفي نصف الوجه: لا يقل عن نصف دقيقة، ولا يزيد عن دقيقة.'],
      ['هل التكرار متتالٍ أم متفرق؟', 'الأصل جلسة واحدة، ويُسمح بجلستين فقط. وفي الجلستين: يجب أن يكون عدد تكرار الجلسة الواحدة ١٥ فأكثر. تنبيه: قبل بداية الجلسة الثانية يسجل الطالب صوتيًا ثلاث مرات غيبًا، ثم يستمع لها مع فتح المصحف؛ ليتأكد من صحة حفظه وأنه ما زال سليمًا.'],
      ['كيف يُسجل الحفظ قبل التكرار؟', 'تسجيل صوتي: تكرار الوجه ثلاث مرات غيبًا في مقطع واحد، ثم الاستماع مع المصحف.'],
      ['هل أفتح المصحف أثناء التكرار؟', 'بعد التسجيل، لا يحق فتح المصحف، بل التكرار حفظًا. وفي حال الخطأ وفتح المصحف، تُلغى هذه التكرارة وتُكرر بدلها.'],
      ['ماذا أفعل عند التردد؟', 'ثلاث صور: ١- يغلب الظن أنه مصيب ← لا يفتح. ٢- يشك (٥٠٪) ← لا يفتح. ٣- يجزم بالخطأ ← يفتح ويصحح، ثم يكرر موضع الخطأ ٤٠ مرة، ثم يعيد قراءة الوجه مرة أخرى بعد تصحيحه.'],
      ['ما هو وصل الأوجه؟', 'دمج آخر وجه بأول الوجه التالي، تؤخذ الآية الأولى (أو أكثر) من الوجه التالي وتُكرر مع الوجه الحالي.'],
      ['هل أكرر أثناء العمل أو القيادة؟', 'لا؛ يجب التركيز التام لأنها محفوظ جديد.']
    ]
  };
  /* المؤقت الكبير يبقى بأرقام الساعة اللاتينية: الصفر العربي «٠» نقطةٌ لا تُقرأ في ٠٠:٠٠ */
  const fmtTime = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  const norm = (v, max = 80) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

  function normalizePage(raw, fallbackId) {
    const reps = Array.isArray(raw?.repetitions) ? raw.repetitions
      .filter(i => Number.isFinite(Number(i?.duration)) && Number(i.duration) >= 0)
      .map(i => ({ duration: Math.floor(Number(i.duration)), timestamp: Number.isFinite(Number(i.timestamp)) ? Number(i.timestamp) : Date.now(), session: Number(i.session) === 2 ? 2 : 1 })) : [];
    return {
      id: Number.isInteger(raw?.id) ? raw.id : fallbackId,
      name: norm(raw?.name) || `وجه ${fallbackId}`,
      type: raw?.type === 'half' ? 'half' : 'full',
      path: raw?.path === 'mastery' ? 'mastery' : 'new',
      repetitions: reps,
      session: Number(raw?.session) === 2 ? 2 : 1,
      maxSession: Number(raw?.maxSession) === 2 ? 2 : 1,
      status: raw?.status === 'completed' ? 'completed' : 'in-progress',
      createdAt: Number.isFinite(Number(raw?.createdAt)) ? Number(raw.createdAt) : Date.now()
    };
  }
  function normalizeData(raw) {
    const pages = (Array.isArray(raw?.pages) ? raw.pages : []).map((p, i) => normalizePage(p, i + 1));
    /* المعرّفات المكرّرة (من ملف مستورد) تجعل أوجهًا لا تُفتح؛ نعيد ترقيم المكرّر */
    const seen = new Set();
    let maxId = pages.reduce((m, p) => Math.max(m, p.id), 0);
    pages.forEach(p => { if (p.id < 1 || seen.has(p.id)) p.id = ++maxId; seen.add(p.id); });
    return { pages, nextId: Math.max(Number(raw?.nextId) || 1, maxId + 1) };
  }
  const S = {
    data: normalizeData(store.get(CONFIG.storageKey, {})),
    pageId: null, secs: 0, startedAt: null, interval: null, running: false, audio: null,
    sound: store.raw(CONFIG.soundKey) !== 'off'
  };
  function saveData() {
    if (!store.set(CONFIG.storageKey, S.data)) UI.alert('تعذّر حفظ البيانات محليًّا. تحقق من مساحة التخزين في المتصفح.');
  }
  const goalOf = p => CONFIG.goals[p.path] || CONFIG.goals.new;
  const limitOf = p => CONFIG.limits[p.type] || CONFIG.limits.full;
  const getPage = (id = S.pageId) => S.data.pages.find(p => p.id === id) || null;
  const sessCount = (p, s) => p.repetitions.filter(r => r.session === s).length;
  const isTrackerOpen = () => !$('tk-tracker').classList.contains('hidden');

  /* ---- الصوت ---- */
  function ctx() {
    if (!S.sound) return null;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    if (!S.audio) S.audio = new AC();
    if (S.audio.state === 'suspended') S.audio.resume();
    return S.audio;
  }
  function tone(f, off = 0, dur = .08, vol = .04, wave = 'sine') {
    const c = ctx(); if (!c) return;
    const t = c.currentTime + off, o = c.createOscillator(), g = c.createGain();
    o.type = wave; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + .02);
  }
  function sound(k = 'click') {
    if (!S.sound) return;
    if (k === 'success') { tone(660, 0, .08); tone(880, .09, .13); }
    else if (k === 'complete') { tone(523, 0, .08); tone(659, .1, .08); tone(784, .2, .16); }
    else if (k === 'warning') { tone(300, 0, .12, .034, 'triangle'); tone(240, .13, .14, .03, 'triangle'); }
    else if (k === 'start') tone(470, 0, .09, .035);
    else if (k === 'pause') tone(360, 0, .07, .03);
    else tone(540, 0, .05, .025);
  }
  function updateSoundBtn() {
    const b = $('tk-sound');
    b.innerHTML = S.sound ? icon('sound') + 'الصوت' : icon('mute') + 'صامت';
    b.setAttribute('aria-pressed', String(S.sound));
  }

  /* ---- العرض ---- */
  function tag(text, cls, ic) { const s = document.createElement('span'); s.className = 'tk-tag ' + cls; s.textContent = text; if (ic) s.insertAdjacentHTML('afterbegin', icon(ic)); return s; }
  function renderList() {
    $('tk-total').textContent = toAr(S.data.pages.length);
    $('tk-done').textContent = toAr(S.data.pages.filter(p => p.status === 'completed').length);
    const box = $('tk-pages'); box.replaceChildren();
    if (!S.data.pages.length) {
      box.innerHTML = `<div class="card empty-state"><span class="e-ic">${icon('takrar')}</span><h3>لا توجد أوجه بعد</h3><p>أضف الوجه الذي تحفظه لتبدأ عدّ تكراره بالمؤقّت.</p><button class="btn primary" type="button" data-add>${icon('plus')}إضافة أول وجه</button></div>`;
      return;
    }
    /* الأوجه الجارية أولًا، ثم المُنجزة */
    [...S.data.pages].sort((a, b) => (a.status === 'completed') - (b.status === 'completed')).forEach(p => {
      const goal = goalOf(p), count = p.repetitions.length;
      const item = document.createElement('button');
      item.type = 'button'; item.className = 'page-item glass' + (p.status === 'completed' ? ' done' : '');
      item.setAttribute('aria-label', `فتح ${p.name}: ${count} من ${goal}`);
      const info = document.createElement('span');
      const name = document.createElement('strong'); name.className = 'page-name'; name.textContent = p.name;
      const tags = document.createElement('span'); tags.className = 'tk-tags';
      tags.append(tag(p.path === 'new' ? 'حفظ جديد' : 'إتقان', p.path === 'new' ? 'tk-new' : 'tk-mastery'), tag(p.type === 'full' ? 'وجه كامل' : 'نصف وجه', p.type === 'full' ? 'tk-full' : 'tk-half'));
      if (p.status === 'completed') tags.append(tag('مُنجز', 'tk-new', 'done'));
      info.append(name, tags);
      const prog = document.createElement('span'); prog.className = 'page-progress';
      prog.innerHTML = `<span>${toAr(count)}/${toAr(goal)}</span><span class="bar"><i style="width:${Math.min(100, count / goal * 100)}%"></i></span>`;
      item.append(info, prog);
      item.addEventListener('click', () => openTracker(p.id));
      box.append(item);
    });
  }
  function renderRules() {
    $('tk-rulesBody').innerHTML = '';
    CONFIG.rules.forEach(([q, a]) => {
      const it = document.createElement('article'); it.className = 'rule-item';
      const h = document.createElement('h4'); h.textContent = q; h.insertAdjacentHTML('afterbegin', icon('question'));
      const p = document.createElement('p'); p.textContent = a;
      it.append(h, p); $('tk-rulesBody').append(it);
    });
  }
  function renderTracker() {
    const p = getPage(); if (!p) return;
    const goal = goalOf(p), lim = limitOf(p), count = p.repetitions.length, done = p.status === 'completed';
    $('tk-name').textContent = p.name;
    $('tk-status').innerHTML = done ? icon('done') + 'مُنجز' : icon('timer') + 'جلسة ' + toAr(p.session);
    $('tk-count').textContent = toAr(count);
    $('tk-target').textContent = toAr(goal);
    $('tk-label').textContent = 'عدد التكرارات — ' + (p.path === 'new' ? 'حفظ جديد' : 'إتقان');
    $('tk-progress').style.width = Math.min(100, count / goal * 100) + '%';
    $('tk-reminder').textContent = `${lim.typeLabel}: ${lim.rangeLabel}. ${p.path === 'new' ? 'مسار حفظ جديد: ٤٠ تكرارًا.' : 'مسار إتقان: ٣٠ تكرارًا.'}`;
    $('tk-limit').textContent = `الحد لـ${lim.typeLabel}: ${lim.rangeLabel}.`;
    $('tk-time').textContent = fmtTime(S.secs);
    const s1 = $('tk-s1'), s2 = $('tk-s2');
    s1.setAttribute('aria-pressed', String(p.session === 1));
    s2.setAttribute('aria-pressed', String(p.session === 2));
    s1.disabled = done;
    s2.disabled = done || (p.session !== 2 && sessCount(p, 1) < 15);
    s2.title = s2.disabled && !done ? 'أكمل ١٥ تكرارًا في الجلسة الأولى أولًا' : 'الانتقال إلى الجلسة الثانية';
    ['tk-record', 'tk-resetPage', 'tk-timerToggle', 'tk-timerReset'].forEach(id => $(id).disabled = done);

    const hist = $('tk-history'); hist.replaceChildren();
    $('tk-histCount').textContent = toAr(count);
    if (!count) { hist.innerHTML = '<p class="muted center" style="padding:10px 0">لا توجد تكرارات مسجّلة.</p>'; return; }
    [...p.repetitions].reverse().forEach((rep, ri) => {
      const idx = p.repetitions.length - 1 - ri;
      const row = document.createElement('div'); row.className = 'history-row';
      const d = document.createElement('span');
      d.textContent = `#${toAr(idx + 1)} — جلسة ${toAr(rep.session)} — المدة ${toAr(fmtTime(rep.duration))} — ${toAr(new Date(rep.timestamp).toLocaleTimeString('ar-u-nu-latn', { hour: '2-digit', minute: '2-digit' }))}`;
      const b = document.createElement('button'); b.type = 'button'; b.textContent = 'حذف'; b.disabled = done;
      b.setAttribute('aria-label', 'حذف التكرار رقم ' + toAr(idx + 1));
      b.addEventListener('click', () => deleteRep(idx));
      row.append(d, b); hist.append(row);
    });
  }
  function openTracker(id) {
    if (!getPage(id)) return;
    S.pageId = id; resetTimer(true);
    $('tk-list').classList.add('hidden'); $('tk-tracker').classList.remove('hidden');
    /* التركيز على الحاوية لا على زر، كي تعمل اختصارات المسافة و Enter مباشرة */
    const box = $('tk-tracker'); box.tabIndex = -1; box.style.outline = 'none';
    renderTracker(); box.focus({ preventScroll: true }); scrollTo({ top: 0 });
  }
  function closeTracker() {
    stopTimer(true); S.pageId = null;
    $('tk-tracker').classList.add('hidden'); $('tk-list').classList.remove('hidden');
    renderList();
  }

  /* ---- المؤقت ---- */
  function setToggle(run) {
    const b = $('tk-timerToggle');
    b.innerHTML = icon(run ? 'pause' : 'play'); b.classList.toggle('run', run);
    b.title = run ? 'إيقاف المؤقت' : 'بدء المؤقت'; b.setAttribute('aria-label', b.title);
  }
  function sync() {
    if (!S.running || S.startedAt === null) return;
    const p = getPage(); if (!p) return;
    S.secs = Math.floor((Date.now() - S.startedAt) / 1000);
    $('tk-time').textContent = fmtTime(S.secs);
    if (S.secs >= limitOf(p).max) hitLimit();
  }
  function startTimer() {
    const p = getPage(); if (!p || p.status === 'completed' || S.running) return;
    if (S.secs >= limitOf(p).max) { hitLimit(); return; }
    $('tk-timerBox').classList.remove('limit');
    S.startedAt = Date.now() - S.secs * 1000; S.running = true;
    setToggle(true); sound('start'); UI.fx($('tk-timerToggle'));
    sync(); S.interval = setInterval(sync, 250);
    UI.announce('بدأ المؤقت.');
  }
  function stopTimer(silent = false) {
    const was = S.running;
    S.running = false; S.startedAt = null;
    clearInterval(S.interval); S.interval = null;
    setToggle(false);
    if (was && !silent) sound('pause');
  }
  function resetTimer(silent = false) {
    stopTimer(true); S.secs = 0;
    $('tk-timerBox').classList.remove('limit'); $('tk-time').textContent = fmtTime(0);
    if (!silent) { sound('click'); UI.announce('تمت إعادة ضبط المؤقت.'); }
  }
  function hitLimit() {
    const p = getPage(); if (!p) return;
    const lim = limitOf(p);
    S.secs = lim.max; stopTimer(true);
    $('tk-time').textContent = fmtTime(S.secs);
    $('tk-timerBox').classList.add('limit'); UI.fx($('tk-timerBox'), 'fx-shake'); sound('warning');
    UI.alert(`تم بلوغ الحد الأقصى: ${lim.rangeLabel}. أُوقِف المؤقت؛ يمكنك تسجيل التكرار الآن أو إعادة ضبط الوقت.`);
  }

  /* ---- الإجراءات ---- */
  function record() {
    const p = getPage(); if (!p || p.status === 'completed') return;
    const lim = limitOf(p), goal = goalOf(p);
    if (p.repetitions.length >= goal) { UI.alert('اكتمل العدد المطلوب لهذا الوجه. اضغط «إنهاء الوجه» لتأكيد الإنجاز.'); return; }
    if (S.running) sync();
    if (S.secs < lim.min) { UI.alert(`المدة (${toAr(S.secs)} ثانية) أقل من الحد الأدنى. المطلوب ${lim.rangeLabel}.`); return; }
    if (S.secs > lim.max) { UI.alert(`المدة تجاوزت الحد الأعلى: ${lim.rangeLabel}.`); return; }
    p.repetitions.push({ duration: S.secs, timestamp: Date.now(), session: p.session });
    saveData();
    const n = p.repetitions.length;
    resetTimer(true); renderTracker();
    sound(n >= goal ? 'complete' : 'success');
    UI.fx($('tk-record'));
    if (n >= goal) { UI.celebrate($('tk-record')); UI.alert('أكملت العدد المطلوب. اضغط «إنهاء الوجه» لتأكيد الإنجاز.'); }
    else UI.announce('تم تسجيل التكرار بنجاح.');
  }
  function switchSession(t) {
    const p = getPage(); if (!p || p.status === 'completed' || t === p.session) return;
    if (t === 2 && sessCount(p, 1) < 15) { UI.alert('لا يمكن الانتقال إلى الجلسة الثانية قبل إتمام ١٥ تكرارًا في الجلسة الأولى.'); return; }
    p.session = t; if (t === 2) p.maxSession = 2;
    saveData(); renderTracker(); sound('click');
  }
  function deleteRep(i) {
    const p = getPage(); if (!p || p.status === 'completed' || !p.repetitions[i]) return;
    UI.confirm({ title: 'حذف تكرار', message: 'هل تريد حذف هذا التكرار من السجل؟', okLabel: 'حذف', danger: true,
      onConfirm: () => { p.repetitions.splice(i, 1); saveData(); renderTracker(); } });
  }
  function resetPage() {
    const p = getPage(); if (!p || p.status === 'completed') return;
    UI.confirm({ title: 'إعادة ضبط التكرارات', message: 'سيُحذف سجل التكرارات لهذا الوجه ويعود إلى الجلسة الأولى. هل تريد المتابعة؟', okLabel: 'إعادة الضبط', danger: true,
      onConfirm: () => { p.repetitions = []; p.session = 1; p.maxSession = 1; saveData(); resetTimer(true); renderTracker(); } });
  }
  function finish() {
    const p = getPage(); if (!p) return;
    const goal = goalOf(p), count = p.repetitions.length;
    if (count < goal) { UI.alert(`لم يكتمل العدد المطلوب: ${toAr(count)}/${toAr(goal)}.`); return; }
    if (p.maxSession === 2) {
      const a = sessCount(p, 1), b = sessCount(p, 2);
      if (a < 15 || b < 15) { UI.alert(`عند استخدام جلستين يجب أن تضم كل جلسة ١٥ تكرارًا على الأقل. الجلسة الأولى: ${toAr(a)}، الجلسة الثانية: ${toAr(b)}.`); return; }
    }
    UI.confirm({ title: 'إنهاء الوجه', message: 'سيُوضع الوجه ضمن الأوجه المُنجزة. هل تريد التأكيد؟', okLabel: 'إنهاء الوجه',
      onConfirm: () => { p.status = 'completed'; saveData(); sound('complete'); UI.celebrate($('tk-finish')); closeTracker(); UI.toast('مبارك، تم إنجاز الوجه', 'star'); } });
  }
  function deletePage() {
    const p = getPage(); if (!p) return;
    UI.confirm({ title: 'حذف الوجه', message: `هل تريد حذف الوجه «${p.name}» نهائيًا؟`, okLabel: 'حذف الوجه', danger: true,
      onConfirm: () => { S.data.pages = S.data.pages.filter(x => x.id !== p.id); saveData(); closeTracker(); } });
  }
  function openAdd() { $('tk-pName').value = ''; $('tk-pType').value = 'full'; $('tk-pPath').value = 'new'; UI.open($('tk-addModal'), '#tk-pName'); }
  function addPage(e) {
    e.preventDefault();
    const name = norm($('tk-pName').value);
    if (!name) { $('tk-pName').focus(); return; }
    const p = { id: S.data.nextId++, name, type: $('tk-pType').value === 'half' ? 'half' : 'full', path: $('tk-pPath').value === 'mastery' ? 'mastery' : 'new', repetitions: [], session: 1, maxSession: 1, status: 'in-progress', createdAt: Date.now() };
    S.data.pages.push(p); saveData();
    UI.close($('tk-addModal')); renderList(); sound('success');
    openTracker(p.id);
  }

  /* اختصارات لوحة المفاتيح — تعمل فقط عندما تكون شاشة المتابعة مفتوحة */
  function onKey(e) {
    if (!isTrackerOpen() || UI.isOpen() || document.querySelector('.drawer.open')) return;
    const typing = ['INPUT', 'SELECT', 'BUTTON', 'TEXTAREA', 'A'].includes(e.target.tagName);
    if (e.key === 'Escape') { closeTracker(); return; }
    if (typing) return;
    if (e.key === 'Enter') record();
    else if (e.key === ' ') { e.preventDefault(); S.running ? stopTimer() : startTimer(); }
  }

  function init() {
    updateSoundBtn(); renderRules(); renderList();
    $('tk-sound').onclick = () => { S.sound = !S.sound; store.setRaw(CONFIG.soundKey, S.sound ? 'on' : 'off'); updateSoundBtn(); if (S.sound) sound('success'); };
    $('tk-add').onclick = openAdd;
    $('tk-pages').addEventListener('click', e => { if (e.target.closest('[data-add]')) openAdd(); });
    $('tk-addCancel').onclick = () => UI.close($('tk-addModal'));
    $('tk-addModal').addEventListener('click', e => { if (e.target.id === 'tk-addModal') UI.close(e.target); });
    $('tk-addForm').addEventListener('submit', addPage);
    $('tk-rulesToggle').onclick = () => {
      const hidden = $('tk-rules').classList.toggle('hidden');
      $('tk-rulesToggle').setAttribute('aria-expanded', String(!hidden));
      $('tk-rulesToggle').innerHTML = icon('question') + (hidden ? 'القواعد' : 'إخفاء القواعد');
      if (!hidden) $('tk-rules').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    $('tk-back').onclick = closeTracker;
    $('tk-s1').onclick = () => switchSession(1);
    $('tk-s2').onclick = () => switchSession(2);
    $('tk-timerToggle').onclick = () => S.running ? stopTimer() : startTimer();
    $('tk-timerReset').onclick = () => resetTimer(false);
    $('tk-record').onclick = record;
    $('tk-resetPage').onclick = resetPage;
    $('tk-delete').onclick = deletePage;
    $('tk-finish').onclick = finish;
    document.addEventListener('keydown', e => { if (Router.current() === 'takrar') onKey(e); });
    /* الرجوع إلى التبويب بعد غيابه: المؤقت يعتمد على الساعة فيُحدَّث فورًا */
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  }
  const summary = () => ({ total: S.data.pages.length, done: S.data.pages.filter(p => p.status === 'completed').length });
  return { init, summary, onLeave: () => stopTimer(true) };
})();

/* =====================================================================
   المصادر
   ===================================================================== */
const Sources = (() => {
  let built = false, list = [], idx = 0;
  const lb = () => $('lightbox');
  function build() {
    if (built) return; built = true;
    $$('[data-gallery]').forEach(g => {
      const dir = g.dataset.gallery === '.' ? '' : g.dataset.gallery + '/';
      g.innerHTML = g.dataset.files.split(',').map((f, i) =>
        `<button type="button" class="shot" data-src="${dir}${f}.png" data-cap="${g.dataset.title} — ${toAr(i + 1)}"><img src="${dir}${f}.png" alt="${g.dataset.title} — صورة ${toAr(i + 1)}" loading="lazy" decoding="async"><span class="cap">صورة ${toAr(i + 1)}${icon('zoom')}</span></button>`).join('');
    });
  }
  function show(i) {
    idx = (i + list.length) % list.length;
    const b = list[idx];
    $('lb-img').src = b.dataset.src; $('lb-img').alt = b.dataset.cap;
    $('lb-open').href = b.dataset.src;
    $('lb-cap').innerHTML = `${b.dataset.cap}<small>${toAr(idx + 1)} / ${toAr(list.length)}</small>`;
    $('lb-prev').hidden = $('lb-next').hidden = list.length < 2;
  }
  function open(b) {
    list = $$('.shot', b.parentElement); show(list.indexOf(b));
    lb().classList.add('open'); lb().setAttribute('aria-hidden', 'false'); UI.lock();
    $('lb-close').focus();
  }
  function close() {
    lb().classList.remove('open'); lb().setAttribute('aria-hidden', 'true'); UI.lock();
    list[idx]?.focus({ preventScroll: true });
  }
  function init() {
    document.addEventListener('click', e => { const b = e.target.closest('.shot'); if (b) open(b); });
    $('lb-close').onclick = close;
    $('lb-prev').onclick = () => show(idx - 1);
    $('lb-next').onclick = () => show(idx + 1);
    lb().addEventListener('click', e => { if (e.target === lb() || e.target.classList.contains('lb-stage')) close(); });
    document.addEventListener('keydown', e => {
      if (!lb().classList.contains('open')) return;
      if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); }
      else if (e.key === 'ArrowRight') show(idx - 1);
      else if (e.key === 'ArrowLeft') show(idx + 1);
    }, true);
    /* السحب أفقيًّا يقلّب الصور على الجوال */
    let sx = null;
    lb().addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    lb().addEventListener('touchend', e => {
      if (sx === null || list.length < 2) return;
      const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 60) show(idx + (dx > 0 ? 1 : -1));
    }, { passive: true });
    /* روابط الأقسام تمرّر الصفحة دون تغيير مسار التطبيق */
    $('v-sources').addEventListener('click', e => {
      const a = e.target.closest('.src-nav a'); if (!a) return;
      e.preventDefault(); document.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior: 'smooth' });
    });
  }
  return { init, build };
})();

/* =====================================================================
   الرئيسية
   ===================================================================== */
const Home = (() => {
  const PHASES = [
    { from: 1, to: 32, title: 'التأسيس', desc: 'حفظ وجهين يوميًّا مع تكرار الأمس والربط.' },
    { from: 33, to: 300, title: 'الحفظ بالجولات', desc: 'يُضاف ختم المحفوظ القديم كل ٦ أيام، وتكبر الجولة كلما تقدّم الحفظ.' },
    { from: 301, to: 320, title: 'التثبيت', desc: 'لا حفظ جديد — ربط ومراجعة حتى يرسخ المحفوظ.' }
  ];
  function render() {
    const p = Plan.summary(), t = Takrar.summary(), e = p.entry;
    const doneN = p.tasks.filter(x => x.done).length, all = p.tasks.length, full = all > 0 && doneN === all;
    const pct = all ? Math.round(doneN / all * 100) : 0;
    const memo = p.memo, kh = Math.round(memo / 604 * 100);
    const title = e.wajhFrom ? `سورة ${p.surah}` : 'مرحلة التثبيت والمراجعة';
    const pages = e.wajhFrom ? `الحفظ الجديد: الوجه ${range(e.wajhFrom, e.wajhTo)}` : 'لا حفظ جديد — ربط ومراجعة';
    $('h-today').innerHTML =
      `<div class="today-top">
        <div class="today-day"><small>اليوم</small><b>${toAr(p.day)}</b><i>من ${toAr(p.total)}</i></div>
        <div class="today-info">
          <div class="kicker"><span class="pill ${e.wajhFrom ? 'hifz' : 'fix'}">${e.wajhFrom ? icon('plan') + 'ورد اليوم' : icon('done') + 'التثبيت'}</span>${e.roundNum ? `<span class="pill round">${icon('round')}الجولة ${toAr(e.roundNum)}</span>` : ''}</div>
          <h2 id="h-todayTitle">${title}</h2>
          <div class="pages">${pages}</div>
        </div>
        <div class="ring${full ? ' full' : ''}" style="--p:${pct}" role="img" aria-label="أنجزت ${toAr(doneN)} من ${toAr(all)} مهام اليوم"><span><b>${toAr(doneN)}/${toAr(all)}</b><small>مهام اليوم</small></span></div>
        <div class="today-prog" aria-hidden="true"><span>مهام اليوم ${toAr(doneN)}/${toAr(all)}</span><div class="bar"><i style="width:${pct}%"></i></div></div>
      </div>
      <div class="today-tasks" role="group" aria-label="مهام اليوم — اضغط المهمة لتعليمها">${p.tasks.map(x => taskHTML(x.key, x.k, e, p.prev, x.done, true)).join('')}</div>
      ${full ? `<div class="today-done">${icon('trophy')}أتممت ورد اليوم كاملًا — تقبّل الله منك</div>` : ''}
      <div class="today-foot">
        <div class="khatma"><div class="row"><span>الختمة: ${toAr(memo)} من ${toAr(604)} وجهًا</span><span>${toAr(kh)}٪</span></div><div class="bar gold"><i style="width:${kh}%"></i></div></div>
        <div class="acts"><a class="btn gold" href="#/plan/today">${icon(doneN ? 'done' : 'plan')}${full ? 'عرض ورد اليوم' : doneN ? 'أكمل ورد اليوم' : 'تفاصيل ورد اليوم'}</a><a class="btn" href="#/takrar">${icon('takrar')}عدّاد التكرار</a></div>
      </div>`;
    const st = (href, cls, ic, num, lbl) => `<a class="stat glass ${cls}" href="${href}"><span class="ic">${icon(ic)}</span><span class="tx"><span class="num">${num}</span><span class="lbl">${lbl}</span></span></a>`;
    $('h-stats').innerHTML =
      st('#/plan/today', '', 'plan', toAr(memo), 'وجهًا محفوظًا')
      + st('#/plan/log', 'rose', 'round', fmtA(e.roundNum), 'الجولة الحالية')
      + st('#/plan/progress', 'gold', 'trophy', toAr(p.done), 'مهمة منجزة')
      + st('#/takrar', 'sky', 'takrar', `${toAr(t.done)} <small>/ ${toAr(t.total)}</small>`, 'أوجه أتممت تكرارها');
    $('h-phases').innerHTML = PHASES.map(ph => {
      const s = p.day > ph.to ? 'past' : p.day >= ph.from ? 'now' : '';
      const w = s === 'past' ? 100 : s === 'now' ? Math.round((p.day - ph.from + 1) / (ph.to - ph.from + 1) * 100) : 0;
      return `<div class="phase ${s}"><div class="ph-d">الأيام ${range(ph.from, ph.to)}</div><h3>${ph.title}</h3><p>${ph.desc}</p><div class="ph-bar"><i style="width:${w}%"></i></div></div>`;
    }).join('');
  }
  function init() {
    $('h-today').addEventListener('change', e => { const k = e.target.dataset.key; if (k) { Plan.toggle(k, e.target.checked); refocus('#h-today', k); } });
    Plan.onChange(() => { if (Router.current() === 'home') render(); });
  }
  return { init, render };
})();

/* =====================================================================
   التوجيه بين الأقسام
   ===================================================================== */
const Router = (() => {
  const VIEWS = ['home', 'plan', 'takrar', 'sources'];
  let cur = null;
  function go() {
    let [view, sub] = location.hash.replace(/^#\/?/, '').split('/');
    /* صفحة النية ملف مستقل؛ نحوّل الروابط القديمة إليها */
    if (view === 'mind') { location.replace('niyyah.html'); return; }
    /* الرابط القديم لإعدادات الخطة يفتح لوحة الإعدادات */
    if (view === 'plan' && sub === 'settings') { history.replaceState(null, '', '#/plan/today'); sub = 'today'; setTimeout(() => Shell.open(), 50); }
    if (!VIEWS.includes(view)) view = 'home';
    if (cur === 'takrar' && view !== 'takrar') Takrar.onLeave();
    const changed = view !== cur;
    cur = view;
    VIEWS.forEach(v => $('v-' + v).classList.toggle('active', v === view));
    Shell.setActive(view);
    if (view === 'plan') Plan.tab(sub || 'today');
    if (view === 'home') Home.render();
    if (view === 'sources') Sources.build();
    const t = $('v-' + view).dataset.title;
    document.title = view === 'home' ? t : t + ' · حفظ القرآن الكريم';
    if (changed) { scrollTo({ top: 0 }); return; }
    /* تبديل تبويب فرعي: نُظهر أول المحتوى أسفل الشريطين الملتصقين إن كان قد مُرِّر بعيدًا */
    const panel = document.querySelector('#v-' + view + ' .panel.active');
    if (panel) {
      const tabs = $('p-tabs'), stick = parseFloat(getComputedStyle(tabs).top) || 0;
      const y = panel.getBoundingClientRect().top + scrollY - stick - tabs.offsetHeight - 12;
      if (scrollY > y) scrollTo({ top: Math.max(0, y), behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
  }
  function init() {
    addEventListener('hashchange', go);
    go();
  }
  return { init, current: () => cur };
})();

/* بيانات صفحتَي «الحفظ الثابت» المحذوفتين */
store.del('hifzWS', 'tasmiChk');

Digits.init();
Plan.init();
Takrar.init();
Sources.init();
Home.init();
Router.init();
