/* =====================================================================
   النسخ الاحتياطي في Google Drive (مثل تطبيقات الأذكار)
   - يحفظ بيانات التطبيق كلها (خطة الحفظ، التكرار، الإعدادات) في ملف واحد
     داخل مجلد التطبيق المخفي في Google Drive للمستخدم (appDataFolder):
     لا يراه في ملفاته، ولا يصل التطبيق إلى غيره من ملفات Drive.
   - الحفظ التلقائي: ما دام الحساب متصلًا في هذه الجلسة، تُرفع التغييرات
     بعد ثوانٍ من حدوثها وعند مغادرة التطبيق.
   - الاستعادة: تنزيل النسخة وكتابتها فوق بيانات هذا الجهاز ثم إعادة التحميل.
   لا خادم لنا: الاتصال من المتصفح إلى Google مباشرة.

   المعرّف هو نفسه معرّف تطبيق الأذكار (fyodorii/athkar ← js/config.js)، ومصدره
   https://fyodorii.github.io مأذون له فيه. الدخول بنافذة Google المنبثقة يكفيه إذن
   المصدر هذا، فلا يحتاج أي إعداد جديد في Google Cloud. ملف النسخة اسمه مختلف عن ملف
   الأذكار، فلا يختلطان في مجلد التطبيق.
   ===================================================================== */
const GOOGLE_CLIENT_ID = '1076457962437-sut610crfbqicgjbegt7pvkjbl3ma1ss.apps.googleusercontent.com';

const GSync = (() => {
  'use strict';
  const SCOPE = 'https://www.googleapis.com/auth/drive.appdata email';
  const FILE = 'hufiz-backup.json';
  const PREFIXES = ['wajhan', 'takrar', 'hufiz-'];
  const META = 'hufiz-gsync';          /* بيانات المزامنة نفسها لا تُنسخ */
  const AUTO_DELAY = 4000;

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
    keys() { try { return Object.keys(localStorage); } catch (e) { return []; } }
  };
  const meta = (() => { try { return JSON.parse(ls.get(META)) || {}; } catch (e) { return {}; } })();
  const saveMeta = () => ls.set(META, JSON.stringify(meta));

  let token = null, tokenExp = 0, tokenClient = null, pending = null, fileId = meta.fileId || null;
  let busy = false, timer = null, lastSnap = null;

  /* ---------- البيانات ---------- */
  const backupKeys = () => ls.keys().filter(k => k !== META && PREFIXES.some(p => k.startsWith(p)));
  function snapshot() {
    const data = {};
    backupKeys().sort().forEach(k => { data[k] = ls.get(k); });
    return data;
  }
  const snapStr = () => JSON.stringify(snapshot());
  const hasLocalData = () => backupKeys().some(k => k === 'wajhan-plan-data-v3' || k === 'takrar_final_data_v1');

  /* ---------- الواجهة ---------- */
  const ui = (typeof UI !== 'undefined') ? UI : null;
  const toast = m => ui ? ui.toast(m) : null;
  const alertBox = (m, t) => ui ? ui.alert(m, t) : window.alert(m);
  const confirmBox = (o) => ui ? ui.confirm(o) : (window.confirm(o.message) && o.onConfirm());
  const fmt = s => (typeof Digits !== 'undefined' ? Digits.fmt(String(s)) : String(s));
  const icon = n => Shell.icon(n);
  const cloudSvg = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6 1.4A3.4 3.4 0 0 0 7 18.5z"/></svg>';

  const sec = document.createElement('section');
  sec.className = 'set-sec gs';
  sec.innerHTML = `
    <h4>${cloudSvg} النسخ الاحتياطي في Google</h4>
    <p class="hint">احفظ خطة الحفظ والتكرار والإعدادات في حسابك على Google Drive، واسترجعها على أي جهاز.</p>
    <div class="gs-acc" id="gsAcc" hidden><span class="gs-dot"></span><span class="gs-who"><b id="gsEmail"></b><small id="gsStatus"></small></span></div>
    <div class="gs-btns">
      <button type="button" class="gs-main" id="gsConnect">${cloudSvg} ربط حساب Google</button>
      <button type="button" id="gsSave" hidden>${cloudSvg} حفظ الآن</button>
      <button type="button" id="gsRestore" hidden>${icon('reset')} استعادة</button>
    </div>
    <label class="gs-auto" id="gsAutoRow" hidden><input type="checkbox" id="gsAuto"> حفظ تلقائي عند كل تغيير</label>
    <button type="button" class="gs-link" id="gsOut" hidden>إلغاء الربط</button>
    <p class="hint gs-off" id="gsOff" hidden>هذه الميزة غير مفعّلة بعد في هذه النسخة من الموقع.</p>`;
  const anchor = document.querySelector('#settingsPanel .set-actions');
  anchor.after(sec);
  const $ = id => document.getElementById(id);

  function timeAgo(iso) {
    if (!iso) return 'لم يُحفظ بعد';
    const d = new Date(iso);
    const same = d.toDateString() === new Date().toDateString();
    const t = d.toLocaleTimeString('ar', { hour: 'numeric', minute: '2-digit' });
    return 'آخر حفظ: ' + (same ? 'اليوم ' + t : d.toLocaleDateString('ar', { day: 'numeric', month: 'long' }) + ' ' + t);
  }
  function render(status) {
    const linked = !!meta.email;
    const live = !!token && Date.now() < tokenExp;
    $('gsOff').hidden = !!GOOGLE_CLIENT_ID;
    $('gsConnect').hidden = linked && live;
    $('gsConnect').innerHTML = cloudSvg + (linked ? ' متابعة المزامنة' : ' ربط حساب Google');
    $('gsConnect').disabled = !GOOGLE_CLIENT_ID || busy;
    $('gsAcc').hidden = !linked;
    $('gsEmail').textContent = meta.email || '';
    $('gsStatus').textContent = fmt(status || (busy ? 'جارٍ الاتصال…' : timeAgo(meta.lastSave) + (live ? '' : ' · غير متصل الآن')));
    sec.classList.toggle('live', live);
    ['gsSave', 'gsRestore'].forEach(id => { $(id).hidden = !linked; $(id).disabled = busy; });
    $('gsAutoRow').hidden = !linked; $('gsAuto').checked = meta.auto !== false;
    $('gsOut').hidden = !linked;
    const btn = document.getElementById('settingsBtn');
    if (btn) btn.classList.toggle('gs-dirty', linked && meta.auto !== false && !!meta.dirty);
  }

  /* ---------- الاتصال بـ Google ---------- */
  let gisLoading = null;
  function loadGis() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    if (gisLoading) return gisLoading;
    gisLoading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = res; s.onerror = () => { gisLoading = null; rej(new Error('offline')); };
      document.head.appendChild(s);
    });
    return gisLoading;
  }
  /* يُستدعى من ضغطة المستخدم (المتصفح يمنع النوافذ المنبثقة بغير ذلك) */
  async function getToken(interactive) {
    if (token && Date.now() < tokenExp - 60000) return token;
    if (!GOOGLE_CLIENT_ID) throw new Error('noclient');
    await loadGis();
    if (!tokenClient) {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID, scope: SCOPE,
        callback: r => {
          const p = pending; pending = null;
          if (r.error || !r.access_token) return p?.rej(new Error(r.error || 'denied'));
          token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000;
          p?.res(token);
        },
        error_callback: e => { const p = pending; pending = null; p?.rej(new Error(e.type || 'popup')); }
      });
    }
    return new Promise((res, rej) => {
      pending = { res, rej };
      tokenClient.requestAccessToken({ prompt: interactive && !meta.email ? 'consent' : '', login_hint: meta.email || undefined });
    });
  }
  async function api(url, opts = {}) {
    const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + token, ...(opts.headers || {}) } });
    if (r.status === 401) { token = null; throw new Error('expired'); }
    if (!r.ok) throw new Error('http ' + r.status);
    return r;
  }
  async function findFile() {
    if (fileId) return fileId;
    const q = encodeURIComponent(`name='${FILE}' and trashed=false`);
    const r = await api(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc`);
    const f = (await r.json()).files?.[0];
    fileId = f ? f.id : null; meta.fileId = fileId; saveMeta();
    return fileId;
  }
  async function upload(body) {
    const id = await findFile();
    if (id) {
      await api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
      return;
    }
    const boundary = 'hufiz' + Math.random().toString(36).slice(2);
    const metaPart = JSON.stringify({ name: FILE, parents: ['appDataFolder'], mimeType: 'application/json' });
    const multi = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metaPart}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
    const r = await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body: multi });
    fileId = (await r.json()).id; meta.fileId = fileId; saveMeta();
  }
  async function download() {
    const id = await findFile();
    if (!id) return null;
    const r = await api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
    return r.json();
  }

  /* ---------- العمليات ---------- */
  const errMsg = e => ({
    offline: 'لا يوجد اتصال بالإنترنت. البيانات محفوظة على جهازك، وتُرفع عند الاتصال.',
    noclient: 'الميزة غير مفعّلة بعد في هذه النسخة من الموقع.',
    popup_closed: 'أُغلقت نافذة Google قبل إتمام الربط.',
    popup_failed_to_open: 'منع المتصفح نافذة Google. اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة.',
    access_denied: 'لم تُمنح الصلاحية. يحتاج التطبيق إذن الوصول إلى مجلده في Google Drive فقط.'
  }[e.message] || (navigator.onLine === false ? 'لا يوجد اتصال بالإنترنت.' : 'تعذّر الاتصال بـ Google. حاول مرة أخرى.'));

  async function run(fn, interactive = true) {
    if (busy) return;
    busy = true; render();
    try { await getToken(interactive); await fn(); }
    catch (e) { if (interactive) alertBox(errMsg(e), 'Google Drive'); }
    finally { busy = false; render(); }
  }
  async function ensureEmail() {
    if (meta.email) return;
    try {
      const r = await api('https://www.googleapis.com/oauth2/v3/userinfo');
      meta.email = (await r.json()).email || 'حساب Google';
    } catch (e) { meta.email = 'حساب Google'; }
    saveMeta();
  }
  async function saveNow(silent) {
    const body = JSON.stringify({ app: 'hufiz', version: 1, savedAt: new Date().toISOString(), data: snapshot() });
    await upload(body);
    lastSnap = snapStr(); meta.lastSave = new Date().toISOString(); meta.dirty = false; saveMeta();
    if (!silent) toast('حُفظت نسختك في Google Drive');
  }
  function applyBackup(b, fromFile = false) {
    const data = b && b.data;
    if (!data || typeof data !== 'object') throw new Error('bad');
    backupKeys().forEach(k => ls.del(k));
    Object.entries(data).forEach(([k, v]) => { if (PREFIXES.some(p => k.startsWith(p)) && typeof v === 'string') ls.set(k, v); });
    /* من ملف: تختلف البيانات عن نسخة Google، فتُرفع عند الاتصال التالي */
    if (fromFile) { if (meta.email) meta.dirty = true; }
    else { meta.lastSave = b.savedAt || meta.lastSave; meta.dirty = false; }
    saveMeta();
    location.reload();
  }
  function askRestore(b) {
    const when = b.savedAt ? new Date(b.savedAt).toLocaleString('ar', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) : '';
    confirmBox({
      title: 'استعادة من Google', okLabel: 'استعادة', danger: true,
      message: fmt(`ستُستبدل بيانات هذا الجهاز بالنسخة المحفوظة${when ? ' بتاريخ ' + when : ''}. هل تريد المتابعة؟`),
      onConfirm: () => { try { applyBackup(b); } catch (e) { alertBox('النسخة المحفوظة غير صالحة.', 'Google Drive'); } }
    });
  }

  async function connect() {
    const first = !meta.email;
    await run(async () => {
      await ensureEmail();
      const b = await download();
      if (b && first && !hasLocalData()) { askRestore(b); return; }      /* جهاز جديد: نعرض الاستعادة */
      if (b && first) {
        confirmBox({
          title: 'توجد نسخة سابقة', okLabel: 'استعادة النسخة',
          message: 'في حسابك نسخة محفوظة من قبل، وعلى هذا الجهاز بيانات أيضًا. استعد النسخة المحفوظة، أو اختر «إلغاء» ثم «حفظ الآن» لتحلّ بيانات هذا الجهاز محلها.',
          onConfirm: () => { try { applyBackup(b); } catch (e) {} }
        });
        return;
      }
      if (!b || meta.dirty) await saveNow(true);
      toast('تم ربط حسابك في Google');
    });
  }

  /* ---------- الحفظ التلقائي ---------- */
  function check() {
    if (!meta.email || meta.auto === false) return;
    const s = snapStr();
    if (lastSnap === null) { lastSnap = s; return; }
    if (s === lastSnap) return;
    lastSnap = s;                       /* لا نعيد ضبط المؤقت إلا عند تغيير جديد */
    meta.dirty = true; saveMeta(); render();
    clearTimeout(timer);
    timer = setTimeout(autoSave, AUTO_DELAY);
  }
  async function autoSave() {
    if (!meta.dirty || busy || !token || Date.now() >= tokenExp - 60000 || navigator.onLine === false) return;
    busy = true;
    try { await saveNow(true); } catch (e) { /* تبقى «dirty» وتُحاول لاحقًا */ }
    finally { busy = false; render(); }
  }
  /* لا يطلق localStorage حدثًا في الصفحة نفسها، فنقارن بلقطة دورية رخيصة */
  setInterval(check, 3000);
  addEventListener('storage', check);
  addEventListener('online', autoSave);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { check(); autoSave(); } });

  /* ---------- الأزرار ---------- */
  $('gsConnect').onclick = connect;
  $('gsSave').onclick = () => run(() => saveNow(false));
  $('gsRestore').onclick = () => run(async () => {
    const b = await download();
    if (!b) { alertBox('لا توجد نسخة محفوظة في حسابك بعد.', 'Google Drive'); return; }
    askRestore(b);
  });
  $('gsAuto').onchange = e => { meta.auto = e.target.checked; saveMeta(); if (meta.auto) check(); render(); };
  $('gsOut').onclick = () => confirmBox({
    title: 'إلغاء ربط Google', okLabel: 'إلغاء الربط', danger: true,
    message: 'سيتوقف الحفظ في Google على هذا الجهاز. تبقى بياناتك على الجهاز، وتبقى النسخة المحفوظة في حسابك.',
    onConfirm: () => {
      if (token && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(token, () => {});
      token = null; fileId = null; ls.del(META); Object.keys(meta).forEach(k => delete meta[k]);
      render(); toast('أُلغي الربط');
    }
  });

  /* =====================================================================
     ملف النسخة الاحتياطية (بلا حساب) ومسح البيانات
     ملف واحد لكل بيانات التطبيق. الاسترجاع يقبل كذلك ملفات النسخ القديمة
     (wajhan-data.json من المنهاج، takrar-backup-….json من التكرار).
     ===================================================================== */
  const fileSvg = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3.5V8h4.5"/><path d="M12 11v6M9.5 14.5 12 17l2.5-2.5"/></svg>';
  const openSvg = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3.5V8h4.5"/><path d="M12 17v-6M9.5 13.5 12 11l2.5 2.5"/></svg>';
  const trashSvg = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16M9.5 6.5V4h5v2.5M6.5 6.5l1 13.5h9l1-13.5M10 10.5v6M14 10.5v6"/></svg>';
  const fsec = document.createElement('section');
  fsec.className = 'set-sec gs';
  fsec.innerHTML = `
    <h4>${fileSvg} ملف النسخة الاحتياطية</h4>
    <p class="hint">بلا حساب: نزّل ملفًا فيه كل بياناتك واحفظه حيث شئت (الملفات، iCloud، واتساب…)، ثم استرجعه على أي جهاز.</p>
    <div class="gs-btns">
      <button type="button" id="bkDown">${fileSvg} تنزيل نسخة</button>
      <button type="button" id="bkUp">${openSvg} استرجاع من ملف</button>
    </div>
    <input type="file" id="bkInput" accept="application/json,.json" hidden>`;
  const dsec = document.createElement('section');
  dsec.className = 'set-sec gs gs-danger';
  dsec.innerHTML = `
    <h4>${trashSvg} البدء من جديد</h4>
    <p class="hint">يمسح خطة الحفظ وسجل الإنجاز وأوجه التكرار من هذا الجهاز. لا يمس نسختك في Google ولا ملفاتك.</p>
    <button type="button" class="gs-wipe" id="bkWipe">${trashSvg} مسح بيانات الحفظ والتكرار</button>`;
  sec.after(fsec, dsec);

  const DATA_KEYS = ['wajhan-plan-data-v3', 'qdone', 'takrar_final_data_v1'];
  async function downloadFile() {
    const d = new Date(), stamp = d.toISOString().slice(0, 10);
    const name = `hufiz-backup-${stamp}.json`;
    const body = JSON.stringify({ app: 'hufiz', version: 1, savedAt: d.toISOString(), data: snapshot() }, null, 2);
    const file = new File([body], name, { type: 'application/json' });
    /* الجوال (ولا سيما الآيفون): لوحة المشاركة تتيح «حفظ في الملفات» */
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'نسخة احتياطية — حفظ القرآن' }); toast('جاهزة للحفظ'); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('نُزّلت النسخة الاحتياطية');
  }
  /* يحوّل أي ملف نسخة نعرفه إلى { data: {مفتاح: نص} } */
  function readBackup(j) {
    if (j && j.app === 'hufiz' && j.data && typeof j.data === 'object') return j;
    if (j && typeof j === 'object' && !Array.isArray(j) && (j.checks !== undefined || j.currentDay !== undefined))
      return { data: { ...snapshot(), 'wajhan-plan-data-v3': JSON.stringify(j) }, label: 'خطة الحفظ' };
    const t = j && (j.data && Array.isArray(j.data.pages) ? j.data : Array.isArray(j.pages) ? j : null);
    if (t) return { data: { ...snapshot(), 'takrar_final_data_v1': JSON.stringify(t) }, label: 'برنامج التكرار' };
    return null;
  }
  $('bkDown').onclick = downloadFile;
  $('bkUp').onclick = () => $('bkInput').click();
  $('bkInput').onchange = e => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { alertBox('الملف كبير جدًّا على أن يكون نسخة احتياطية.', 'استرجاع'); return; }
    const r = new FileReader();
    r.onload = () => {
      let b = null;
      try { b = readBackup(JSON.parse(String(r.result))); } catch (err) { b = null; }
      if (!b) { alertBox('هذا الملف ليس نسخة احتياطية صالحة لهذا التطبيق.', 'استرجاع'); return; }
      confirmBox({
        title: 'استرجاع من ملف', okLabel: 'استرجاع', danger: true,
        message: b.label ? `سيُستبدل «${b.label}» على هذا الجهاز بما في الملف. هل تريد المتابعة؟`
                         : 'ستُستبدل بيانات هذا الجهاز كلها بما في الملف. هل تريد المتابعة؟',
        onConfirm: () => { try { applyBackup(b, true); } catch (err) { alertBox('تعذّر الاسترجاع.', 'استرجاع'); } }
      });
    };
    r.onerror = () => alertBox('تعذّرت قراءة الملف.', 'استرجاع');
    r.readAsText(f, 'UTF-8');
  };
  $('bkWipe').onclick = () => confirmBox({
    title: 'مسح البيانات', okLabel: 'مسح نهائيًّا', danger: true,
    message: 'سيُمسح من هذا الجهاز: خطة الحفظ وسجل الإنجاز وأوجه التكرار. الإعدادات والخطوط تبقى. هل أنت متأكد؟',
    onConfirm: () => { DATA_KEYS.forEach(k => ls.del(k)); if (meta.email) { meta.dirty = true; saveMeta(); } location.reload(); }
  });

  lastSnap = snapStr();
  render();
  return { saveNow: () => run(() => saveNow(false)), status: () => ({ ...meta, live: !!token && Date.now() < tokenExp }) };
})();
