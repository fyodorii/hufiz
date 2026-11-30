/* =====================================================================
   أدوات مشتركة بين الصفحتين (index.html و niyyah.html):
   التخزين، ونوع الأرقام، والنوافذ والتنبيهات.
   يُحمَّل في آخر <body> بعد عناصر النوافذ (#dlg و#toast و#live).
   ===================================================================== */
'use strict';
const $ = id => document.getElementById(id);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
/* يكتب الرقم بنوع الأرقام الذي اختاره المستخدم (عربية ١٢٣ أو لاتينية 123) */
const toAr = n => (n === null || n === undefined) ? '' : Digits.fmt(String(n));
const fmtA = v => (v === null || v === undefined) ? '—' : toAr(v);
/* يقرأ رقمًا كتبه المستخدم بأي نوع من الأرقام */
const parseNum = v => parseInt(String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)), 10);
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const icon = n => (typeof Shell !== 'undefined' ? Shell.icon(n) : '');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  raw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  setRaw(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del(...ks) { try { ks.forEach(k => localStorage.removeItem(k)); } catch (e) {} }
};

/* =====================================================================
   نوع الأرقام: عربية (١٢٣) أو لاتينية (123)
   الأرقام المولّدة تمر عبر toAr، والنص الثابت يُحوَّل بالمرور على الصفحة،
   وفي الوضع اللاتيني يراقب MutationObserver ما يُعرض لاحقًا.
   العناصر ذات data-keep-digits لا تُمسّ (مثل المؤقت 00:00).
   ===================================================================== */
const Digits = (() => {
  const AR = '٠١٢٣٤٥٦٧٨٩', KEY = 'hufiz-digits', ATTRS = ['placeholder', 'title', 'aria-label'];
  let latn = store.raw(KEY) === 'latn';
  const conv = s => latn ? s.replace(/[٠-٩]/g, d => AR.indexOf(d)) : s.replace(/[0-9]/g, d => AR[d]);
  const kept = el => !el || !!el.closest('script,style,[data-keep-digits]');
  function text(t) {
    if (kept(t.parentElement)) return;
    const v = conv(t.nodeValue);
    if (v !== t.nodeValue) t.nodeValue = v;
  }
  function tree(root) {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1 || kept(root)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) text(w.currentNode);
    [root, ...root.querySelectorAll('[placeholder],[title],[aria-label]')].forEach(el => {
      if (kept(el)) return;
      ATTRS.forEach(a => { const v = el.getAttribute(a); if (v) { const nv = conv(v); if (nv !== v) el.setAttribute(a, nv); } });
    });
  }
  const mo = new MutationObserver(ms => {
    if (!latn) return;
    ms.forEach(m => m.type === 'characterData' ? text(m.target) : m.addedNodes.forEach(tree));
  });
  const listeners = [];
  function apply() {
    document.documentElement.classList.toggle('latn', latn);
    tree(document.body);
    listeners.forEach(fn => fn(latn));
  }
  function init() {
    document.documentElement.classList.toggle('latn', latn);
    if (latn) tree(document.body);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  /* تُستدعى من الإعدادات */
  function set(v) { if (!!v === latn) return; latn = !!v; store.setRaw(KEY, latn ? 'latn' : 'arab'); apply(); }
  return { fmt: s => conv(s), init, set, onChange: fn => listeners.push(fn), latn: () => latn };
})();

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* =====================================================================
   النوافذ: تأكيد، تنبيه، إشعار قصير، وتأثيرات الإنجاز
   ===================================================================== */
const UI = (() => {
  const dlg = $('dlg');
  let onOk = null, lastFocus = null;
  const lock = () => document.body.classList.toggle('lock', !!document.querySelector('.modal.open, .lightbox.open, .drawer.open'));
  function open(modal, focusSel) {
    lastFocus = document.activeElement;
    modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); lock();
    setTimeout(() => modal.querySelector(focusSel)?.focus(), 30);
  }
  function close(modal) {
    modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); lock();
    lastFocus?.focus?.({ preventScroll: true });
  }
  function confirm({ title = 'تأكيد', message = '', okLabel = 'تأكيد', cancelLabel = 'إلغاء', danger = false, onConfirm = null }) {
    onOk = onConfirm;
    $('dlg-title').textContent = title; $('dlg-msg').textContent = message;
    $('dlg-ok').textContent = okLabel; $('dlg-ok').className = 'btn ' + (danger ? 'danger' : 'primary');
    $('dlg-cancel').textContent = cancelLabel; $('dlg-cancel').classList.remove('hidden');
    open(dlg, '#dlg-ok');
  }
  function alert(message, title = 'تنبيه') {
    onOk = null;
    $('dlg-title').textContent = title; $('dlg-msg').textContent = message;
    $('dlg-ok').textContent = 'حسنًا'; $('dlg-ok').className = 'btn primary';
    $('dlg-cancel').classList.add('hidden');
    open(dlg, '#dlg-ok');
  }
  function finish(run) { const fn = onOk; onOk = null; close(dlg); if (run && typeof fn === 'function') fn(); }
  $('dlg-ok').addEventListener('click', () => finish(true));
  $('dlg-cancel').addEventListener('click', () => finish(false));
  dlg.addEventListener('click', e => { if (e.target === dlg) finish(false); });

  /* إبقاء التركيز داخل النافذة المفتوحة */
  function trap(e) {
    if (e.key !== 'Tab') return;
    const f = $$('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea', e.currentTarget).filter(n => !n.closest('.hidden') && !n.classList.contains('hidden'));
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
  $$('.modal, .lightbox').forEach(m => m.addEventListener('keydown', trap));

  /* إشعار قصير؛ النص يُكتب نصًّا (لا HTML)، ويمكن أن يسبقه أيقونة باسمها */
  let toastT;
  function toast(msg, ic) {
    const t = $('toast'); t.textContent = msg;
    if (ic) t.insertAdjacentHTML('afterbegin', icon(ic));
    t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
  }
  function announce(msg) { const l = $('live'); l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 20); }
  function fx(node, cls = 'fx-pulse') {
    if (!node || reduceMotion()) return;
    node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls);
    setTimeout(() => node.classList.remove(cls), 1100);
  }
  function celebrate(origin) {
    if (reduceMotion()) return;
    const r = origin?.getBoundingClientRect() || { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const colors = ['#3f7a6a', '#b8975a', '#b4554b', '#5d7f9a', '#d6bd86'];
    for (let i = 0; i < 24; i++) {
      const p = document.createElement('span');
      const a = (Math.PI * 2 * i) / 24 + (Math.random() - .5) * .3, d = 75 + Math.random() * 100;
      p.className = 'confetti';
      Object.assign(p.style, { left: x + 'px', top: y + 'px' });
      p.style.setProperty('--x', Math.cos(a) * d + 'px');
      p.style.setProperty('--y', Math.sin(a) * d + 105 + 'px');
      p.style.setProperty('--rot', Math.round(Math.random() * 720 - 360) + 'deg');
      p.style.setProperty('--c', colors[i % colors.length]);
      document.body.append(p);
      requestAnimationFrame(() => p.classList.add('go'));
      setTimeout(() => p.remove(), 1200);
    }
  }
  const isOpen = () => !!document.querySelector('.modal.open, .lightbox.open');
  /* Esc يغلق أعلى نافذة مفتوحة قبل أي اختصار آخر */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (dlg.classList.contains('open')) { finish(false); e.stopImmediatePropagation(); return; }
    const m = document.querySelector('.modal.open');
    if (m) { close(m); e.stopImmediatePropagation(); }
  }, true);
  return { open, close, confirm, alert, toast, announce, fx, celebrate, isOpen, lock, closeDialog: () => finish(false) };
})();

/* العمل دون اتصال: يُفعَّل على الموقع المنشور (https) وعلى الخادم المحلي فقط */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}));
}
