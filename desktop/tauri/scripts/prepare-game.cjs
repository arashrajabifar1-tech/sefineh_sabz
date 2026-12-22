'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..', '..', '..');
const source = path.join(root, 'index.html');
const outputDir = path.resolve(__dirname, '..', 'dist');
const output = path.join(outputDir, 'index.html');

function countMatches(input, pattern) {
  const flags = pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g';
  return [...input.matchAll(new RegExp(pattern.source, flags))].length;
}
function replaceExactlyOnce(input, pattern, replacement, label) {
  const count = countMatches(input, pattern);
  if (count !== 1) throw new Error(label + ': expected one match, found ' + count);
  return input.replace(pattern, replacement);
}
function removeExactlyOnce(input, pattern, label) {
  const count = countMatches(input, pattern);
  if (count !== 1) throw new Error(label + ': expected one match, found ' + count);
  return input.replace(pattern, '');
}
function buildAircraftOnlyHtml(original) {
  let html = original;
  html = removeExactlyOnce(html, /\s*<button\b(?=[^>]*\bid=["']breakerQuestBtn["'])[^>]*>[\s\S]*?<\/button>/i, 'Breaker launch button');
  html = removeExactlyOnce(html, /<div\b(?=[^>]*\bid=["']gmBreakerSlot["'])[^>]*>[\s\S]*?<\/div>/i, 'Breaker mode-picker slot');
  html = removeExactlyOnce(html, /<section\b(?=[^>]*\bid=["']breakerQuestOverlay["'])[^>]*>[\s\S]*?<\/section>/i, 'Breaker overlay');
  html = removeExactlyOnce(html, /<script\b(?=[^>]*\bid=["']breakerQuestModule["'])[^>]*>[\s\S]*?<\/script>/i, 'Breaker JavaScript module');

  const pickerLines = [
    '<script id="v132-mode-picker">',
    '(() => {',
    '  "use strict";',
    '  const $ = id => document.getElementById(id);',
    '  const picker = $("gameModePicker");',
    '  const startBtn = $("startBtn");',
    '  const aircraftBtn = $("gmAircraftBtn");',
    '  const backBtn = $("gmBackBtn");',
    '  if (!picker || !startBtn || !aircraftBtn || !backBtn) {',
    '    console.error("[Green Escape Desktop] Aircraft mode picker could not initialize.");',
    '    return;',
    '  }',
    '  const translations = {',
    '    fa:{eyebrow:"حالت بازی",title:"انتخاب حالت بازی",intro:"سبک مورد علاقه‌ات را انتخاب کن و وارد ماجراجویی شو.",aircraft:"هواپیمای جنگی",desc:"بازی اصلی · ۱۵ مرحله، دشمن‌ها و غول‌ها",back:"بازگشت به منوی اصلی"},',
    '    en:{eyebrow:"GAME MODE",title:"Choose Your Game Mode",intro:"Choose your mode and begin the adventure.",aircraft:"Warplane",desc:"Main game · 15 stages, enemies and bosses",back:"Back to Main Menu"},',
    '    ar:{eyebrow:"وضع اللعبة",title:"اختر وضع اللعب",intro:"اختر أسلوبك وابدأ المغامرة.",aircraft:"الطائرة الحربية",desc:"اللعبة الأساسية · ١٥ مرحلة وأعداء وزعماء",back:"العودة إلى القائمة الرئيسية"},',
    '    tr:{eyebrow:"OYUN MODU",title:"Oyun Modunu Seç",intro:"Bir mod seç ve macerana başla.",aircraft:"Savaş Uçağı",desc:"Ana oyun · 15 bölüm, düşmanlar ve bölüm sonu canavarları",back:"Ana Menüye Dön"}',
    '  };',
    '  let lastFocus = startBtn;',
    '  function language() { const key=String(document.documentElement.lang||"fa").toLowerCase().slice(0,2); return translations[key]?key:"fa"; }',
    '  function renderCopy() {',
    '    const t=translations[language()];',
    '    [["gmEyebrow",t.eyebrow],["gmTitle",t.title],["gmIntro",t.intro],["gmAircraftTitle",t.aircraft],["gmAircraftDesc",t.desc],["gmBackBtn",t.back]].forEach(([id,value])=>{const el=$(id);if(el)el.textContent=value;});',
    '    picker.dir=document.documentElement.dir||((language()==="fa"||language()==="ar")?"rtl":"ltr");',
    '  }',
    '  function openPicker() {',
    '    lastFocus=startBtn; renderCopy(); picker.style.position="fixed"; picker.style.inset="0"; picker.style.width="100vw"; picker.style.height="100vh"; picker.style.minHeight="100dvh"; picker.style.display="flex"; picker.setAttribute("aria-hidden","false"); document.body.dataset.modePickerOpen="1";',
    '    try { aircraftBtn.focus({preventScroll:true}); } catch (_) {}',
    '  }',
    '  function closePicker(restoreFocus=true) { picker.style.display="none"; picker.setAttribute("aria-hidden","true"); delete document.body.dataset.modePickerOpen; if(restoreFocus){try{lastFocus.focus({preventScroll:true});}catch(_){}} }',
    '  startBtn.addEventListener("click",event=>{event.preventDefault();event.stopImmediatePropagation();openPicker();},true);',
    '  aircraftBtn.addEventListener("click",()=>{closePicker(false);if(typeof window.SEFINEH_START_AIRCRAFT==="function")window.SEFINEH_START_AIRCRAFT();else console.error("[Green Escape Desktop] Aircraft stage selector is unavailable.");});',
    '  backBtn.addEventListener("click",()=>closePicker(true));',
    '  picker.addEventListener("click",event=>{if(event.target===picker)closePicker(true);});',
    '  document.addEventListener("keydown",event=>{if(picker.getAttribute("aria-hidden")==="true")return;if(event.key==="Escape"){event.preventDefault();closePicker(true);}});',
    '  if(window.MutationObserver)new MutationObserver(renderCopy).observe(document.documentElement,{attributes:true,attributeFilter:["lang","dir"]});',
    '  renderCopy();',
    '  window.SEFINEH_MODE_PICKER=Object.freeze({open:openPicker,close:closePicker,version:"137.0.3-desktop"});',
    '  console.info("[Green Escape Desktop] Aircraft-only mode picker initialized.");',
    '})();',
    '</script>'
  ];
  const aircraftPicker = pickerLines.join('\n');
  html = replaceExactlyOnce(html, /<script\b(?=[^>]*\bid=["']v132-mode-picker["'])[^>]*>[\s\S]*?<\/script>/i, aircraftPicker, 'Aircraft-only mode picker');

  html = replaceExactlyOnce(html, /function wi\(a\)\{return a<=2\?40:a<=4\?34:a<=6\?28:24\}/,
    'function wi(a){let t=Math.max(1,Math.min(1.5,(P||390)/390));return(a<=2?40:a<=4?34:a<=6?28:24)*t}', 'Player size scale');
  html = replaceExactlyOnce(html, /m=\{x:P\/2-20,y:w\/2-20,size:wi\(Pa\(\)\),targetX:P\/2-20,targetY:w\/2-20\}/,
    'm={x:P/2-wi(Pa())/2,y:w/2-wi(Pa())/2,size:wi(Pa()),targetX:P/2-wi(Pa())/2,targetY:w/2-wi(Pa())/2}', 'Player centering');
  html = replaceExactlyOnce(html, /let u=a\?60\+Math\.random\(\)\*20:C==="animal_farm"\?34\+Math\.random\(\)\*12:24\+Math\.random\(\)\*14,o,c,f,d=Ea\(pe,u\)/,
    'let u=(a?60+Math.random()*20:C==="animal_farm"?34+Math.random()*12:24+Math.random()*14)*Math.max(1,Math.min(1.5,(P||390)/390)),o,c,f,d=Ea(pe,u)', 'Enemy size scale');
  html = replaceExactlyOnce(html, /snapshot:\(\)=>\(\{selectedTheme:Z,renderTheme:C,mode:E,ambientStage:Audio\.getAmbientStage\(\),enemyCount:z\.length,lives:it\}\)/,
    'snapshot:()=>({selectedTheme:Z,renderTheme:C,mode:E,ambientStage:Audio.getAmbientStage(),enemyCount:z.length,lives:it,playerSize:m&&Number.isFinite(m.size)?m.size:0,playerX:m&&Number.isFinite(m.x)?m.x:null,playerY:m&&Number.isFinite(m.y)?m.y:null,running:v,paused:I,documentHidden:document.hidden,canvasWidth:G&&G.width||0,canvasHeight:G&&G.height||0,viewportWidth:P,viewportHeight:w})', 'Desktop QA snapshot');

  for (const id of ['breakerQuestBtn','breakerQuestOverlay','breakerQuestModule','gmBreakerSlot']) {
    if (new RegExp('id=["\\x27]'+id+'["\\x27]','i').test(html)) throw new Error('Removed Breaker element remains: '+id);
  }
  if (!html.includes('id="gmAircraftBtn"') || !html.includes('id="stageGrid"') || !html.includes('window.SEFINEH_START_AIRCRAFT')) {
    throw new Error('Aircraft mode or stage-selection wiring is incomplete.');
  }
  return html;
}

function main() {
  const html=fs.readFileSync(source,'utf8');
  const built=buildAircraftOnlyHtml(html);
  fs.mkdirSync(outputDir,{recursive:true});
  fs.writeFileSync(output,built,'utf8');
  const report={sourceBytes:Buffer.byteLength(html),desktopBytes:Buffer.byteLength(built),
    removedBreakerButton:true,removedBreakerOverlay:true,removedBreakerModule:true,
    aircraftModePreserved:true,stage15Marker:/data-stage=["']15["']/.test(built)||built.includes('۱۵ مرحله'),output};
  if(!report.stage15Marker) throw new Error('Stage 15 content marker was not found.');
  fs.writeFileSync(path.join(outputDir,'prepare-report.json'),JSON.stringify(report,null,2));
  process.stdout.write(JSON.stringify(report,null,2)+'\n');
}
if(require.main===module) main();
module.exports={buildAircraftOnlyHtml};
