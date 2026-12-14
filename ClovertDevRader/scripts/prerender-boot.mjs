// Pre-renders the first screen of every page that opens with a PageHeader band (title, eyebrow, intro) into
// app/dist/index.html. On load, a tiny inline script draws the band for the current #/route immediately,
// before any JavaScript bundle runs; the app mounts hidden and swaps itself in once its page has rendered
// (BootDone in App.jsx). The band's numbers (data-driven) are left out, so the pre-render is never stale.
// Runs after `vite build` (npm run build → postbuild). Skips quietly when no Chrome/Edge is installed.
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { markSvg } from '../brand/mark.mjs';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'app', 'dist', 'index.html');
const PORT = 4179;
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
if (!CHROME) { console.log('prerender: no Chrome/Edge found, skipped (the app works the same, just without the instant first band).'); process.exit(0); }
if (!existsSync(DIST)) { console.error('prerender: app/dist/index.html missing; run vite build first.'); process.exit(1); }

// Top-level routes from App.jsx (detail routes like #/topics/<slug> have their own headers and are not pre-rendered).
const ids = [...readFileSync(join(ROOT, 'app', 'src', 'App.jsx'), 'utf8').matchAll(/\{ id: '([a-z-]+)', group:/g)].map((m) => m[1]);

const preview = spawn(process.execPath, [join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--config', 'app/vite.config.js', '--port', String(PORT), '--strictPort', '--bypass-lock'], { cwd: ROOT, stdio: 'ignore' });
const stop = () => { try { preview.kill(); } catch { /* already gone */ } };
process.on('exit', stop);
const base = `http://localhost:${PORT}/`;
// Its own short-lived preview server (--bypass-lock: allowed next to a dev or preview server you have running).
let up = false;
for (let i = 0; i < 80 && !up; i++) { try { up = (await fetch(base)).ok; } catch { /* starting */ } if (!up) await new Promise((r) => setTimeout(r, 250)); }
if (!up) { stop(); console.error(`prerender: could not start a preview server on port ${PORT}; index.html left without the first band.`); process.exit(1); }

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const bands = {};
try {
  for (const id of ids) {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.setRequestInterception(true);
    page.on('request', (r) => (new URL(r.url()).pathname.includes('/api/') ? r.respond({ status: 404, body: '' }) : r.continue()));
    await page.goto(`${base}#/${id}`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('main h1', { timeout: 10000 }).catch(() => {});
    const html = await page.evaluate(() => {
      const band = document.querySelector('main > div > header.page-band');
      if (!band) return null;
      const c = band.cloneNode(true);
      c.querySelector(':scope > div.relative > div.flex')?.remove(); // the numbers / actions (data-driven)
      const mark = c.querySelector('h1')?.previousElementSibling?.querySelector('span[aria-hidden="true"]');
      if (mark) mark.innerHTML = '%MARK%'; // one shared copy of the logo SVG
      return c.outerHTML;
    });
    if (html) bands[id] = html;
    await ctx.close();
  }
} finally {
  await browser.close();
  stop();
}

// The inline boot script: draws the shell and the band for the current route, hides #root until the app is ready.
const boot = `<div id="boot"></div>
    <script>(function () {
      var B = ${JSON.stringify(bands)}, M = ${JSON.stringify(markSvg({ id: 'boot' }))};
      var h = (location.hash || '').replace(/^#\\/?/, '').split('/'), id = h[0] || 'dashboard';
      if (h.length > 1 && h[1]) return; // detail pages have their own headers
      var band = B[id]; if (!band) return;
      document.getElementById('boot').innerHTML =
        '<div class="min-h-screen lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]"><div class="grid-paper hidden bg-abyss lg:block"></div>' +
        '<div class="min-w-0"><div class="border-b border-line/80 bg-paper/95"><div class="h-14"></div></div>' +
        '<main class="mx-auto w-full max-w-[90rem] px-4 pb-28 pt-8 md:px-8 lg:pb-16"><div>' + band.replace('%MARK%', M) + '</div></main></div></div>';
      var root = document.getElementById('root'); root.hidden = true;
      setTimeout(function () { root.hidden = false; var b = document.getElementById('boot'); if (b) b.remove(); }, 10000); // never stay hidden
    })();</script>`;

let html = readFileSync(DIST, 'utf8').replace(/<div id="boot"><\/div>\s*<script>\(function \(\) \{[\s\S]*?\}\)\(\);<\/script>\s*/, '');
html = html.replace('<div id="root"></div>', `<div id="root"></div>\n    ${boot}`);
writeFileSync(DIST, html);
console.log(`prerender: ${Object.keys(bands).length} page bands written into app/dist/index.html (${Math.round(JSON.stringify(bands).length / 1024)} KB before gzip)`);
