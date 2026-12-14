// Web Vitals on the production build, as a mid-range phone on a slow mobile network would see them.
//   npm run build && npm run preview      (in another terminal; serves app/dist on http://localhost:4173)
//   npm run perf
// Conditions = Lighthouse's mobile defaults (stricter than "Fast 4G"): 150 ms RTT, 1.6 Mbps down,
// 750 kbps up, CPU 4x slower, 412x823 viewport, cold cache. Targets: LCP < 2.5 s, CLS < 0.1,
// total blocking time < 200 ms, interaction (INP proxy) < 200 ms.
import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';

const BASE = process.env.PERF_URL ?? 'http://localhost:4173/';
const ROUTES = (process.argv.find((a) => a.startsWith('--routes='))?.slice(9) ?? 'dashboard,ideas,curriculum,planner,resources').split(',');
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
try { await fetch(BASE); } catch { console.error(`Nothing at ${BASE}. Run npm run build && npm run preview first.`); process.exit(2); }

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const RUNS = Number(process.argv.find((a) => a.startsWith('--runs='))?.slice(7) ?? 3);
const samples = [];
for (const route of ROUTES.flatMap((r) => Array(RUNS).fill(r))) {
  // A fresh, isolated context per route: no HTTP cache and no service worker from an earlier load.
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.setViewport({ width: 412, height: 823, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625 });
  // Diagnostic: --kill=<selector> switches off animation for one selector.
  const kill = process.argv.find((x) => x.startsWith('--kill='))?.slice(7);
  if (kill) await page.evaluateOnNewDocument((k) => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = `${k}{animation:none!important;transition:none!important}`; document.head.append(st); }), kill);
  // Diagnostic: CSS animations/transitions off, JavaScript left as is.
  if (process.argv.includes('--no-css-motion')) await page.evaluateOnNewDocument(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}'; document.head.append(st); }));
  if (process.argv.includes('--reduced-motion')) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  let bytes = 0;
  cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
  // Never write the owner's progress: answer the API here (the preview build has none anyway).
  await page.setRequestInterception(true);
  page.on('request', (r) => (new URL(r.url()).pathname.includes('/api/') ? r.respond({ status: 404, body: '' }) : r.continue()));
  await page.evaluateOnNewDocument(() => {
    window.__v = { lcp: 0, cls: 0, tbt: 0, fcp: 0, inp: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    window.__shifts = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__v.cls += e.value; if (e.value > 0.01) window.__shifts.push(`${Math.round(e.startTime)}ms ${e.value.toFixed(3)} ${e.sources.map((x) => `${x.node?.nodeName}.${String(x.node?.className ?? '').slice(0, 50)}`).join(' | ')}`); } }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__v.fcp = e.startTime; }).observe({ type: 'paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (window.__v.fcp && e.startTime > window.__v.fcp) window.__v.tbt += Math.max(0, e.duration - 50); }).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.inp = Math.max(window.__v.inp, e.duration); }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  });
  const t0 = Date.now();
  await page.goto(`${BASE}#/${route}`, { waitUntil: 'networkidle0', timeout: 120000 });
  const loaded = Date.now() - t0;
  await new Promise((r) => setTimeout(r, 1500));
  // Load metrics are read here, before any interaction (Lighthouse's blocking time also stops at load).
  const atLoad = await page.evaluate(() => ({ ...window.__v }));
  if (process.argv.includes('--shifts')) console.log(route, await page.evaluate(() => window.__shifts));
  // One real interaction: open search (Ctrl K) and type, the heaviest common action.
  await page.keyboard.down('Control'); await page.keyboard.press('k'); await page.keyboard.up('Control');
  await page.keyboard.type('flex', { delay: 60 });
  await new Promise((r) => setTimeout(r, 800));
  const v = { ...atLoad, inp: (await page.evaluate(() => window.__v)).inp };
  samples.push({ route, fcp: Math.round(v.fcp), lcp: Math.round(v.lcp), cls: +v.cls.toFixed(3), tbt: Math.round(v.tbt), inp: Math.round(v.inp), kb: Math.round(bytes / 1024), loaded });
  await ctx.close();
}
await browser.close();
// Median of the runs per route (single runs on a throttled headless CPU vary a lot).
const med = (xs) => { const a = [...xs].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
const rows = ROUTES.map((route) => { const r = samples.filter((x) => x.route === route); return Object.fromEntries([['route', route], ...['fcp', 'lcp', 'cls', 'tbt', 'inp', 'kb', 'loaded'].map((k) => [k, med(r.map((x) => x[k]))])]); });
const ok = (r) => r.lcp < 2500 && r.cls < 0.1 && r.tbt < 200 && r.inp < 200;
console.log(`median of ${RUNS} cold runs per route`);
console.log('route          FCP ms  LCP ms   CLS    TBT ms  INP ms  KB');
for (const r of rows) console.log(`${ok(r) ? 'PASS' : 'FAIL'} ${r.route.padEnd(10)} ${String(r.fcp).padStart(6)} ${String(r.lcp).padStart(7)} ${String(r.cls).padStart(6)} ${String(r.tbt).padStart(7)} ${String(r.inp).padStart(7)} ${String(r.kb).padStart(5)}`);
process.exit(rows.every(ok) ? 0 : 1);
