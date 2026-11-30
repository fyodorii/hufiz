/* =====================================================================
   صياغة النية (niyyah.html): تحويل الهدف إلى رسالة نية بصيغة حاضرة مؤكدة.
   الأدوات المشتركة في core.js.
   ===================================================================== */
'use strict';
const Mind = (() => {
  const FORBIDDEN = [
    { re: /[إا]ن\s*شاء\s*الله/, label: 'إن شاء الله' },
    { re: /سوف/, label: 'سوف' },
    /* \b لا يعمل مع الحروف العربية، لذا نحدد بداية الكلمة يدويًّا (مع و/ف اختياريًّا)، ونستثني صيغ «سأل» */
    { re: /(^|[^؀-ۿ])[وف]?سأ(?!ل(?:ت|تم|تك|تني|ني|ك|كم|ه|ها|هم|نا|وا|وني)?(?![؀-ۿ]))[؀-ۿ]+/, label: 'سأ... (صيغة المستقبل)' },
    { re: /ربما/, label: 'ربما' },
    { re: /لاحقاً|لاحقا/, label: 'لاحقاً' },
    { re: /سيتم|سيكون|سأقوم/, label: 'سيتم / سيكون / سأقوم' }
  ];
  const findBad = t => (FORBIDDEN.find(p => p.re.test(t)) || {}).label || null;
  function generate() {
    const alertBox = $('m-alert'), result = $('m-result'), copy = $('m-copy');
    [alertBox, result, copy].forEach(n => n.classList.add('hidden'));
    let goal = $('m-goal').value.trim();
    const time = $('m-time').value.trim(), reason = $('m-reason').value.trim();
    let feeling = $('m-feeling').value;
    if (feeling === '__custom__') feeling = $('m-custom').value.trim();
    if (!goal) { $('m-goal').focus(); UI.alert('يرجى كتابة هدفك أولًا'); return; }
    if (!feeling) { $('m-custom').focus(); UI.alert('يرجى كتابة الإحساس الخاص بك أولًا'); return; }
    const bad = findBad(goal) || findBad(reason) || findBad(feeling) || findBad(time);
    if (bad) {
      alertBox.textContent = `تنبيه: رسالتك تحتوي على صيغة ممنوعة («${bad}») تدل على تأجيل الفعل إلى المستقبل أو الشك. أعد صياغة هدفك بصيغة حاضرة ومؤكدة، ثم أعد المحاولة.`;
      alertBox.classList.remove('hidden'); alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return;
    }
    goal = goal.replace(/^\s*أن\s+/, '').trim();
    let msg = `قررت ونويت أن ${goal}`;
    if (time) msg += ` ${time}`;
    msg += `. أنا الآن ${goal}، بثقة كاملة وبلا تردد. وأشعر بـ${feeling}`;
    if (reason) msg += ` لأن ${reason}`;
    msg += '. وكلي يقين بأن الله معي ويوفقني.';
    result.textContent = msg;
    result.classList.remove('hidden'); copy.classList.remove('hidden');
    copy.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'nearest' });
  }
  function init() {
    $('m-feeling').addEventListener('change', e => $('m-customWrap').classList.toggle('hidden', e.target.value !== '__custom__'));
    $('m-generate').onclick = generate;
    $('m-copy').onclick = () => {
      const text = $('m-result').textContent;
      const ok = () => UI.toast('تم نسخ الرسالة');
      /* navigator.clipboard غير متاح عند فتح الملف مباشرة (file://) أو عبر http */
      const legacy = () => {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
        document.body.append(ta); ta.select();
        let done = false;
        try { done = document.execCommand('copy'); } catch (e) {}
        ta.remove();
        done ? ok() : UI.alert('تعذّر النسخ؛ حدّد النص وانسخه يدويًّا.');
      };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(ok, legacy);
      else legacy();
    };
  }
  return { init };
})();

Digits.init();
Mind.init();
