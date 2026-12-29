/* =====================================================================
   النسخ الاحتياطي في Google Drive — بالطريقة نفسها التي في تطبيق الأذكار
   (fyodorii/athkar ← js/google.js):
   - الدخول بالانتقال إلى صفحة Google ثم الرجوع (يعمل في تطبيق الشاشة الرئيسية
     على الآيفون حيث لا تعمل النوافذ المنبثقة). عنوان الرجوع المسجّل في Google:
     https://fyodorii.github.io/hufiz/
   - الدخول الدائم: خادم تطبيق الأذكار (PUSH_URL) يحفظ «رمز التجديد» ويعطي التطبيق
     إذنًا جديدًا كلما انتهت الساعة، فيبقى الحفظ التلقائي دائمًا. الجهاز يحفظ مفتاحًا
     عشوائيًّا فقط (gkey). إن لم يكن الخادم جاهزًا، أو كان لا يقبل عنوان هذا التطبيق، يكون
     الدخول لساعة ثم يُطلب من جديد.
   - البيانات في ملف واحد داخل مجلد التطبيق المخفي في Drive (appDataFolder)،
     واسمه مختلف عن ملف الأذكار فلا يختلطان.
   التقاط الرجوع من Google يتم في shell.js قبل أن يقرأ التطبيق العنوان.
   ===================================================================== */
const GOOGLE_CLIENT_ID = '1076457962437-sut610crfbqicgjbegt7pvkjbl3ma1ss.apps.googleusercontent.com';
const PUSH_URL = 'https://mawaqit-reminders.mawaqit-athkar.workers.dev';

const GSync = (() => {
  'use strict';
  const SCOPE = 'openid email profile https://www.googleapis.com/auth/drive.appdata';
  const API = 'https://www.googleapis.com';
  const FILE = 'hufiz-backup.json';
  const PREFIXES = ['wajhan', 'takrar', 'hufiz-'];
  const META = 'hufiz-gsync';                 /* كل ما يبدأ بهذا لا يُنسخ */
  const STATE = 'hufiz-gsync-state', RETURN = 'hufiz-gsync-return';
  const AUTO_DELAY = 4000, RETRY = 60000;

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
    keys() { try { return Object.keys(localStorage); } catch (e) { return []; } }
  };
  const readJson = k => { try { return JSON.parse(ls.get(k)) || null; } catch (e) { return null; } };
  /* { email, token, expires, gkey, fileId, lastSave, auto, dirty, device, remoteTime, hold }
     device: معرّف عشوائي لهذا الجهاز يُكتب في النسخة، فتُعرف نسخة الجهاز الآخر.
     remoteTime: تاريخ آخر نسخةٍ في Drive حفظها هذا الجهاز أو استعادها.
     hold: في الحساب نسخةٌ لم يقرّر صاحبها شأنها (بعد المسح، أو من جهاز آخر)، فلا يُحفظ فوقها
     شيء تلقائيًّا حتى يختار «حفظ الآن» أو «استعادة». */
  const meta = readJson(META) || {};
  const keep = patch => { Object.assign(meta, patch); ls.set(META, JSON.stringify(meta)); };
  const within = ms => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(ms) } : {}); /* لا ينتظر اتصالًا معلّقًا */
  const hasToken = () => !!meta.token && meta.expires > Date.now() + 60000;

  let busy = false, timer = null, lastSnap = null;

  /* ---------- البيانات ---------- */
  const backupKeys = () => ls.keys().filter(k => !k.startsWith(META) && PREFIXES.some(p => k.startsWith(p)));
  function snapshot() {
    const data = {};
    backupKeys().sort().forEach(k => { data[k] = ls.get(k); });
    return data;
  }
  const snapStr = () => JSON.stringify(snapshot());
  const hasLocalData = () => backupKeys().some(k => k === 'wajhan-plan-data-v3' || k === 'takrar_final_data_v1' || k === 'hufiz-itqan');

  /* ---------- الواجهة ---------- */
  const ui = (typeof UI !== 'undefined') ? UI : null;
  const toast = m => ui ? ui.toast(m) : null;
  const alertBox = (m, t) => ui ? ui.alert(m, t) : window.alert(m);
  const confirmBox = (o) => ui ? ui.confirm(o) : (window.confirm(o.message) && o.onConfirm());
  const fmt = s => (typeof Digits !== 'undefined' ? Digits.fmt(String(s)) : String(s));
  const icon = n => Shell.icon(n);
  const cloudSvg = Shell.icon('cloud');

  const sec = document.createElement('section');
  sec.className = 'set-sec gs';
  sec.innerHTML = `
    <h4>${cloudSvg} النسخ الاحتياطي في Google</h4>
    <p class="hint">احفظ خطة الحفظ والتكرار والإعدادات في حسابك على Google Drive، واسترجعها على أي جهاز.</p>
    <div class="gs-acc" id="gsAcc" hidden><span class="gs-dot"></span><span class="gs-who"><b id="gsEmail"></b><small id="gsStatus"></small></span></div>
    <div class="gs-btns">
      <button type="button" class="gs-main" id="gsConnect">${cloudSvg} الدخول بحساب Google</button>
      <button type="button" id="gsSave" hidden>${cloudSvg} حفظ الآن</button>
      <button type="button" id="gsRestore" hidden>${icon('reset')} استعادة</button>
    </div>
    <label class="gs-auto" id="gsAutoRow" hidden><input type="checkbox" id="gsAuto"> حفظ تلقائي عند كل تغيير</label>
    <button type="button" class="gs-link" id="gsOut" hidden>تسجيل الخروج</button>`;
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
    const live = hasToken() || !!meta.gkey;
    $('gsConnect').hidden = linked && live;
    $('gsConnect').innerHTML = cloudSvg + (linked ? ' متابعة المزامنة' : ' الدخول بحساب Google');
    $('gsConnect').disabled = busy;
    $('gsAcc').hidden = !linked;
    $('gsEmail').textContent = meta.email || '';
    $('gsStatus').textContent = fmt(status || (busy ? 'جارٍ الاتصال…'
      : meta.hold ? 'الحفظ التلقائي متوقف: في حسابك نسخة أخرى. اختر «استعادة» لتأخذها، أو «حفظ الآن» لتحلّ بيانات هذا الجهاز محلها.'
      : timeAgo(meta.lastSave) + (meta.gkey ? '' : live ? '' : ' · سجّل الدخول للمتابعة')));
    sec.classList.toggle('live', live);
    ['gsSave', 'gsRestore'].forEach(id => { $(id).hidden = !linked; $(id).disabled = busy; });
    $('gsAutoRow').hidden = !linked; $('gsAuto').checked = meta.auto !== false;
    $('gsOut').hidden = !linked;
    /* زر القائمة على الجوال وزر الإعدادات على الكمبيوتر، و«الإعدادات» داخل القائمة */
    const left = linked && (!!meta.hold || (meta.auto !== false && !!meta.dirty));
    ['menuBtn', 'settingsBtn', 'drSettings'].forEach(id => $(id)?.classList.toggle('gs-dirty', left));
  }

  /* ---------- الخادم الذي يُبقي الدخول (خادم تطبيق الأذكار) ---------- */
  let serverReady = null;
  async function lastingReady() {
    if (serverReady !== null) return serverReady;
    try {
      serverReady = !!(PUSH_URL && (await (await fetch(`${PUSH_URL}/google/ready`, within(8000))).json()).ready);
      /* والخادم قد يكون جاهزًا ولا يقبل عنوان رجوعنا (يقبل عنوان تطبيق الأذكار وحده): يُسأل
         برمزٍ فارغ، فإن ردّ 'code' فقد ردّ العنوان، وإلا فقد قبله وسأل Google عن الرمز */
      if (serverReady) await server('exchange', { code: '', redirect_uri: redirectUri() }).catch(e => { if (e.message === 'net') throw e; if (e.message === 'code') serverReady = false; });
    } catch (e) { serverReady = null; return false; }   /* لم يصل الجواب: يُسأل في المرة التالية */
    return serverReady;
  }
  async function server(path, body, tries = 1) {
    let res;
    for (let i = 1; ; i++) {
      try { res = await fetch(`${PUSH_URL}/google/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), ...within(20000) }); break; }
      catch (e) { if (i >= tries) throw new Error('net'); }
      /* الآيفون يقطع الاتصال أحيانًا لحظة الرجوع إلى التطبيق */
      await new Promise(r => setTimeout(r, 1200 * i));
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'server'), { status: res.status });
    return data;
  }
  /* إذن صالح: المحفوظ، أو جديد من الخادم. false = يلزم الدخول من جديد */
  async function ensureToken() {
    if (hasToken()) return true;
    if (!meta.gkey) return false;
    try {
      const t = await server('refresh', { key: meta.gkey });
      keep({ token: t.access_token, expires: Date.now() + t.expires_in * 1000 });
      return true;
    } catch (e) {
      if (e.status !== 401) throw e;              /* انقطاع: الدخول باقٍ، فلا يُطلب من جديد */
      keep({ gkey: '' });                         /* سُحب الإذن */
      return false;
    }
  }

  /* ---------- الدخول: الانتقال إلى Google ثم الرجوع ---------- */
  /* عنوان الرجوع ثابت: مجلد الموقع (https://fyodorii.github.io/hufiz/) */
  const redirectUri = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  /* hour: دخولٌ لساعة لا يمرّ بالخادم، إن تعذّر الدخول الدائم */
  async function signIn(after, hour = false) {
    const lasting = !hour && await lastingReady();
    const nonce = [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, '0')).join('');
    const file = location.pathname.split('/').pop();
    ls.set(STATE, JSON.stringify({ nonce, file: file === 'niyyah.html' ? file : '', hash: location.hash, after, first: !meta.email }));
    const q = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri(),
      response_type: lasting ? 'code' : 'token', scope: SCOPE,
      include_granted_scopes: 'true', state: nonce,
      ...(lasting ? { access_type: 'offline', prompt: 'consent select_account' } : { prompt: 'select_account' }),
      ...(meta.email ? { login_hint: meta.email } : {})
    });
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + q);
  }
  /* بعد الرجوع: shell.js وضع جواب Google في RETURN ونظّف العنوان */
  async function finishSignIn() {
    const r = readJson(RETURN); if (!r) return;
    ls.del(RETURN);
    const st = readJson(STATE) || {}; ls.del(STATE);
    if (!r.state || r.state !== st.nonce) { alertBox('تعذّر التحقق من الدخول، حاول مرة أخرى.', 'Google'); return; }
    if (r.error) { if (r.error !== 'access_denied') alertBox('تعذّر الدخول بحساب Google.', 'Google'); else toast('لم يُسمح بالدخول'); return; }
    busy = true; render();
    try {
      if (r.code) {
        let t;
        try { t = await server('exchange', { code: r.code, redirect_uri: redirectUri() }, 3); }
        catch (e) { busy = false; render(); exchangeFailed(e, st.after); return; }
        keep({ token: t.access_token, expires: Date.now() + t.expires_in * 1000, gkey: t.key || meta.gkey || '' });
      } else if (r.access_token) {
        keep({ token: r.access_token, expires: Date.now() + Number(r.expires_in || 3600) * 1000 });
      }
      if (!hasToken()) throw new Error('token');
      /* قد يدخل بحسابٍ غير السابق، ولذلك الحساب نسخته وحده */
      const me = await (await call('/oauth2/v3/userinfo')).json(), email = me.email || meta.email || 'حساب Google';
      if (meta.email && email !== meta.email) { st.first = true; st.after = 'connect'; keep({ fileId: '', lastSave: '', remoteTime: '' }); }
      keep({ email, auto: meta.auto ?? true, ...(st.first ? { hold: true } : {}) });
    } catch (e) { busy = false; render(); alertBox(errMsg(e), 'Google'); return; }
    busy = false; render();
    Shell.open();
    setTimeout(() => sec.scrollIntoView({ block: 'start' }), 350);   /* إلى قسم Google، لا إلى أول الإعدادات */
    if (st.after === 'save') return act(() => saveNow(false));
    if (st.after === 'restore') return act(restoreAsk);
    return act(() => afterConnect(st.first));
  }

  /* الدخول تمّ عند Google ولم يُكمله الخادم: يُذكر السبب، ويُعرض دخولٌ لساعة لا يحتاج إليه */
  function exchangeFailed(e, after) {
    const why = e.message;
    if (why === 'invalid_grant') { alertBox('انتهت صلاحية رمز الدخول قبل إكماله. افتح الإعدادات واضغط «الدخول بحساب Google» مرة أخرى.', 'Google'); return; }
    confirmBox({
      title: 'لم يكتمل الدخول الدائم', okLabel: 'دخول لساعة',
      message: (why === 'net' ? 'لم يصل التطبيق إلى خادم الدخول. تحقّق من الاتصال، ومن أي مانع إعلانات أو VPN.' : `خادم الدخول ردّ بخطأ (${String(why).replace(/[^\w .-]/g, '').slice(0, 40)}).`)
        + ' يمكنك الدخول لساعة واحدة لحفظ بياناتك أو استعادتها الآن.',
      onConfirm: () => signIn(after, true)
    });
  }

  async function call(path, opts = {}) {
    const res = await fetch(API + path, { ...within(60000), ...opts, headers: { Authorization: 'Bearer ' + meta.token, ...(opts.headers || {}) } });
    if (res.status === 401) { keep({ token: '', expires: 0 }); throw new Error('expired'); }
    if (!res.ok) throw new Error('http');
    return res;
  }
  async function remoteFile() {
    const q = encodeURIComponent(`name='${FILE}' and trashed=false`);
    const { files = [] } = await (await call(`/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc`)).json();
    keep({ fileId: files[0] ? files[0].id : '' });
    return files[0] || null;
  }
  async function upload(body) {
    const id = meta.fileId || (await remoteFile())?.id;
    if (id) {
      try {
        const kept = await (await call(`/upload/drive/v3/files/${id}?uploadType=media&fields=id,modifiedTime`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body })).json();
        keep({ remoteTime: kept.modifiedTime || '' });
        return;
      } catch (e) { if (e.message === 'expired') throw e; keep({ fileId: '' }); }   /* حُذف الملف: نصنعه من جديد */
    }
    const b = 'hufiz' + Date.now().toString(36);
    const metaPart = JSON.stringify({ name: FILE, parents: ['appDataFolder'] });
    const parts = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metaPart}\r\n--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${body}\r\n--${b}--`;
    const made = await (await call('/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: parts })).json();
    keep({ fileId: made.id, remoteTime: made.modifiedTime || '' });
  }
  async function download(f) {
    f ||= await remoteFile();
    if (!f) return null;
    const b = await (await call(`/drive/v3/files/${f.id}?alt=media`)).json();
    b.time = f.modifiedTime || '';
    return b;
  }
  /* هل في الحساب نسخةٌ حفظها جهاز آخر بعد آخر مزامنة لهذا الجهاز؟ */
  async function foreign() {
    const f = await remoteFile();
    if (!f || (meta.remoteTime && f.modifiedTime === meta.remoteTime)) return false;
    const b = await download(f);
    return !!b.device && b.device !== meta.device;
  }

  /* ---------- العمليات ---------- */
  const errMsg = e => ({
    expired: 'انتهت جلسة Google، سجّل الدخول مرة أخرى.',
    server: 'تعذّر إكمال الدخول. حاول مرة أخرى.'
  }[e.message] || (navigator.onLine === false ? 'لا يوجد اتصال بالإنترنت. البيانات محفوظة على جهازك، وتُرفع عند الاتصال.' : 'تعذّر الاتصال بـ Google. حاول مرة أخرى.'));

  /* ينفّذ عملية تحتاج إذنًا؛ بلا إذن ينتقل إلى الدخول ثم يكملها بعد الرجوع */
  async function needToken(after, fn) {
    if (busy) return;
    let ok;
    if (navigator.onLine === false) { alertBox(errMsg({}), 'Google Drive'); return; }
    busy = true; render();
    try {
      ok = await ensureToken();
      if (!ok) { await signIn(after); return; }
    } catch (e) { alertBox(errMsg(e), 'Google Drive'); return; }
    finally { busy = false; render(); }
    return act(fn);
  }
  async function act(fn) {
    busy = true; render();
    try { await fn(); }
    catch (e) { alertBox(errMsg(e), 'Google Drive'); }
    finally { busy = false; render(); }
  }
  /* sure: أكّد صاحبها أن تحلّ بيانات هذا الجهاز محلّ النسخة الأخرى */
  async function saveNow(silent, sure = false) {
    if (!meta.device) keep({ device: Math.random().toString(36).slice(2, 12) });
    if (!sure && (meta.hold ? await remoteFile() : await foreign())) {
      if (!meta.hold && silent) toast('في حسابك نسخة من جهاز آخر. افتح الإعدادات لتختار.');
      keep({ hold: true });
      if (!silent) confirmBox({
        title: 'في حسابك نسخة أخرى', okLabel: 'استبدالها', danger: true,
        message: 'ستحلّ بيانات هذا الجهاز محلّ النسخة المحفوظة في حسابك، ولا يمكن الرجوع إليها بعد ذلك. هل تريد المتابعة؟',
        onConfirm: () => act(() => saveNow(false, true))
      });
      return;
    }
    /* تُلتقط قبل الرفع: ما يتغيّر أثناءه يبقى مغايرًا لها، فيُحفظ في المرة التالية */
    const snap = snapStr();
    await upload(JSON.stringify({ app: 'hufiz', version: 1, savedAt: new Date().toISOString(), device: meta.device, data: JSON.parse(snap) }));
    lastSnap = snap; keep({ lastSave: new Date().toISOString(), dirty: snapStr() !== snap, hold: false });
    if (!silent) toast('حُفظت نسختك في Google Drive');
  }
  /* ما في النسخة من بيانات التطبيق، أو لا شيء إن لم تكن نسخةً صالحة */
  const usable = b => Object.entries(b?.data && typeof b.data === 'object' ? b.data : {})
    .filter(([k, v]) => typeof v === 'string' && !k.startsWith(META) && PREFIXES.some(p => k.startsWith(p)));
  const BAD = 'النسخة المحفوظة فارغة أو غير صالحة، فلم يتغيّر شيء على جهازك.';
  const FULL = 'لم تكتمل الاستعادة: مساحة التخزين في المتصفح لا تكفي. بياناتك على هذا الجهاز كما كانت.';
  function applyBackup(b, fromFile = false) {
    const data = usable(b), old = Object.entries(snapshot());
    if (!data.length) throw new Error(BAD);   /* وإلا مُسح ما على الجهاز ولم يحلّ محلّه شيء */
    const clear = () => backupKeys().forEach(k => ls.del(k));
    clear();
    try { data.forEach(([k, v]) => localStorage.setItem(k, v)); }
    catch (e) { clear(); old.forEach(([k, v]) => ls.set(k, v)); throw new Error(FULL); }   /* امتلأت المساحة في وسطها: يعود ما كان */
    /* من ملف: تختلف البيانات عن نسخة Google، فتُرفع عند الاتصال التالي */
    if (fromFile) { if (meta.email) keep({ dirty: true }); }
    else keep({ lastSave: b.savedAt || meta.lastSave, remoteTime: b.time || '', dirty: false, hold: false });
    lastSnap = snapStr();   /* ما استُعيد ليس تغييرًا جديدًا يُرفع */
    location.reload();
  }
  function askRestore(b) {
    const when = b.savedAt ? new Date(b.savedAt).toLocaleString('ar', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) : '';
    confirmBox({
      title: 'استعادة من Google', okLabel: 'استعادة', danger: true,
      message: fmt(`ستُستبدل بيانات هذا الجهاز بالنسخة المحفوظة${when ? ' بتاريخ ' + when : ''}. هل تريد المتابعة؟`),
      onConfirm: () => { try { applyBackup(b); } catch (e) { alertBox(e.message, 'Google Drive'); } }
    });
  }
  async function restoreAsk() {
    const b = await download();
    if (!b) { alertBox('لا توجد نسخة محفوظة في حسابك بعد.', 'Google Drive'); return; }
    if (!usable(b).length) { alertBox(BAD, 'Google Drive'); return; }
    askRestore(b);
  }
  async function afterConnect(first) {
    const b = await download();
    if (b && first && !hasLocalData()) { askRestore(b); return; }      /* جهاز جديد: نعرض الاستعادة */
    if (b && first) {
      confirmBox({
        title: 'توجد نسخة سابقة', okLabel: 'استعادة النسخة',
        message: 'في حسابك نسخة محفوظة من قبل، وعلى هذا الجهاز بيانات أيضًا. استعد النسخة المحفوظة، أو اختر «إلغاء» ثم «حفظ الآن» لتحلّ بيانات هذا الجهاز محلها.',
        onConfirm: () => { try { applyBackup(b); } catch (e) { alertBox(e.message, 'Google Drive'); } }
      });
      return;
    }
    if (!b || meta.dirty) await saveNow(true, !b);
    if (!meta.hold) toast(first ? 'تم الدخول بحسابك في Google' : 'تمت المزامنة');
  }

  /* ---------- الحفظ التلقائي ---------- */
  function check() {
    if (!meta.email || meta.auto === false) return;
    const s = snapStr();
    if (lastSnap === null) { lastSnap = s; return; }
    if (s === lastSnap) return;
    lastSnap = s;                       /* لا نعيد ضبط المؤقت إلا عند تغيير جديد */
    keep({ dirty: true }); render();
    clearTimeout(timer);
    timer = setTimeout(autoSave, AUTO_DELAY);
  }
  async function autoSave() {
    clearTimeout(timer);
    if (!meta.email || meta.auto === false || !meta.dirty || meta.hold || navigator.onLine === false) return;
    /* عمليةٌ أخرى جارية: يُحاول بعدها، وإلا بقي التغيير بلا رفع */
    if (busy) { timer = setTimeout(autoSave, AUTO_DELAY); return; }
    busy = true;
    try { if (await ensureToken()) await saveNow(true); }
    catch (e) { timer = setTimeout(autoSave, RETRY); }   /* انقطع: تبقى «dirty»، ويُعاد بعد دقيقة */
    finally { busy = false; render(); }
  }
  /* لا يطلق localStorage حدثًا في الصفحة نفسها، فنقارن بلقطة دورية رخيصة */
  setInterval(check, 3000);
  /* نافذةٌ أخرى للتطبيق: دخلت أو خرجت أو جدّدت الإذن، فتأخذه هذه، وإلا أعادت ما محته تلك */
  addEventListener('storage', e => {
    if (e.key === META) { Object.keys(meta).forEach(k => delete meta[k]); Object.assign(meta, readJson(META)); render(); }
    check();
  });
  addEventListener('online', autoSave);
  /* عند مغادرة التطبيق، وعند الرجوع إليه إن لم يكتمل الحفظ وقت المغادرة */
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') check(); autoSave(); });

  /* ---------- الأزرار ---------- */
  $('gsConnect').onclick = () => needToken('connect', () => afterConnect(!meta.email));
  $('gsSave').onclick = () => needToken('save', () => saveNow(false));
  $('gsRestore').onclick = () => needToken('restore', restoreAsk);
  $('gsAuto').onchange = e => { keep({ auto: e.target.checked }); if (meta.auto) check(); render(); };
  $('gsOut').onclick = () => confirmBox({
    title: 'تسجيل الخروج من Google', okLabel: 'تسجيل الخروج', danger: true,
    message: 'سيتوقف الحفظ في Google على هذا الجهاز. تبقى بياناتك على الجهاز، وتبقى النسخة المحفوظة في حسابك.',
    onConfirm: () => {
      if (meta.gkey) server('forget', { key: meta.gkey }).catch(() => {});
      if (meta.token) fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(meta.token), { method: 'POST' }).catch(() => {});
      Object.keys(meta).forEach(k => delete meta[k]); ls.del(META);
      render(); toast('تم تسجيل الخروج');
    }
  });

  /* =====================================================================
     ملف النسخة الاحتياطية (بلا حساب) ومسح البيانات
     ملف واحد لكل بيانات التطبيق. الاسترجاع يقبل كذلك ملفات النسخ القديمة
     (wajhan-data.json من المنهاج، takrar-backup-….json من التكرار).
     ===================================================================== */
  const fileSvg = Shell.icon('fileDown');
  const openSvg = Shell.icon('fileUp');
  const trashSvg = Shell.icon('trash');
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
    <p class="hint">يمسح خطة الحفظ وسجل الإنجاز وأوجه التكرار وورقة منهجية ٩-٣٠ وسجلها من هذا الجهاز. لا يمس نسختك في Google ولا ملفاتك.</p>
    <button type="button" class="gs-wipe" id="bkWipe">${trashSvg} مسح بيانات الحفظ والتكرار</button>`;
  sec.after(fsec, dsec);

  const DATA_KEYS = ['wajhan-plan-data-v3', 'qdone', 'takrar_final_data_v1', 'hufiz-itqan'];
  async function downloadFile() {
    const d = new Date(), stamp = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); /* بتوقيت الجهاز */
    const name = `hufiz-backup-${stamp}.json`;
    const body = JSON.stringify({ app: 'hufiz', version: 1, savedAt: d.toISOString(), data: snapshot() }, null, 2);
    const file = new File([body], name, { type: 'application/json' });
    /* الجوال (ولا سيما الآيفون): لوحة المشاركة تتيح «حفظ في الملفات». والكمبيوتر يُنزّل الملف مباشرة */
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'نسخة احتياطية — حفظ القرآن' }); toast('جاهزة للحفظ'); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000); /* قد يسأل المتصفح عن المكان أولًا */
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
      if (!usable(b).length) { alertBox('هذا الملف ليس نسخة احتياطية صالحة لهذا التطبيق، فلم يتغيّر شيء على جهازك.', 'استرجاع'); return; }
      confirmBox({
        title: 'استرجاع من ملف', okLabel: 'استرجاع', danger: true,
        message: b.label ? `سيُستبدل «${b.label}» على هذا الجهاز بما في الملف. هل تريد المتابعة؟`
                         : 'ستُستبدل بيانات هذا الجهاز كلها بما في الملف. هل تريد المتابعة؟',
        onConfirm: () => { try { applyBackup(b, true); } catch (err) { alertBox(err.message, 'استرجاع'); } }
      });
    };
    r.onerror = () => alertBox('تعذّرت قراءة الملف.', 'استرجاع');
    r.readAsText(f, 'UTF-8');
  };
  $('bkWipe').onclick = () => confirmBox({
    title: 'مسح البيانات', okLabel: 'مسح نهائيًّا', danger: true,
    message: 'سيُمسح من هذا الجهاز: خطة الحفظ وسجل الإنجاز وأوجه التكرار وورقة منهجية ٩-٣٠ وسجلها. الإعدادات والخطوط تبقى. هل أنت متأكد؟',
    onConfirm: () => {
      DATA_KEYS.forEach(k => ls.del(k));
      if (meta.email) keep({ dirty: false, hold: true });   /* وإلا رُفع الفراغ فوق نسخته في Google */
      lastSnap = snapStr(); location.reload();
    }
  });

  lastSnap = snapStr();
  render();
  finishSignIn();
  if (meta.dirty) setTimeout(autoSave, 1500);   /* تغييرات لم تُرفع من جلسة سابقة */
  return { busy: () => busy, saveNow: () => needToken('save', () => saveNow(false)), status: () => ({ email: meta.email, lastSave: meta.lastSave, lasting: !!meta.gkey, live: hasToken() }) };
})();
