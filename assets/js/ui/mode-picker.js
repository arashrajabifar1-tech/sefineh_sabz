(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const picker = $('gameModePicker');
  const startBtn = $('startBtn');
  const breakerBtn = $('breakerQuestBtn');
  const slot = $('gmBreakerSlot');
  if (!picker || !startBtn || !breakerBtn || !slot) {
    console.error('[Green Escape v133.0.0] Mode picker could not initialize: required element missing');
    return;
  }
  const copy = {
    fa: {eyebrow:'حالت بازی', title:'انتخاب حالت بازی', intro:'اول سبک مورد علاقه‌ات را انتخاب کن و وارد ماجراجویی شو.', aircraft:'هواپیمای جنگی', aircraftDesc:'بازی اصلی · ۱۴ مرحله، دشمن‌ها و غول‌ها', breakerDesc:'آجرها را بشکن، امتیاز بگیر و رکوردت را ثبت کن.', back:'بازگشت به منوی اصلی'},
    en: {eyebrow:'GAME MODE', title:'Choose Your Game Mode', intro:'Pick a mode and jump into your next adventure.', aircraft:'Warplane', aircraftDesc:'Main game · 14 stages, enemies and bosses', breakerDesc:'Break bricks, score points and save your best record.', back:'Back to Main Menu'},
    ar: {eyebrow:'وضع اللعبة', title:'اختر وضع اللعب', intro:'اختر أسلوبك المفضّل وابدأ مغامرتك.', aircraft:'الطائرة الحربية', aircraftDesc:'اللعبة الأساسية · ١٤ مرحلة وأعداء وزعماء', breakerDesc:'حطّم الطوب واجمع النقاط وسجّل أفضل نتيجة.', back:'العودة إلى القائمة الرئيسية'},
    tr: {eyebrow:'OYUN MODU', title:'Oyun Modunu Seç', intro:'Bir mod seç ve macerana başla.', aircraft:'Savaş Uçağı', aircraftDesc:'Ana oyun · 14 bölüm, düşmanlar ve bölüm sonu canavarları', breakerDesc:'Tuğlaları kır, puan kazan ve rekorunu kaydet.', back:'Ana Menüye Dön'}
  };
  let allowMainStart = false;
  let lastFocus = startBtn;
  function lang() {
    const key = String(document.documentElement.lang || 'fa').toLowerCase().slice(0,2);
    return copy[key] ? key : 'fa';
  }
  function renderCopy() {
    const t = copy[lang()];
    [['gmEyebrow',t.eyebrow],['gmTitle',t.title],['gmIntro',t.intro],['gmAircraftTitle',t.aircraft],['gmAircraftDesc',t.aircraftDesc],['gmBreakerDesc',t.breakerDesc],['gmBackBtn',t.back]].forEach(([id,value]) => { const el=$(id); if(el) el.textContent=value; });
    picker.dir = document.documentElement.dir || ((lang()==='fa'||lang()==='ar')?'rtl':'ltr');
  }
  function openPicker() {
    lastFocus = startBtn;
    renderCopy();
    picker.style.position = 'fixed';
    picker.style.inset = '0';
    picker.style.width = '100vw';
    picker.style.height = '100vh';
    picker.style.minHeight = '100dvh';
    picker.style.display = 'flex';
    picker.setAttribute('aria-hidden','false');
    document.body.dataset.modePickerOpen = '1';
    $('gmAircraftBtn').focus({preventScroll:true});
  }
  function closePicker(restoreFocus = true) {
    picker.style.display = 'none';
    picker.setAttribute('aria-hidden','true');
    delete document.body.dataset.modePickerOpen;
    if (restoreFocus) { try { lastFocus.focus({preventScroll:true}); } catch (_) {} }
  }
  // Keep the original Breaker Quest button and its module listeners intact; only relocate it into this picker.
  slot.insertBefore(breakerBtn, $('gmBreakerDesc'));
  breakerBtn.classList.add('gm-breaker-launch');
  breakerBtn.setAttribute('aria-describedby','gmBreakerDesc');
  // The original main-menu action is delegated from <body>. Intercept only the first Start click.
  startBtn.addEventListener('click', event => {
    if (allowMainStart) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openPicker();
  }, true);
  $('gmAircraftBtn').addEventListener('click', () => {
    closePicker(false);
    // Use the app's own stage selector directly; avoid a fragile synthetic button click.
    if (typeof window.SEFINEH_START_AIRCRAFT === 'function') {
      try { window.SEFINEH_START_AIRCRAFT(); return; }
      catch (error) { console.error('[Green Escape v133.0.0] Aircraft launch failed', error); }
    }
    // Guarded fallback for older embedded runtimes.
    allowMainStart = true;
    try { startBtn.click(); } finally { allowMainStart = false; }
  });
  // The Breaker Quest module has its own listener on this same original button.
  breakerBtn.addEventListener('click', () => closePicker(false), true);
  $('gmBackBtn').addEventListener('click', () => closePicker(true));
  picker.addEventListener('click', event => { if(event.target === picker) closePicker(true); });
  document.addEventListener('keydown', event => {
    if (picker.getAttribute('aria-hidden') === 'true') return;
    if (event.key === 'Escape') { event.preventDefault(); closePicker(true); }
  });
  if (window.MutationObserver) {
    new MutationObserver(renderCopy).observe(document.documentElement,{attributes:true,attributeFilter:['lang','dir']});
  }
  renderCopy();
  window.SEFINEH_MODE_PICKER = Object.freeze({open:openPicker,close:closePicker,version:'133.0.0'});
  console.info('[Green Escape v133.0.0] Mode picker initialized');
})();
