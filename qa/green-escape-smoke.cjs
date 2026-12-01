'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = process.cwd();
const resultsDir = path.join(root, 'test-results');
fs.mkdirSync(resultsDir, { recursive: true });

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
    page.on('pageerror', error => allErrors.push(error.message));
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

    // AIRCRAFT MODE: start menu -> mode picker -> stage selector -> active canvas.
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    await page.locator('#startBtn').waitFor({ state: 'visible' });
    await openModePicker(page, consoleMessages);
    await page.locator('#gmAircraftBtn').click();
    await page.waitForFunction(() => {
      const el = document.getElementById('stageOverlay');
      return !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    });
    const stageCount = await page.locator('#stageGrid .stageBtn').count();
    if (stageCount !== 14) throw new Error('Aircraft stage selector should show 14 stages; found ' + stageCount + '.');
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
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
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
