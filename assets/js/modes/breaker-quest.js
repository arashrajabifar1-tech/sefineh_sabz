(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const overlay = $('breakerQuestOverlay');
  const launchBtn = $('breakerQuestBtn');
  const canvas = $('breakerCanvas');
  const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  if (!overlay || !launchBtn || !canvas || !ctx) return;

  const texts = {
    fa:{launch:'✈️ آجرشکن هوایی',subtitle:'با سفینه توپ شلیک کن؛ ۱۴ مرحله هدف‌های متنوع را پاک کن.',score:'امتیاز',best:'رکورد',lives:'جان',level:'مرحله',difficulty:'سختی',easy:'آسان',normal:'معمولی',hard:'سخت',soundOn:'🔊 صدا: روشن',soundOff:'🔇 صدا: خاموش',start:'▶ شروع / دوباره',pause:'Ⅱ مکث کل بازی',resume:'▶ ادامهٔ بازی',close:'بازگشت',ready:'برای شروع، دکمهٔ شروع را بزن.',playing:'سفینه را حرکت بده و با شلیک توپ هدف‌ها را بزن!',paused:'بازی متوقف شد؛ برای ادامه دکمهٔ ادامه را بزن.',over:'بازی تمام شد! برای تلاش دوباره شروع را بزن.',life:'یک جان کم شد؛ هنوز ادامه می‌دهی!',clear:'آفرین! مرحلهٔ بعد شروع شد.',help:'سفینه را با لمس/کشیدن حرکت بده و شلیک را نگه دار. مکث، کل بازی را متوقف می‌کند.',canvas:'سفینه توپ شلیک می‌کند؛ با لمس یا کشیدن حرکت کن'},
    en:{launch:'✈️ Sky Brick Breaker',subtitle:'Shoot from your aircraft through 14 varied target stages.',score:'Score',best:'Best',lives:'Lives',level:'Level',difficulty:'Difficulty',easy:'Easy',normal:'Normal',hard:'Hard',soundOn:'🔊 Sound: On',soundOff:'🔇 Sound: Off',start:'▶ Start / Restart',pause:'Ⅱ Pause All',resume:'▶ Resume Game',close:'Back',ready:'Press Start when you are ready.',playing:'Move your aircraft and hold Fire to hit the targets!',paused:'Game paused. Press Resume to continue.',over:'Game over! Press Start to try again.',life:'You lost a life. Keep going!',clear:'Great! The next stage is starting.',help:'Move the aircraft and hold Fire. Pause freezes the whole game.',canvas:'Aircraft shoots balls. Touch or drag to move'},
    ar:{launch:'✈️ كاسر الطوب الجوي',subtitle:'أطلق الكرات من الطائرة عبر ١٤ مرحلة متنوعة.',score:'النقاط',best:'الأفضل',lives:'المحاولات',level:'المرحلة',difficulty:'الصعوبة',easy:'سهل',normal:'عادي',hard:'صعب',soundOn:'🔊 الصوت: يعمل',soundOff:'🔇 الصوت: متوقف',start:'▶ ابدأ / أعد',pause:'Ⅱ إيقاف الكل',resume:'▶ متابعة اللعبة',close:'رجوع',ready:'اضغط ابدأ عندما تكون مستعداً.',playing:'حرّك الطائرة وأطلق الكرات نحو الأهداف!',paused:'اللعبة متوقفة مؤقتاً. اضغط متابعة.',over:'انتهت اللعبة! اضغط ابدأ للمحاولة مجدداً.',life:'خسرت محاولة؛ يمكنك المتابعة!',clear:'رائع! تبدأ المرحلة التالية الآن.',help:'حرّك الطائرة باللمس واضغط إطلاق. الإيقاف يجمّد كل شيء.',canvas:'الطائرة تطلق كرات؛ المس أو اسحب للتحريك'},
    tr:{launch:'✈️ Gökyüzü Tuğla Avcısı',subtitle:'Uçaktan toplar at; 14 farklı hedef aşamasını tamamla.',score:'Puan',best:'Rekor',lives:'Can',level:'Bölüm',difficulty:'Zorluk',easy:'Kolay',normal:'Normal',hard:'Zor',soundOn:'🔊 Ses: Açık',soundOff:'🔇 Ses: Kapalı',start:'▶ Başlat / Yeniden',pause:'Ⅱ Tümünü durdur',resume:'▶ Oyuna devam',close:'Geri dön',ready:'Hazır olduğunda Başlat düğmesine bas.',playing:'Uçağı hareket ettir ve hedeflere ateş et!',paused:'Oyun duraklatıldı. Devam etmek için Sürdür düğmesine bas.',over:'Oyun bitti! Yeniden denemek için Başlat düğmesine bas.',life:'Bir can kaybettin; devam edebilirsin!',clear:'Harika! Sonraki bölüm başlıyor.',help:'Uçağı hareket ettir ve ateşe basılı tut. Duraklat her şeyi dondurur.',canvas:'Uçak top atıyor; hareket için dokun veya sürükle'}
  };
  const getLang = () => { try { const l = localStorage.getItem('greenSquareLanguage') || 'fa'; return texts[l] ? l : 'fa'; } catch (_) { return 'fa'; } };
  const text = () => texts[getLang()];
  const safeGet = (k, fallback) => { try { const v = localStorage.getItem(k); return v === null ? fallback : v; } catch (_) { return fallback; } };
  const safeSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  let prefs = { sound:true, difficulty:'normal' };
  try { const parsed = JSON.parse(safeGet('greenSquareBreakerPrefs', '{}')); if (parsed && typeof parsed === 'object') prefs = {...prefs, ...parsed}; } catch (_) {}
  if (!['easy','normal','hard'].includes(prefs.difficulty)) prefs.difficulty = 'normal';
  prefs.sound = prefs.sound !== false;
  let best = Math.max(0, Math.floor(Number(safeGet('greenSquareBreakerBest','0')) || 0));
  let mode = 'ready';
  let score = 0, lives = 3, level = 1, W = 0, H = 0, dpr = 1, raf = 0, lastTime = 0;
  const paddle = {x:0,y:0,w:84,h:12};
  const ball = {x:0,y:0,r:6,vx:2.5,vy:-3.5};
  let bricks = []; let shots=[]; let fireHeld=false; let shotAt=0; let victory=false;
  let audio = null;
  let reducedMotion = false;
  try { reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) {}

  function savePrefs(){ safeSet('greenSquareBreakerPrefs', JSON.stringify({sound:prefs.sound,difficulty:prefs.difficulty})); }
  function updateLabels(){
    const t = text();
    launchBtn.textContent = t.launch; $('breakerFireBtn').textContent=({fa:'🔴 شلیک توپ',en:'🔴 Fire',ar:'🔴 إطلاق',tr:'🔴 Ateş'})[getLang()]||'Fire';
    $('breakerSubtitle').textContent = t.subtitle;
    $('breakerScoreLabel').textContent = t.score; $('breakerBestLabel').textContent = t.best;
    $('breakerLivesLabel').textContent = t.lives; $('breakerLevelLabel').textContent = t.level;
    $('breakerDifficultyLabel').textContent = t.difficulty;
    $('breakerSoundBtn').textContent = prefs.sound ? t.soundOn : t.soundOff;
    $('breakerStartBtn').textContent = t.start;
    $('breakerPauseBtn').textContent = mode === 'paused' ? t.resume : t.pause;
    $('breakerCloseBtn').setAttribute('aria-label',t.close); $('breakerCloseBottomBtn').textContent=t.close;
    $('breakerHelp').textContent=t.help;
    $('breakerCanvas').setAttribute('aria-label',t.canvas);
    const select = $('breakerDifficulty'); select.value = prefs.difficulty;
    for (const opt of select.options){ opt.textContent = t[opt.value] || opt.textContent; }
    renderStats();
  }
  function status(key){ const t=text(); $('breakerStatus').textContent=t[key] || key; }
  function fmt(n){ try{return Number(n).toLocaleString(getLang()==='fa'?'fa-IR':getLang()==='ar'?'ar':'en-US');}catch(_){return String(n);} }
  function renderStats(){
    $('breakerScore').textContent=fmt(score); $('breakerBest').textContent=fmt(best);
    $('breakerLives').textContent=lives>0?'❤️'.repeat(lives):'—'; $('breakerLevel').textContent=fmt(level);
  }
  function speedFactor(){ return prefs.difficulty==='easy'?.82:prefs.difficulty==='hard'?1.25:1; }
  function roundedRect(x,y,w,h,r){
    const rr=Math.min(r,w/2,h/2); ctx.beginPath();ctx.moveTo(x+rr,y);ctx.arcTo(x+w,y,x+w,y+h,rr);ctx.arcTo(x+w,y+h,x,y+h,rr);ctx.arcTo(x,y+h,x,y,rr);ctx.arcTo(x,y,x+w,y,rr);ctx.closePath();
  }
  function setupBricks(preserveAlive=null){
    bricks=[];const icons=[['🐦','🐤','🕊️'],['⭐','🌟','✨'],['☁️','🌈','⚡'],['🦆','🐦','🐧'],['🛸','👾','🔮'],['🍎','🍋','🍒'],['💎','💠','🔷'],['🦋','🐝','🐞'],['🌙','☀️','🪐'],['🎈','🎯','🎁'],['🐙','🦑','🐠'],['👻','🤖','💀'],['🦅','🐉','🔥'],['👑','💫','🚀']];
    const cols=6+(level%4),rows=2+Math.floor((level+1)/4),margin=10,gap=5,bw=Math.max(22,(W-margin*2-gap*(cols-1))/cols),bh=bw+3,colors=['#9cf66c','#5ee6a1','#34c995','#28b8b0','#51b5ef','#a78bfa','#ffd166'];let i=0;
    for(let r=0;r<rows;r++)for(let col=0;col<cols;col++){if(level%4===2&&Math.abs(col-cols/2)>r+1)continue;if(level%4===3&&(r+col)%2)continue;bricks.push({x:(W-(cols*bw+(cols-1)*gap))/2+col*(bw+gap),y:42+r*(bh+gap),w:bw,h:bh,color:colors[(r+col+level)%colors.length],icon:icons[level-1][(r+col)%3],hp:level>9&&r%2===0?2:1,alive:preserveAlive&&i<preserveAlive.length?preserveAlive[i]!==false:true,dx:(col%2?1:-1)*(.12+level*.012)});i++;}
  }
  function resetBall(){paddle.w=Math.min(72,Math.max(48,W*.16));paddle.h=24;paddle.y=H-40;paddle.x=(W-paddle.w)/2;ball.x=paddle.x+paddle.w/2;ball.y=paddle.y-5;ball.r=5;shots=[];}
  function resize(){
    const rect=canvas.getBoundingClientRect(); if(rect.width<2||rect.height<2)return;
    const oldW=W,oldH=H, priorAlive=bricks.map(b=>b.alive); W=rect.width;H=rect.height;dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1));
    canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
    if(oldW>0){paddle.x=Math.max(0,Math.min(W-paddle.w,paddle.x*W/oldW));ball.x=ball.x*W/oldW;ball.y=ball.y*H/oldH;paddle.y=H-28;}
    else resetBall();
    setupBricks(priorAlive.length?priorAlive:null);
    draw();
  }
  function tone(freq=520,duration=.045){
    if(!prefs.sound)return;
    try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')void audio.resume();const osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.value=freq;gain.gain.setValueAtTime(.045,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+duration);}catch(_){}
  }
  function draw(){
    if(!W||!H)return;
    const grad=ctx.createLinearGradient(0,0,W,H);grad.addColorStop(0,'#071b2b');grad.addColorStop(1,'#0b2e29');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
    // Subtle, inexpensive star field; avoid animated effects in reduced-motion mode.
    for(let i=0;i<24;i++){const x=((i*67+17)%997)/997*W,y=((i*97+29)%991)/991*H;ctx.fillStyle=i%4===0?'#b7ffd566':'#ffffff22';ctx.fillRect(x,y,1.4,1.4);}
    ctx.save();ctx.globalAlpha=.15;ctx.strokeStyle='#79ffc4';ctx.lineWidth=1;for(let y=18;y<H;y+=28){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}ctx.restore();
    for(const b of bricks){if(!b.alive)continue;const g=ctx.createLinearGradient(b.x,b.y,b.x,b.y+b.h);g.addColorStop(0,b.color);g.addColorStop(1,'#153e3c');ctx.fillStyle=g;roundedRect(b.x,b.y,b.w,b.h,5);ctx.fill();ctx.strokeStyle=b.color+'aa';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#fff';ctx.font=Math.min(22,b.h*.85)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(b.icon,b.x+b.w/2,b.y+b.h/2);if(b.hp>1){ctx.font='bold 9px system-ui';ctx.fillText('×2',b.x+b.w-4,b.y+4);}}
    for(const s of shots){ctx.fillStyle='#ffd166';ctx.shadowColor='#ffe78a';ctx.shadowBlur=8;ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
    ctx.save();ctx.translate(paddle.x+paddle.w/2,paddle.y+paddle.h/2);ctx.fillStyle='#71f18a';ctx.strokeStyle='#eafff3';ctx.beginPath();ctx.moveTo(0,-paddle.h/2);ctx.lineTo(paddle.w*.18,-2);ctx.lineTo(paddle.w*.48,paddle.h*.32);ctx.lineTo(paddle.w*.3,paddle.h*.4);ctx.lineTo(0,paddle.h*.18);ctx.lineTo(-paddle.w*.3,paddle.h*.4);ctx.lineTo(-paddle.w*.48,paddle.h*.32);ctx.lineTo(-paddle.w*.18,-2);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    if(mode!=='playing'){
      ctx.fillStyle='#061119a8';roundedRect(W*.10,H*.43,W*.80,Math.min(82,H*.17),15);ctx.fill();
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f2fff8';ctx.font=`800 ${Math.max(17,Math.min(24,W*.065))}px system-ui, sans-serif`;
      const label=mode==='over'?(victory?'🎉 ۱۴ مرحله کامل شد!':text().over):mode==='paused'?text().paused:text().ready;ctx.fillText(label.length>38?label.slice(0,35)+'…':label,W/2,H*.50, W*.74);
    }
  }
  function startGame(){score=0;lives=3;level=1;victory=false;shots=[];fireHeld=false;mode='playing';setupBricks();resetBall();renderStats();status('playing');updateLabels();draw();lastTime=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);}
  function finishGame(){mode='over';cancelAnimationFrame(raf);raf=0;status('over');updateLabels();draw();tone(190,.18);}
  function resumeGame(){if(mode==='playing')return;if(mode==='ready'||mode==='over'){startGame();return;}mode='playing';status('playing');updateLabels();lastTime=0;raf=requestAnimationFrame(loop);draw();}
  function pauseGame(){if(mode==='playing'){mode='paused';fireHeld=false;cancelAnimationFrame(raf);raf=0;status('paused');updateLabels();draw();}else if(mode==='paused'){resumeGame();}}
  function recordScore(){if(score>best){best=score;safeSet('greenSquareBreakerBest',String(best));}renderStats();}
  function loop(now){
    if(mode!=='playing')return;const dt=Math.min(2,(now-(lastTime||now))/16.667||1);lastTime=now;
    if(fireHeld&&now-shotAt>=(prefs.difficulty==='hard'?220:prefs.difficulty==='easy'?400:310)){shotAt=now;shots.push({x:paddle.x+paddle.w/2,y:paddle.y-4,r:5,vy:-8.4*speedFactor()});tone(740,.02);}
    for(const b of bricks){if(!b.alive)continue;b.x+=b.dx*dt;if(b.x<4||b.x+b.w>W-4){b.dx*=-1;b.y+=3;}}
    for(const s of shots)s.y+=s.vy*dt;
    for(let i=shots.length-1;i>=0;i--){const s=shots[i];let hit=false;for(const b of bricks){if(!b.alive)continue;if(s.x>b.x&&s.x<b.x+b.w&&s.y>b.y&&s.y<b.y+b.h){b.hp--;if(b.hp<=0)b.alive=false;score+=b.alive?5:10;recordScore();tone(b.alive?360:600,.025);hit=true;break;}}if(hit||s.y<0)shots.splice(i,1);}
    if(bricks.some(b=>b.alive&&b.y+b.h>paddle.y-8)){lives--;renderStats();shots=[];setupBricks();resetBall();tone(230,.08);if(lives<=0){finishGame();return;}status('life');}
    if(bricks.every(b=>!b.alive)){score+=level*100;recordScore();if(level>=14){mode='over';victory=true;status('🎉 ۱۴ مرحله کامل شد!');}else{level++;setupBricks();status('clear');tone(780,.1);}renderStats();updateLabels();}
    draw();if(mode==='playing')raf=requestAnimationFrame(loop);
  }
  function movePaddle(clientX){const rect=canvas.getBoundingClientRect();if(!W||!rect.width)return;const x=(clientX-rect.left)*(W/rect.width);paddle.x=Math.max(0,Math.min(W-paddle.w,x-paddle.w/2));if(mode!=='playing')draw();}
  function open(){updateLabels();overlay.style.display='flex';overlay.setAttribute('aria-hidden','false');document.body.dataset.breakerOpen='1';requestAnimationFrame(()=>{resize();draw();});}
  function close(){overlay.style.display='none';overlay.setAttribute('aria-hidden','true');delete document.body.dataset.breakerOpen;if(mode==='playing')pauseGame();try{launchBtn.focus({preventScroll:true});}catch(_){} }
  launchBtn.addEventListener('click',open);
  $('breakerCloseBtn').addEventListener('click',close);$('breakerCloseBottomBtn').addEventListener('click',close);
  $('breakerStartBtn').addEventListener('click',startGame);$('breakerPauseBtn').addEventListener('click',pauseGame);
  $('breakerFireBtn').addEventListener('pointerdown',e=>{e.preventDefault();fireHeld=true;shotAt=0;try{e.currentTarget.setPointerCapture(e.pointerId);}catch(_){}},{passive:false});['pointerup','pointercancel','lostpointercapture'].forEach(ev=>$('breakerFireBtn').addEventListener(ev,()=>fireHeld=false));
  $('breakerSoundBtn').addEventListener('click',()=>{prefs.sound=!prefs.sound;savePrefs();updateLabels();if(prefs.sound)tone(620,.05);});
  $('breakerDifficulty').addEventListener('change',e=>{prefs.difficulty=['easy','normal','hard'].includes(e.target.value)?e.target.value:'normal';savePrefs();if(mode==='playing'){const sp=Math.hypot(ball.vx,ball.vy);const target=(3.15+Math.min(level-1,8)*.16)*speedFactor();if(sp>0){ball.vx=ball.vx/sp*target;ball.vy=ball.vy/sp*target;}}});
  canvas.addEventListener('pointerdown',e=>{e.preventDefault();movePaddle(e.clientX);if(mode==='playing'){fireHeld=true;shotAt=0;}try{canvas.setPointerCapture(e.pointerId);}catch(_){}},{passive:false});canvas.addEventListener('pointerup',()=>fireHeld=false);canvas.addEventListener('pointercancel',()=>fireHeld=false);
  canvas.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||e.buttons>0||e.pointerType==='pen')movePaddle(e.clientX);},{passive:true});
  window.addEventListener('resize',()=>{if(overlay.style.display!=='none')resize();});
  document.addEventListener('keyup',e=>{if(e.code==='Space')fireHeld=false;});document.addEventListener('keydown',e=>{if(overlay.style.display==='none')return;if(e.key==='Escape'){e.preventDefault();close();}else if(e.code==='Space'){e.preventDefault();if(mode==='playing'){fireHeld=true;shotAt=0;}else if(mode==='paused')resumeGame();}else if(e.key==='ArrowLeft'){e.preventDefault();paddle.x=Math.max(0,paddle.x-24);draw();}else if(e.key==='ArrowRight'){e.preventDefault();paddle.x=Math.min(W-paddle.w,paddle.x+24);draw();}});
  // Keep the main-menu launcher in sync with the game's four saved interface languages.
  const menu=$('startOverlay');if(menu&&window.MutationObserver){const obs=new MutationObserver(()=>{const wanted=text().launch;if(launchBtn.textContent!==wanted)launchBtn.textContent=wanted;});obs.observe(menu,{subtree:true,childList:true,characterData:true});}
  updateLabels();status('ready');renderStats();
})();
