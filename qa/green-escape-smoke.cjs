'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const vm = require('node:vm');

const root = process.cwd();
const resultsDir = path.join(root, 'test-results');
fs.mkdirSync(resultsDir, { recursive: true });

const sourceHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const inlineScripts = [...sourceHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
for (let index = 0; index < inlineScripts.length; index++) {
  if (/\bsrc\s*=/.test(inlineScripts[index][1])) continue;
  new vm.Script(inlineScripts[index][2], { filename: 'index-inline-' + (index + 1) + '.js' });
}


const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8'
};

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let pathname;
      try { pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname); }
      catch { res.writeHead(400).end('Bad request'); return; }
      if (pathname === '/') pathname = '/index.html';
      const target = path.resolve(root, '.' + pathname);
      if (!target.startsWith(root + path.sep) && target !== path.join(root, 'index.html')) {
        res.writeHead(403).end('Forbidden'); return;
      }
      fs.readFile(target, (error, data) => {
        if (error) { res.writeHead(404).end('Not found'); return; }
        res.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(data);
      });
    });
    server.once('error', reject);
    server.listen(4173, '127.0.0.1', () => resolve(server));
  });
}

async function isVisible(locator) {
  return locator.evaluate(el => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
  });
}

async function frameMetrics(page, durationMs = 1400) {
  const before = await page.evaluate(() => window.__greenEscapeRafTicks || 0);
  await page.waitForTimeout(durationMs);
  return page.evaluate(({ before, durationMs }) => {
    const after = window.__greenEscapeRafTicks || 0;
    const times = window.__greenEscapeRafTimes || [];
    const recent = times.slice(-Math.max(2, after - before));
    const gaps = recent.slice(1).map((v, i) => v - recent[i]);
    return {
      frames: after - before,
      fps: Number(((after - before) * 1000 / durationMs).toFixed(1)),
      maxFrameGapMs: gaps.length ? Number(Math.max(...gaps).toFixed(1)) : null
    };
  }, { before, durationMs });
}

async function openModePicker(page, consoleMessages) {
  const initial = await page.evaluate(() => ({
    pickerExists: !!document.getElementById('gameModePicker'),
    startExists: !!document.getElementById('startBtn'),
    launchExists: !!document.getElementById('breakerQuestBtn'),
    scriptApi: typeof window.SEFINEH_MODE_PICKER,
    scriptTag: !!document.getElementById('v129-mode-picker'),
    ready: document.readyState
  }));
  await page.locator('#startBtn').click();
  await page.waitForTimeout(120);
  const state = await page.evaluate(() => {
    const el = document.getElementById('gameModePicker');
    const btn = document.getElementById('startBtn');
    return {
      scriptApi: typeof window.SEFINEH_MODE_PICKER,
      ariaHidden: el?.getAttribute('aria-hidden') ?? null,
      inlineDisplay: el?.style.display ?? null,
      computedDisplay: el ? getComputedStyle(el).display : null,
      computedStyle: el ? (() => { const s=getComputedStyle(el); return {position:s.position,top:s.top,right:s.right,bottom:s.bottom,left:s.left,width:s.width,height:s.height,minWidth:s.minWidth,minHeight:s.minHeight,transform:s.transform,visibility:s.visibility,opacity:s.opacity,overflow:s.overflow}; })() : null,
      viewport: {innerWidth:window.innerWidth,innerHeight:window.innerHeight,docWidth:document.documentElement.clientWidth,docHeight:document.documentElement.clientHeight,bodyRect:(()=>{const r=document.body.getBoundingClientRect();return {width:r.width,height:r.height};})()},
      pickerRect: el ? (() => { const r=el.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height}; })() : null,
      startRect: btn ? (() => { const r=btn.getBoundingClientRect(); return {width:r.width,height:r.height}; })() : null,
      bodyModePickerOpen: document.body.dataset.modePickerOpen || null
    };
  });
  if (state.ariaHidden !== 'false' || state.computedDisplay === 'none') {
    throw new Error('Mode picker did not open after Start. Diagnostics: ' + JSON.stringify({initial,state,consoleMessages}));
  }
  const picker = page.locator('#gameModePicker');
  if (!(await isVisible(picker))) throw new Error('Mode picker is hidden despite open state: ' + JSON.stringify({initial,state}));
}

async function setAndInspectGuideTheme(page, theme, screenshotName) {
  await page.locator('#settingsBtn').waitFor({ state: 'visible' });
  await page.locator('#settingsBtn').click();
  await page.waitForFunction(() => {
    const panel = document.getElementById('settingsOverlay');
    const day = document.getElementById('dayModeBtn');
    return !!panel && getComputedStyle(panel).display !== 'none' && !!day && getComputedStyle(day).display !== 'none';
  }, null, { timeout: 8000 });
  await page.locator(theme === 'day' ? '#dayModeBtn' : '#nightModeBtn').waitFor({ state: 'visible' });
  await page.locator(theme === 'day' ? '#dayModeBtn' : '#nightModeBtn').click();
  await page.locator('#closeSettingsBtn').click();
  await page.locator('#guideBtn').click();
  await page.waitForFunction(expected => {
    const overlay = document.getElementById('guideOverlay');
    return !!overlay && getComputedStyle(overlay).display !== 'none' && overlay.classList.contains(expected);
  }, theme);

  const visual = await page.evaluate(() => {
    const overlay = document.getElementById('guideOverlay');
    const card = overlay?.querySelector('.startCard');
    const title = overlay?.querySelector('.startTitle');
    const paragraph = overlay?.querySelector('.guideContent p');
    if (!overlay || !card || !title || !paragraph) return null;
    return {
      classes: [...overlay.classList],
      cardBackground: getComputedStyle(card).backgroundImage,
      titleBackground: getComputedStyle(title).backgroundImage,
      paragraphColor: getComputedStyle(paragraph).color
    };
  });

  if (!visual) throw new Error('Guide theme elements were missing.');
  if (theme === 'day') {
    if (!visual.classes.includes('day') || visual.classes.includes('night')) throw new Error('Guide did not enter day mode: ' + JSON.stringify(visual));
    if (!visual.cardBackground.includes('248, 250, 252')) throw new Error('Guide card did not use the light surface: ' + JSON.stringify(visual));
    if (!visual.titleBackground.includes('5, 150, 105')) throw new Error('Guide title did not use the light-theme title palette: ' + JSON.stringify(visual));
    if (visual.paragraphColor !== 'rgb(42, 58, 74)') throw new Error('Guide body text is not using the readable light-theme color: ' + JSON.stringify(visual));
  } else {
    if (!visual.classes.includes('night') || visual.classes.includes('day')) throw new Error('Guide did not enter night mode: ' + JSON.stringify(visual));
    if (!visual.cardBackground.includes('22, 32, 58')) throw new Error('Guide night surface changed unexpectedly: ' + JSON.stringify(visual));
    if (visual.paragraphColor !== 'rgb(232, 238, 245)') throw new Error('Guide body text is not using the night-theme color: ' + JSON.stringify(visual));
  }

  await page.screenshot({ path: path.join(resultsDir, screenshotName), fullPage: false });
  await page.locator('#closeGuideBtn').click();
  return visual;
}

(async () => {
  let server;
  let browser;
  const allErrors = [];
  const consoleMessages = [];
  let page;
  const report = { viewport: '390x844, DPR 2, mobile emulation', checks: {} };

  try {
    server = await startServer();
    browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block'
    });
    page = await context.newPage();
    page.on('console', msg => consoleMessages.push(msg.type() + ': ' + msg.text()));
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => allErrors.push(error.stack || error.message));
    await page.addInitScript(() => {
      const nativeRaf = window.requestAnimationFrame.bind(window);
      window.__greenEscapeRafTicks = 0;
      window.__greenEscapeRafTimes = [];
      window.requestAnimationFrame = callback => nativeRaf(timestamp => {
        window.__greenEscapeRafTicks++;
        window.__greenEscapeRafTimes.push(timestamp);
        if (window.__greenEscapeRafTimes.length > 3000) window.__greenEscapeRafTimes.shift();
        callback(timestamp);
      });
    });


    // STAGE 15: launch the real Halloween stage; exercise characters, the 100-point boss and pumpkin collision.
    await page.goto('http://127.0.0.1:4173/?e2e=1', { waitUntil: 'domcontentloaded' });
    await page.locator('#startBtn').waitFor({ state: 'visible' });
    await openModePicker(page, consoleMessages);
    await page.locator('#gmAircraftBtn').click();
    await page.waitForFunction(() => getComputedStyle(document.getElementById('stageOverlay')).display !== 'none');
    const stage15Button = page.locator('#stageGrid .stageBtn[data-stage="15"]');
    if (!(await stage15Button.count())) throw new Error('Stage 15 button is missing.');
    if (await stage15Button.evaluate(el => el.classList.contains('locked'))) throw new Error('Stage 15 must be unlocked.');
    await stage15Button.click();
    await page.waitForFunction(() => document.body.classList.contains('game-active'));
    await page.waitForFunction(() => !!window.__SEFINEH_E2E && !!document.getElementById('gameCanvas')?.width);
    const halloweenState = await page.evaluate(() => window.__SEFINEH_E2E.snapshot());
    if (halloweenState.selectedTheme !== 'halloween' || halloweenState.renderTheme !== 'halloween') {
      throw new Error('Stage 15 did not activate its Halloween theme: ' + JSON.stringify(halloweenState));
    }
    if (halloweenState.ambientStage !== 15) throw new Error('Stage 15 ambient profile was not selected.');
    const halloweenEnemy = await page.evaluate(() => window.__SEFINEH_E2E.spawnThemeEnemy());
    const allowedEnemies = ['ghost','pumpkin','bat','candy','toy_doll','snowflake','snowball','snowman'];
    if (!halloweenEnemy.length || !allowedEnemies.includes(halloweenEnemy[0].type)) {
      throw new Error('Stage 15 did not spawn a themed character: ' + JSON.stringify(halloweenEnemy));
    }
    const pumpkinBoss = await page.evaluate(() => window.__SEFINEH_E2E.spawn100PointBoss());
    if (!pumpkinBoss || pumpkinBoss.type !== 'halloween_pumpkin_king' || pumpkinBoss.scoreMilestone !== 100) {
      throw new Error('The 100-point Pumpkin King boss was not created: ' + JSON.stringify(pumpkinBoss));
    }
    if (pumpkinBoss.size < 100 || pumpkinBoss.health < 25) {
      throw new Error('The Pumpkin King is not using the large/durable boss profile: ' + JSON.stringify(pumpkinBoss));
    }
    const pumpkinProjectiles = await page.evaluate(() => window.__SEFINEH_E2E.firePumpkin());
    if (!pumpkinProjectiles.some(p => p.kind === 'halloween_pumpkin')) {
      throw new Error('The Pumpkin King did not launch a pumpkin projectile: ' + JSON.stringify(pumpkinProjectiles));
    }
    const pumpkinHit = await page.evaluate(() => window.__SEFINEH_E2E.hitByPumpkin());
    if (!pumpkinHit || !pumpkinHit.hit || pumpkinHit.after !== pumpkinHit.before - 1) {
      throw new Error('Pumpkin projectile did not use the player collision/life system: ' + JSON.stringify(pumpkinHit));
    }
    const stageMusic = await page.evaluate(async () => {
      const api = window.__SEFINEH_E2E;
      const profiles = api.stageAmbienceProfiles();
      const names = new Set(profiles.map(item => item.name));
      const melodies = new Set(profiles.map(item => item.notes.join(',')));
      if (profiles.length !== 15 || names.size !== 15 || melodies.size !== 15 ||
          profiles.some((item, index) => item.stage !== index + 1 || item.notes.length < 8)) {
        throw new Error('Expected 15 distinct eight-note stage music profiles: ' + JSON.stringify(profiles));
      }
      const transitions = [];
      for (const profile of profiles) {
        const state = api.setStageAmbience(profile.stage);
        if (state.stage !== profile.stage || state.profile !== profile.name ||
            !state.timerActive || state.activeNodes < 3 || state.contextState !== 'running') {
          throw new Error('Stage ' + profile.stage + ' ambience did not start cleanly: ' + JSON.stringify(state));
        }
        transitions.push({
          stage: profile.stage, name: profile.name, wave: profile.wave,
          interval: profile.interval, activeNodes: state.activeNodes
        });
        await new Promise(resolve => setTimeout(resolve, 35));
      }
      const muted = api.setMusicEnabled(false);
      if (muted.musicEnabled || muted.timerActive || muted.activeNodes !== 0) {
        throw new Error('Turning music off did not stop and release the stage ambience: ' + JSON.stringify(muted));
      }
      const resumed = api.setMusicEnabled(true);
      if (!resumed.musicEnabled || !resumed.timerActive || resumed.stage !== 15 ||
          resumed.contextState !== 'running' || resumed.activeNodes < 3) {
        throw new Error('Turning music back on did not resume the current stage ambience: ' + JSON.stringify(resumed));
      }
      api.setStageAmbience(15);
      return {
        profileCount: profiles.length, uniqueNames: names.size, uniqueMelodies: melodies.size,
        transitions, mute: { stopped: !muted.timerActive && muted.activeNodes === 0 },
        resume: { playing: resumed.timerActive, currentStage: resumed.stage, contextState: resumed.contextState }
      };
    });
    const audioOutput = await page.evaluate(async () => {
      const api = window.__SEFINEH_E2E;
      api.setSoundEnabled(true);
      api.setMusicEnabled(true);
      api.setSoundVolume(0.7);
      api.setMusicVolume(0.55);
      api.setStageAmbience(15);
      const suspendedState = await api.suspendAudioForTest();
      if (suspendedState !== 'suspended') throw new Error('Could not place AudioContext in the suspended cold-start test state.');
      // Reproduce the exact production ordering: resume is requested, then music starts immediately.
      const resumePromise = api.resumeAudio();
      const immediateStart = api.startMusic();
      const resumed = await resumePromise;
      await new Promise(resolve => setTimeout(resolve, 220));
      const state = api.ambientState();
      const probe = await api.probeOutput();
      return { state, probe, suspendedState, resumed, immediateStart };
    });
    if (audioOutput.probe.contextState !== 'running' ||
        audioOutput.probe.musicRms < 0.00005 ||
        audioOutput.probe.soundRms < 0.00005 ||
        audioOutput.probe.outputRms < 0.00005 ||
        audioOutput.state.musicEnabled !== true ||
        audioOutput.state.timerActive !== true) {
      throw new Error('Actual Web Audio output is silent or the stage ambience failed to recover: ' + JSON.stringify(audioOutput));
    }
    const halloweenAudio = await page.evaluate(() => window.__SEFINEH_E2E.audioCheck());
    if (halloweenAudio.ambientStage !== 15 || !halloweenAudio.bossCue || !halloweenAudio.tossCue ||
        !halloweenAudio.victoryCue || halloweenAudio.stageProfiles?.length !== 15 ||
        !halloweenAudio.ambientState?.timerActive || halloweenAudio.ambientState.contextState !== 'running') {
      throw new Error('Halloween sound cues or Stage 15 ambience are not connected: ' + JSON.stringify(halloweenAudio));
    }
    report.checks.stageMusic = stageMusic;
    report.checks.audioOutput = audioOutput;
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(resultsDir, 'halloween-stage-15.png'), fullPage: false });
    report.checks.halloweenStage15 = {
      stage: 15, theme: halloweenState.renderTheme, ambientStage: halloweenState.ambientStage,
      enemy: halloweenEnemy[0].type, boss: pumpkinBoss, projectile: pumpkinProjectiles[0],
      projectileCollision: pumpkinHit, audio: halloweenAudio
    };

    // AIRCRAFT MODE: start menu -> mode picker -> stage selector -> active canvas.
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    await page.locator('#startBtn').waitFor({ state: 'visible' });

    // TEACHER DEMO: commercial store and guide entry points must not be visible.
    const demoMenuVisibility = await page.evaluate(() => ({
      guide: getComputedStyle(document.getElementById('guideBtn')).display,
      store: getComputedStyle(document.getElementById('storeBtn')).display
    }));
    if (demoMenuVisibility.guide !== 'none' || demoMenuVisibility.store !== 'none') {
      throw new Error('Teacher demo must hide Guide and Store buttons: ' + JSON.stringify(demoMenuVisibility));
    }
    report.checks.teacherDemoMenu = demoMenuVisibility;
    // Temporarily reveal the retained guide overlay only for its existing theme regression tests.
    await page.evaluate(() => document.documentElement.classList.remove('teacher-demo-beta'));

    // GUIDE THEME: verify both palette variants on the actual mobile-sized guide modal.
    const lightGuide = await setAndInspectGuideTheme(page, 'day', 'guide-light-theme.png');
    const darkGuide = await setAndInspectGuideTheme(page, 'night', 'guide-dark-theme.png');
    report.checks.guideTheme = { light: lightGuide, dark: darkGuide };

    await openModePicker(page, consoleMessages);
    await page.locator('#gmAircraftBtn').click();
    await page.waitForFunction(() => {
      const el = document.getElementById('stageOverlay');
      return !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    });
    const stageCount = await page.locator('#stageGrid .stageBtn').count();
    if (stageCount !== 15) throw new Error('Aircraft stage selector should show 15 stages; found ' + stageCount + '.');
    const firstUnlocked = page.locator('#stageGrid .stageBtn:not(.locked)').first();
    if (!(await firstUnlocked.count())) throw new Error('No playable aircraft stage is available.');
    await firstUnlocked.click();
    await page.waitForFunction(() => document.body.classList.contains('game-active'));
    await page.waitForFunction(() => {
      const c = document.getElementById('gameCanvas');
      return !!c && c.width > 0 && c.height > 0;
    });
    const aircraftFrames = await frameMetrics(page, 1500);
    const aircraftCanvas = await page.evaluate(() => {
      const c = document.getElementById('gameCanvas');
      const ctx = c && c.getContext('2d');
      if (!ctx) return { width: c?.width || 0, height: c?.height || 0, painted: false };
      const points = [];
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
        const px = Math.min(c.width - 1, Math.floor((x + .5) * c.width / 5));
        const py = Math.min(c.height - 1, Math.floor((y + .5) * c.height / 5));
        points.push(...ctx.getImageData(px, py, 1, 1).data);
      }
      return { width: c.width, height: c.height, painted: points.some((v, i) => i % 4 !== 3 && v > 0) };
    });
    await page.screenshot({ path: path.join(resultsDir, 'aircraft-mode.png'), fullPage: false });
    if (aircraftFrames.fps < 35) throw new Error('Aircraft animation frame rate was below 35 FPS: ' + aircraftFrames.fps);
    if (!aircraftCanvas.painted) throw new Error('Aircraft canvas appears not to be drawing.');
    report.checks.aircraft = { entered: true, stages: stageCount, canvas: aircraftCanvas, ...aircraftFrames };

    // AIR BRICK BREAKER: same entry path -> independent canvas and animation loop.
    await page.goto('http://127.0.0.1:4173/?e2e=1', { waitUntil: 'domcontentloaded' });
    await page.locator('#startBtn').waitFor({ state: 'visible' });
    await openModePicker(page);
    await page.locator('#breakerQuestBtn').click();
    await page.waitForFunction(() => {
      const el = document.getElementById('breakerQuestOverlay');
      return !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    });
    await page.locator('#breakerStartBtn').click();
    await page.waitForFunction(() => {
      const el = document.getElementById('breakerStatus');
      return !!el && el.textContent.includes('حرکت بده');
    });
    await page.waitForFunction(() => {
      const c = document.getElementById('breakerCanvas');
      return !!c && c.width > 0 && c.height > 0;
    });
    const breakerFrames = await frameMetrics(page, 1500);
    await page.locator('#breakerFireBtn').dispatchEvent('pointerdown', {
      pointerId: 1, pointerType: 'touch', clientX: 195, clientY: 720, buttons: 1, isPrimary: true
    });
    await page.waitForTimeout(500);
    await page.locator('#breakerFireBtn').dispatchEvent('pointerup', {
      pointerId: 1, pointerType: 'touch', clientX: 195, clientY: 720, buttons: 0, isPrimary: true
    });
    const breakerCanvas = await page.evaluate(() => {
      const c = document.getElementById('breakerCanvas');
      const ctx = c && c.getContext('2d');
      if(!ctx||!c||c.width<2||c.height<2)return {width:c?.width||0,height:c?.height||0,painted:false,uniqueColors:0};const colors=new Set();for(let y=0;y<5;y++)for(let x=0;x<5;x++){const px=Math.min(c.width-1,Math.floor((x+.5)*c.width/5)),py=Math.min(c.height-1,Math.floor((y+.5)*c.height/5)),d=ctx.getImageData(px,py,1,1).data;colors.add(`${d[0]},${d[1]},${d[2]},${d[3]}`);}return {width:c.width,height:c.height,painted:colors.size>=4,uniqueColors:colors.size};
    });
    await page.screenshot({ path: path.join(resultsDir, 'air-brick-breaker.png'), fullPage: false });
    if (breakerFrames.fps < 35) throw new Error('Air Brick Breaker animation frame rate was below 35 FPS: ' + breakerFrames.fps);
    if (!breakerCanvas.painted) throw new Error('Air Brick Breaker canvas is blank or not visibly drawing: ' + JSON.stringify(breakerCanvas));

    // Pause must stop its RAF loop, not just change the button label.
    await page.locator('#breakerPauseBtn').click();
    await page.waitForFunction(() => document.getElementById('breakerStatus')?.textContent.includes('متوقف شد'));
    const pausedFrames = await frameMetrics(page, 500);
    const pausedImageA = await page.locator('#breakerCanvas').evaluate(c => c.toDataURL());
    await page.waitForTimeout(350);
    const pausedImageB = await page.locator('#breakerCanvas').evaluate(c => c.toDataURL());
    if (pausedFrames.frames > 3) throw new Error('Breaker continued scheduling frames while paused: ' + pausedFrames.frames);
    if (pausedImageA !== pausedImageB) throw new Error('Breaker canvas kept changing while paused.');
    await page.locator('#breakerPauseBtn').click();
    const resumedFrames = await frameMetrics(page, 700);
    if (resumedFrames.fps < 25) throw new Error('Breaker did not resume its animation loop.');
    const breakerStage15 = await page.evaluate(() => {
      const api = window.__SEFINEH_BREAKER_E2E;
      if (!api) throw new Error('Air Brick Breaker E2E API is missing.');
      const started = api.setStage(15);
      const completed = api.completeStage();
      return { started, completed };
    });
    if (breakerStage15.started.level !== 15 || breakerStage15.started.brickCount < 1 ||
        !breakerStage15.started.icons.some(icon => ['🎃','👻','🦇'].includes(icon))) {
      throw new Error('Air Brick Breaker Stage 15 did not initialize correctly: ' + JSON.stringify(breakerStage15.started));
    }
    if (breakerStage15.completed.mode !== 'over' || !breakerStage15.completed.victory) {
      throw new Error('Air Brick Breaker Stage 15 did not complete successfully: ' + JSON.stringify(breakerStage15.completed));
    }
    report.checks.breakerStage15 = breakerStage15;
    report.checks.airBrickBreaker = {
      entered: true, canvas: breakerCanvas, ...breakerFrames,
      paused: { framesDuringPause: pausedFrames.frames, canvasStable: pausedImageA === pausedImageB },
      resumed: resumedFrames
    };

    if (allErrors.length) throw new Error('Browser page errors: ' + allErrors.join(' | '));
    report.pageErrors = [];
    report.status = 'PASS';
    fs.writeFileSync(path.join(resultsDir, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    report.status = 'FAIL';
    report.error = error && error.stack ? error.stack : String(error);
    report.pageErrors = allErrors;
    fs.writeFileSync(path.join(resultsDir, 'report.json'), JSON.stringify(report, null, 2));
    if (page) await page.screenshot({ path: path.join(resultsDir, 'failure-state.png'), fullPage: false }).catch(() => {});
    console.error(JSON.stringify(report, null, 2));
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
