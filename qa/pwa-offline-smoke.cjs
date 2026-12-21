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
      if (!target.startsWith(root + path.sep)) {
        res.writeHead(403).end('Forbidden');
        return;
      }
      fs.readFile(target, (error, data) => {
        if (error) { res.writeHead(404).end('Not found'); return; }
        res.writeHead(200, {
          'Content-Type': mime[path.extname(target)] || 'application/octet-stream',
          'Cache-Control': 'no-store'
        });
        res.end(data);
      });
    });
    server.once('error', reject);
    server.listen(4174, '127.0.0.1', () => resolve(server));
  });
}

async function main() {
  let server;
  let browser;
  const report = { status: 'FAIL', checks: {}, pageErrors: [] };
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
    const workerSource = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    if (!manifest.start_url || !manifest.scope || !Array.isArray(manifest.icons) || manifest.icons.length < 2) {
      throw new Error('PWA manifest is missing start_url, scope or required icons.');
    }
    if (!workerSource.includes('CACHE_NAME') || !workerSource.includes('CORE_ASSETS') ||
        !workerSource.includes("request.mode === 'navigate'")) {
      throw new Error('Service worker is missing its shell cache or offline navigation strategy.');
    }
    for (const icon of manifest.icons) {
      const iconPath = path.resolve(root, icon.src.replace(/^\.\//, ''));
      if (!iconPath.startsWith(root + path.sep) || !fs.existsSync(iconPath)) {
        throw new Error('Manifest icon is missing or escapes the project: ' + icon.src);
      }
    }
    report.checks.manifest = {
      name: manifest.name,
      startUrl: manifest.start_url,
      scope: manifest.scope,
      icons: manifest.icons.length
    };

    server = await startServer();
    browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'allow'
    });
    const page = await context.newPage();
    page.on('pageerror', error => report.pageErrors.push(error.stack || error.message));

    const response = await page.goto('http://127.0.0.1:4174/', { waitUntil: 'domcontentloaded' });
    if (!response || !response.ok()) throw new Error('PWA entry page did not load successfully.');
    await page.waitForFunction(() => 'serviceWorker' in navigator, null, { timeout: 5000 });
    await page.waitForFunction(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      return registrations.some(reg => !!reg.active);
    }, null, { timeout: 15000 });
    await page.waitForFunction(() => !!document.getElementById('startBtn'), null, { timeout: 10000 });

    const cacheState = await page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      const keys = await caches.keys();
      const cacheEntries = {};
      for (const key of keys) {
        const cache = await caches.open(key);
        cacheEntries[key] = (await cache.keys()).map(request => new URL(request.url).pathname);
      }
      return {
        controller: !!navigator.serviceWorker.controller,
        activeRegistration: registrations.some(reg => !!reg.active),
        cacheEntries
      };
    });
    if (!cacheState.activeRegistration || !Object.keys(cacheState.cacheEntries).length) {
      throw new Error('Service worker did not install an active shell cache: ' + JSON.stringify(cacheState));
    }
    const cachedPaths = Object.values(cacheState.cacheEntries).flat();
    for (const required of ['/index.html', '/manifest.json', '/icon-192.png', '/icon-512.png']) {
      if (!cachedPaths.some(pathname => pathname.endsWith(required))) {
        throw new Error('Offline shell is missing cached asset ' + required + ': ' + JSON.stringify(cacheState));
      }
    }
    report.checks.installAndCache = cacheState;

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!document.getElementById('startBtn'), null, { timeout: 10000 });
    const offlineState = await page.evaluate(() => ({
      title: document.title,
      startButton: !!document.getElementById('startBtn'),
      bodyTextLength: document.body.innerText.length,
      controller: !!navigator.serviceWorker.controller
    }));
    if (!offlineState.startButton || !offlineState.controller || offlineState.bodyTextLength < 20) {
      throw new Error('The app did not remain usable after a real browser offline reload: ' + JSON.stringify(offlineState));
    }
    report.checks.offlineReload = offlineState;
    await context.setOffline(false);

    await page.setViewportSize({ width: 1365, height: 768 });
    const responsive = await page.evaluate(() => ({
      viewportWidth: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth
    }));
    if (responsive.documentWidth > responsive.viewportWidth + 2) {
      throw new Error('Desktop layout has horizontal overflow: ' + JSON.stringify(responsive));
    }
    report.checks.desktopViewport = responsive;

    if (report.pageErrors.length) throw new Error('Browser page errors: ' + report.pageErrors.join(' | '));
    report.status = 'PASS';
    fs.writeFileSync(path.join(resultsDir, 'pwa-offline-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    report.error = error && error.stack ? error.stack : String(error);
    fs.writeFileSync(path.join(resultsDir, 'pwa-offline-report.json'), JSON.stringify(report, null, 2));
    console.error(JSON.stringify(report, null, 2));
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
