// Renders the CLOVERT logo set from brand/mark.mjs with the project's own fonts, in the installed Chrome.
//   npm run brand   → brand/*.png, brand/clovert-mark.svg, app/public/favicon.svg, app/public/apple-touch-icon.png
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { markSvg } from '../brand/mark.mjs';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'brand');
const PUB = join(ROOT, 'app', 'public');
const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!CHROME) { console.error('No Chrome or Edge found. Set CHROME_PATH.'); process.exit(2); }

// Fonts are inlined as data URLs: a page set with setContent() may not load file:// fonts.
const font = (pkg, file) => `data:font/woff2;base64,${readFileSync(join(ROOT, 'node_modules', '@fontsource-variable', pkg, 'files', file)).toString('base64')}`;
const FONTS = `
@font-face { font-family: Display; src: url(${font('bricolage-grotesque', 'bricolage-grotesque-latin-wght-normal.woff2')}) format('woff2'); font-weight: 200 800; }
@font-face { font-family: Sans; src: url(${font('public-sans', 'public-sans-latin-wght-normal.woff2')}) format('woff2'); font-weight: 100 900; }
@font-face { font-family: Mono; src: url(${font('jetbrains-mono', 'jetbrains-mono-latin-wght-normal.woff2')}) format('woff2'); font-weight: 100 800; }
* { margin: 0; box-sizing: border-box; } html, body { background: transparent; }
`;

// The three values, each tied to its ring of the mark (inner → outer).
const VALUES = [['Understand', 'the technology', 0.55], ['Challenge', 'the output', 0.8], ['Engineer', 'the experience', 1]];

function lockup(theme) {
  const dark = theme === 'dark';
  const ink = dark ? '#F9FAFB' : '#0E1530';
  const sub = dark ? '#FBBF24' : '#1E3A8A';
  const soft = dark ? 'rgb(249 250 251 / .66)' : '#4A5672';
  const rule = dark ? 'rgb(249 250 251 / .16)' : '#E2E6EF';
  return `<div id="art" style="display:inline-flex;align-items:center;gap:72px;padding:96px 120px;${dark ? 'background:radial-gradient(120% 140% at 20% 30%,#13265F 0%,#0A1438 60%);' : ''}">
    <div style="width:340px;height:340px;flex:none">${markSvg({ id: `l-${theme}` })}</div>
    <div>
      <p style="font:700 148px/0.92 Display;letter-spacing:-0.035em;color:${ink}">CLOVERT<span style="color:#FBBF24">.</span></p>
      <p style="font:600 150px/0.92 Display;letter-spacing:-0.035em;color:${ink};opacity:.94">REAVES</p>
      <p style="margin-top:30px;font:600 25px/1 Mono;letter-spacing:.24em;color:${sub}">THE AI-EMPOWERED FRONTEND ENGINEER</p>
      <div style="margin-top:34px;padding-top:30px;border-top:2px solid ${rule};display:flex;gap:44px">
        ${VALUES.map(([v, rest, o], i) => `<div style="display:flex;align-items:center;gap:14px">
          <svg width="30" height="30" viewBox="0 0 30 30"><circle cx="15" cy="15" r="${6 + i * 3.5}" fill="none" stroke="${dark ? '#F9FAFB' : '#1E3A8A'}" stroke-opacity="${o}" stroke-width="3.2"/><circle cx="15" cy="15" r="2.6" fill="#FBBF24"/></svg>
          <p style="font:500 27px/1.15 Sans;color:${soft}"><b style="font-weight:750;color:${ink}">${v}</b> ${rest}</p></div>`).join('')}
      </div>
    </div>
  </div>`;
}

// A presentation board: the mark large, how it is built, and the lockup.
function showcase() {
  const legend = [
    ['Inner ring', 'Understand the technology', 'Fundamentals first: what it is and why it works.'],
    ['Middle ring', 'Challenge the output', 'AI drafts are questioned, measured and verified.'],
    ['Outer ring', 'Engineer the experience', 'Accessible, responsive, fast interfaces people use.'],
    ['Sweep', 'Clovert Dev Radar', 'Official sources, scanned weekly and labelled by maturity.'],
    ['Blip', 'Work that ships', 'Leaves the C only once it is verified: then it is published.'],
  ];
  return `<div id="art" style="width:2400px;height:1500px;position:relative;overflow:hidden;background:radial-gradient(90% 120% at 22% 40%,#1A3278 0%,#0A1438 62%);color:#F9FAFB;font-family:Sans">
    <div style="position:absolute;inset:0;background-image:radial-gradient(rgb(255 255 255 / .07) 1.5px,transparent 1.5px);background-size:30px 30px"></div>
    <div style="position:absolute;left:150px;top:200px;width:880px;height:880px">
      <svg viewBox="0 0 120 120" style="position:absolute;inset:-110px;width:1100px;height:1100px;overflow:visible">
        ${[14, 27, 40.5, 54].map((r) => `<circle cx="60" cy="60" r="${r}" fill="none" stroke="#F9FAFB" stroke-opacity=".07" stroke-width=".25" stroke-dasharray="${r === 54 ? '.6 1.2' : 'none'}"/>`).join('')}
        <line x1="60" y1="0" x2="60" y2="120" stroke="#F9FAFB" stroke-opacity=".06" stroke-width=".2"/><line x1="0" y1="60" x2="120" y2="60" stroke="#F9FAFB" stroke-opacity=".06" stroke-width=".2"/>
      </svg>
      ${markSvg({ id: 'show' })}
    </div>
    <div style="position:absolute;left:1180px;top:170px;right:150px">
      <p style="font:600 22px/1 Mono;letter-spacing:.26em;color:#FBBF24">CLOVERT REAVES · BRAND MARK</p>
      <p style="margin-top:26px;font:700 96px/0.98 Display;letter-spacing:-0.035em">Three rings.<br/>One signal<span style="color:#FBBF24">.</span></p>
      <div style="margin-top:56px;display:grid;gap:30px">
        ${legend.map(([k, t, d], i) => `<div style="display:grid;grid-template-columns:56px 1fr;gap:22px;align-items:start">
          <p style="font:600 22px/1.6 Mono;color:#FBBF24">0${i + 1}</p>
          <div style="border-top:1.5px solid rgb(249 250 251 / .14);padding-top:16px">
            <p style="font:600 18px/1 Mono;letter-spacing:.18em;color:rgb(249 250 251 / .6)">${k.toUpperCase()}</p>
            <p style="margin-top:10px;font:650 38px/1.1 Display;letter-spacing:-0.02em">${t}</p>
            <p style="margin-top:6px;font:400 25px/1.4 Sans;color:rgb(249 250 251 / .7)">${d}</p>
          </div></div>`).join('')}
      </div>
    </div>
    <p style="position:absolute;left:150px;bottom:120px;font:600 22px/1 Mono;letter-spacing:.2em;color:rgb(249 250 251 / .55)">NAVY #1E3A8A · ELECTRIC #FBBF24 · PAPER #F9FAFB · ABYSS #0A1438</p>
  </div>`;
}

mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage();

async function render(html, file, { scale = 2, transparent = true } = {}) {
  await page.setViewport({ width: 2600, height: 1600, deviceScaleFactor: scale });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}</style></head><body>${html}</body></html>`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const el = await page.$('#art');
  await el.screenshot({ path: join(OUT, file), omitBackground: transparent });
  console.log(`brand/${file}`);
}

await render(lockup('light'), 'clovert-logo.png');
await render(lockup('dark'), 'clovert-logo-dark.png', { transparent: false });
await render(`<div id="art" style="width:512px;height:512px">${markSvg({ id: 'm' })}</div>`, 'clovert-mark.png');
await render(showcase(), 'clovert-brand-board.png', { scale: 1, transparent: false });

// Favicon and touch icon for the dashboard.
writeFileSync(join(OUT, 'clovert-mark.svg'), markSvg({ id: 'cm' }));
writeFileSync(join(PUB, 'favicon.svg'), markSvg({ id: 'fav' }));
await page.setViewport({ width: 180, height: 180, deviceScaleFactor: 1 });
await page.setContent(`<!doctype html><html><body style="margin:0;background:#0A1438"><div id="art" style="width:180px;height:180px">${markSvg({ tile: false, id: 't' }).replace('viewBox="0 0 120 120"', 'viewBox="-6 -6 132 132"')}</div></body></html>`);
await (await page.$('#art')).screenshot({ path: join(PUB, 'apple-touch-icon.png') });
console.log('app/public/favicon.svg, app/public/apple-touch-icon.png');

// App icons for the installable dashboard (manifest.webmanifest). The maskable one keeps the mark
// inside the central safe zone, on a full abyss background, so any icon shape crops cleanly.
for (const [file, size, pad] of [['icon-192.png', 192, 6], ['icon-512.png', 512, 6], ['icon-maskable-512.png', 512, 34]]) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#0A1438"><div id="art" style="width:${size}px;height:${size}px;background:radial-gradient(circle at 30% 25%,#1E3A8A,#0A1438 70%)">${markSvg({ tile: false, id: `i${size}${pad}` }).replace('viewBox="0 0 120 120"', `viewBox="${-pad} ${-pad} ${120 + pad * 2} ${120 + pad * 2}"`)}</div></body></html>`);
  await (await page.$('#art')).screenshot({ path: join(PUB, file) });
  console.log(`app/public/${file}`);
}
await browser.close();
