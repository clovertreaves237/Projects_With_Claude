// UI audit: every page at phone, tablet and desktop widths, in the installed Chrome (no browser download).
// Checks: horizontal overflow, elements cut off at the viewport edge, console/page errors, and axe-core
// accessibility violations (WCAG 2.2 A/AA). Saves full-page screenshots to audit/ (git-ignored).
//   npm run dev            (in another terminal)
//   npm run audit:ui       → exits 1 if any page fails
//   npm run audit:ui -- --only dashboard,topics --widths 390
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'audit');
const BASE = process.env.AUDIT_URL ?? 'http://localhost:5173/';
const arg = (k) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : null; };

const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!CHROME) { console.error('No Chrome or Edge found. Set CHROME_PATH.'); process.exit(2); }

const ROUTES = ['dashboard', 'planner', 'planner/3', 'archive/schedule/public-ai-to-reality-02-responsive', 'why', 'ideas/public-ai-to-reality-01-hierarchy-review', 'gaps/new', 'assessments/new/flexbox', 'curriculum', 'curriculum/D1', 'curriculum/D8', 'topics', 'topics/cycle-3', 'topics/fetch-api', 'assessments',
  'resources', 'creators', 'projects', 'ai-lab', 'gaps', 'radar', 'evaluations', 'ideas', 'pipeline', 'archive', 'monthly', 'quarterly'];
const only = arg('--only')?.split(',');
const widths = (arg('--widths') ?? '390,768,1440').split(',').map(Number);
const routes = only ? ROUTES.filter((r) => only.includes(r)) : ROUTES;

mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars'] });
const axeSource = require('fs').readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const results = [];

for (const width of widths) {
  const page = await browser.newPage();
  // Never touch the owner's progress/plan.json or records: answer every write and the progress read here.
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.pathname.endsWith('/api/progress')) return r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, progress: { start_date: null, ticks: {} } }) });
    if (u.pathname.includes('/api/') && r.method() !== 'GET') return r.respond({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    return r.continue();
  });
  await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); // stable screenshots
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  // A fixed cycle start date, so the planner and "Today" render their full state.
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.evaluate((dark) => { localStorage.setItem('clovert.cycleStart', JSON.stringify('2026-12-07')); localStorage.setItem('clovert.theme', dark ? 'dark' : 'light'); }, process.argv.includes('--dark'));

  for (const route of routes) {
    errors.length = 0;
    await page.goto(`${BASE}#/${route}`, { waitUntil: 'networkidle0' });
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('main h1', { timeout: 8000 }).catch(() => errors.push('no h1 rendered'));
    await new Promise((r) => setTimeout(r, 250));

    const layout = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const scroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) return p; } return null; };
      const cut = [];
      for (const el of document.querySelectorAll('main *, header *, aside *')) {
        const r = el.getBoundingClientRect();
        if (!r.width || getComputedStyle(el).visibility === 'hidden') continue;
        if ((r.right > vw + 1 || r.left < -1) && !scroller(el) && !el.closest('[aria-hidden="true"]') && !el.closest('.sr-only')) {
          const fixed = el.closest('aside'); if (fixed && fixed.inert) continue; // closed off-canvas menu (inert: hidden from focus and AT)
          cut.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').slice(0, 3).join('.') : ''} → ${Math.round(r.right)}px`);
        }
      }
      cut.sort((a, b) => parseInt(b.split('→ ')[1]) - parseInt(a.split('→ ')[1]));
      return { overflow: document.documentElement.scrollWidth - vw, cut: [...new Set(cut)].slice(0, 8) };
    });

    await page.evaluate(axeSource);
    const axe = await page.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, count: v.nodes.length, target: v.nodes[0]?.target?.join(' '), summary: v.nodes[0]?.failureSummary?.split('\n')[1]?.trim() }));
    });

    const file = `${route.replaceAll('/', '_')}@${width}.png`;
    await page.screenshot({ path: join(OUT, file), fullPage: true });
    const pass = layout.overflow <= 0 && !layout.cut.length && !axe.length && !errors.length;
    results.push({ route, width, pass, overflow: layout.overflow, cut: layout.cut, axe, errors: [...errors], file });
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${String(width).padStart(4)}  ${route.padEnd(18)}${layout.overflow > 0 ? `  overflow +${layout.overflow}px` : ''}${layout.cut.length ? `  cut:${layout.cut.length}` : ''}${axe.length ? `  axe:${axe.map((a) => `${a.id}(${a.count})`).join(',')}` : ''}${errors.length ? `  errors:${errors.length}` : ''}`);
  }
  await page.close();
}
await browser.close();
writeFileSync(join(OUT, 'report.json'), JSON.stringify(results, null, 1));
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} page-width checks passed. Screenshots and report.json in audit/.`);
process.exit(failed.length ? 1 : 0);
