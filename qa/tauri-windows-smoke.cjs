'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');
const exe = process.env.GREEN_ESCAPE_EXE || path.resolve('artifacts/Green-Escape-Teacher-Demo-137.0.4-Portable-WebView2.exe');
const outDir = path.resolve('test-results/tauri-windows');
fs.mkdirSync(outDir, { recursive: true });
const errors = [];
const consoleErrors = [];
let child;
let browser;

async function waitForEndpoint(url, child, timeoutMs = 30000) {
  const started = Date.now();
  let lastError;
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return response.json();
    } catch (error) { lastError = error; }
    if (child && child.exitCode !== null) throw new Error('The Tauri EXE exited before WebView2 became ready (exit code ' + child.exitCode + ').');
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw new Error('WebView2 remote-debugging endpoint did not become ready: ' + (lastError?.message || url));
}

async function visibleCanvas(page) {
  return page.evaluate(() => {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return { exists: false };
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx || canvas.width < 2 || canvas.height < 2) {
      return { exists: true, width: canvas.width, height: canvas.height, context: !!ctx, painted: false };
    }
    const colors = new Set();
    for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) {
      const px = Math.min(canvas.width - 1, Math.floor((x + .5) * canvas.width / 32));
      const py = Math.min(canvas.height - 1, Math.floor((y + .5) * canvas.height / 24));
      const d = ctx.getImageData(px, py, 1, 1).data;
      colors.add(d[0] + ',' + d[1] + ',' + d[2]);
    }
    const style = getComputedStyle(canvas);
    return {
      exists: true, width: canvas.width, height: canvas.height,
      rect: { width: Math.round(rect.width), height: Math.round(rect.height) },
      display: style.display, uniqueSampleColors: colors.size, painted: colors.size >= 8,
      initComplete: !!window.__SEFINEH_INIT_COMPLETE,
      gameActive: document.body.classList.contains('game-active')
    };
  });
}

(async () => {
  const report = { exe, checks: {}, errors };
  try {
    if (!fs.existsSync(exe)) throw new Error('Built EXE not found: ' + exe);
    child = spawn(exe, [], {
      windowsHide: false,
      env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9222 --remote-allow-origins=*', WEBVIEW2_USER_DATA_FOLDER: path.resolve(outDir, 'webview2-profile') },
      stdio: 'ignore'
    });
    child.on('error', error => errors.push('process: ' + error.message));
    await waitForEndpoint('http://127.0.0.1:9222/json/version', child);
    browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
    const contexts = browser.contexts();
    if (!contexts.length) throw new Error('No WebView2 browser context was exposed.');
    const context = contexts[0];
    let page;
    for (let attempt = 0; attempt < 30; attempt++) {
      page = context.pages().find(p => /tauri\.localhost|file:\/\//.test(p.url()));
      if (page) break;
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    if (!page) page = context.pages()[0];
    if (!page) throw new Error('Tauri WebView2 did not expose a page.');
    page.on('pageerror', error => errors.push(error.stack || error.message));
    page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.setDefaultTimeout(15000);
    await page.waitForFunction(() => window.__SEFINEH_INIT_COMPLETE === true, null, { timeout: 20000 });
    report.checks.boot = await page.evaluate(() => ({
      url: location.href, title: document.title, readyState: document.readyState,
      initComplete: window.__SEFINEH_INIT_COMPLETE === true,
      canvasExists: !!document.getElementById('gameCanvas'),
      gameModePickerExists: !!document.getElementById('gameModePicker')
    }));
    if (!report.checks.boot.canvasExists || !report.checks.boot.gameModePickerExists) {
      throw new Error('Desktop app did not initialize the expected game UI: ' + JSON.stringify(report.checks.boot));
    }
    report.checks.brickBreakerHidden = await page.evaluate(() => {
      const button = document.getElementById('breakerQuestBtn');
      const slot = document.querySelector('.gm-breaker-slot');
      return { buttonDisplay: button ? getComputedStyle(button).display : 'missing', slotDisplay: slot ? getComputedStyle(slot).display : 'missing' };
    });
    if (report.checks.brickBreakerHidden.buttonDisplay !== 'none' || report.checks.brickBreakerHidden.slotDisplay !== 'none') {
      throw new Error('Brick-breaker is still visible in the desktop teacher demo: ' + JSON.stringify(report.checks.brickBreakerHidden));
    }
    await page.locator('#startBtn').click();
    await page.locator('#gmAircraftBtn').click();
    await page.waitForFunction(() => {
      const el = document.getElementById('stageOverlay');
      return !!el && getComputedStyle(el).display !== 'none';
    });
    const stageCount = await page.locator('#stageGrid .stageBtn').count();
    if (stageCount !== 15) throw new Error('Expected exactly 15 aircraft stages, got ' + stageCount);
    report.checks.stageSelector = { count: stageCount };
    const stageResults = [];
    for (let stage = 1; stage <= 15; stage++) {
      const button = page.locator('#stageGrid .stageBtn[data-stage="' + stage + '"]');
      if (!(await button.count())) throw new Error('Stage ' + stage + ' button is missing.');
      if (await button.evaluate(el => el.classList.contains('locked'))) throw new Error('Stage ' + stage + ' is locked in the desktop teacher demo.');
      await button.click();
      await page.waitForFunction(() => document.body.classList.contains('game-active'));
      await page.waitForTimeout(stage === 15 ? 1800 : 700);
      const canvas = await visibleCanvas(page);
      if (!canvas.exists || !canvas.painted || canvas.width < 100 || canvas.height < 100) {
        throw new Error('Stage ' + stage + ' canvas is blank or incorrectly sized: ' + JSON.stringify(canvas));
      }
      const playerSize = await page.evaluate(() => window.GameState?.get?.().player?.size ?? null);
      if (playerSize === null || playerSize < 80) {
        throw new Error('Desktop aircraft is too small at stage ' + stage + ': ' + playerSize);
      }
      let enemySize = null;
      if (stage === 15) {
        await page.waitForFunction(() => (window.GameState?.get?.().enemies || []).length > 0, null, { timeout: 8000 });
        enemySize = await page.evaluate(() => window.GameState.get().enemies[0]?.size ?? null);
        if (enemySize === null || enemySize < 50) {
          throw new Error('Desktop stage 15 enemy characters are too small: ' + enemySize);
        }
      }
      stageResults.push({ stage, playerSize, enemySize, canvas });
      await page.screenshot({ path: path.join(outDir, 'stage-' + String(stage).padStart(2, '0') + '.png') });
      if (stage < 15) {
        await page.evaluate(() => window.SEFINEH_START_AIRCRAFT());
        await page.waitForFunction(() => {
          const el = document.getElementById('stageOverlay');
          return !!el && getComputedStyle(el).display !== 'none';
        });
      }
    }
    report.checks.allStages = stageResults;
    report.checks.desktopViewport = await page.evaluate(() => ({
      width: innerWidth, height: innerHeight, dpr: devicePixelRatio,
      canvasRect: (() => { const r = document.getElementById('gameCanvas').getBoundingClientRect(); return { width: r.width, height: r.height }; })()
    }));
    report.pageErrors = errors;
    report.consoleErrors = consoleErrors;
    if (errors.length) throw new Error('JavaScript errors in the actual Tauri EXE: ' + errors.join(' | '));
    report.status = 'PASS';
    fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    report.status = 'FAIL';
    report.error = error.stack || String(error);
    report.pageErrors = errors;
    report.consoleErrors = consoleErrors;
    fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
    throw error;
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (child && !child.killed) { try { child.kill(); } catch {} }
  }
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
