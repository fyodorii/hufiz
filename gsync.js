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
  anchor.parentNode.insertBefore(sec, anchor);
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
  function applyBackup(b) {
    const data = b && b.data;
    if (!data || typeof data !== 'object') throw new Error('bad');
    backupKeys().forEach(k => ls.del(k));
    Object.entries(data).forEach(([k, v]) => { if (PREFIXES.some(p => k.startsWith(p)) && typeof v === 'string') ls.set(k, v); });
    meta.lastSave = b.savedAt || meta.lastSave; meta.dirty = false; saveMeta();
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

  lastSnap = snapStr();
  render();
  return { saveNow: () => run(() => saveNow(false)), status: () => ({ ...meta, live: !!token && Date.now() < tokenExp }) };
})();
