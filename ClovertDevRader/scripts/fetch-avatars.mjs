// Fetches each creator's real profile picture once, into app/public/creators/, so the Creators page
// can show it offline. Approved approach (2026-12-17): unavatar.io, no API key.
//   • YouTube link        → the channel avatar (unavatar.io/youtube/<handle>)
//   • personal site       → the GitHub profile the site links to most (unavatar.io/github/<user>)
//   • OVERRIDES below     → a fixed source when the guess is wrong
// Nothing found → no file, and the page keeps the initials. Re-run when creators are added.
//   npm run avatars            (skips creators already fetched)
//   npm run avatars -- --force
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRecords } from './lib/records.mjs';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'app', 'public', 'creators');
const INDEX = join(OUT, 'index.json');
const force = process.argv.includes('--force');
const MAX = 400_000;
const SIZE = 160;
const TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; clovert-dev-radar avatar fetcher)' };

// slug → unavatar path (e.g. 'github/someone' or 'youtube/@channel'); null = keep initials.
const OVERRIDES = {
  'harry-roberts': 'github/csswizardry', // the site's most-linked repo is his inuitcss framework, not his profile
  'sara-soueidan': 'github/SaraSoueidan', // her site links no GitHub profile
};
// GitHub paths that are never a person's profile.
const NOT_USERS = new Set(['sponsors', 'features', 'topics', 'orgs', 'about', 'login', 'join', 'settings', 'marketplace', 'collections', 'site', 'apps', 'readme', 'w3c', 'whatwg', 'mdn', 'github', 'microsoft', 'google', 'googlechrome', 'facebook', 'vercel', 'nodejs', 'tc39', 'mozilla']);

async function get(url, ms = 10000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { signal: c.signal, redirect: 'follow', headers: UA }); } finally { clearTimeout(t); }
}

async function sourceFor(c) {
  if (c.slug in OVERRIDES) return OVERRIDES[c.slug];
  for (const u of [c.link, c.best_material].filter(Boolean)) {
    const yt = u.match(/youtube\.com\/(@[\w.-]+)/i);
    if (yt) return `youtube/${yt[1].slice(1)}`;
  }
  try {
    const res = await get(c.link);
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 400_000);
    const tally = new Map();
    for (const m of html.matchAll(/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))(?=["'/?#\s<])/g)) {
      const u = m[1];
      if (!NOT_USERS.has(u.toLowerCase())) tally.set(u, (tally.get(u) ?? 0) + 1);
    }
    const best = [...tally].sort((a, b) => b[1] - a[1])[0];
    return best ? `github/${best[0]}` : null;
  } catch { return null; }
}

const creators = loadRecords().filter((r) => r.type === 'creator').map((r) => ({ slug: r.slug ?? r.data.slug, ...r.data }));
mkdirSync(OUT, { recursive: true });
const index = existsSync(INDEX) && !force ? JSON.parse(readFileSync(INDEX, 'utf8')) : {};
let ok = 0; let none = 0;
for (const c of creators) {
  if (index[c.slug] && existsSync(join(OUT, index[c.slug].file))) continue;
  const src = await sourceFor(c);
  if (!src) { none++; console.log(`  ${c.slug.padEnd(22)} initials (no YouTube link or GitHub profile found)`); continue; }
  try {
    const res = await get(`https://unavatar.io/${src}?fallback=false`);
    const type = (res.headers.get('content-type') ?? '').split(';')[0].trim();
    const buf = Buffer.from(await res.arrayBuffer());
    if (!res.ok || !TYPES[type] || buf.length < 500 || buf.length > MAX) throw new Error(`HTTP ${res.status} ${type} ${buf.length} B`);
    const file = `${c.slug}.${TYPES[type]}`;
    writeFileSync(join(OUT, file), buf);
    index[c.slug] = { file, source: src };
    ok++;
    console.log(`  ${c.slug.padEnd(22)} ${src}`);
  } catch (e) { none++; console.log(`  ${c.slug.padEnd(22)} initials (${src}: ${e.message})`); }
}
// Shrink every new avatar to a 160×160 JPEG (square, centre-cropped): the page shows them at 56 px, so the
// originals (up to ~250 KB) would only cost bandwidth. Uses the Chrome the other scripts already use.
const todo = Object.entries(index).filter(([, v]) => v.size !== SIZE && existsSync(join(OUT, v.file)));
if (todo.length) {
  const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
  if (!CHROME) console.log('No Chrome or Edge found (set CHROME_PATH): avatars kept at their original size.');
  else {
    const { default: puppeteer } = await import('puppeteer-core');
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
    const page = await browser.newPage();
    for (const [slug, v] of todo) {
      const ext = v.file.split('.').pop();
      const mime = Object.entries(TYPES).find(([, e]) => e === ext)?.[0] ?? 'image/png';
      const src = `data:${mime};base64,${readFileSync(join(OUT, v.file)).toString('base64')}`;
      const out = await page.evaluate(async (s, n) => {
        const im = new Image(); im.src = s; await im.decode();
        const side = Math.min(im.naturalWidth, im.naturalHeight);
        const c = document.createElement('canvas'); c.width = n; c.height = n;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, n, n);
        x.drawImage(im, (im.naturalWidth - side) / 2, (im.naturalHeight - side) / 2, side, side, 0, 0, n, n);
        return c.toDataURL('image/jpeg', 0.86).split(',')[1];
      }, src, SIZE);
      const file = `${slug}.jpg`;
      writeFileSync(join(OUT, file), Buffer.from(out, 'base64'));
      if (file !== v.file) rmSync(join(OUT, v.file), { force: true });
      index[slug] = { ...v, file, size: SIZE };
    }
    await browser.close();
    console.log(`Resized ${todo.length} to ${SIZE}×${SIZE}.`);
  }
}
writeFileSync(INDEX, `${JSON.stringify(index, null, 2)}\n`);
console.log(`Avatars: ${ok} fetched, ${none} kept as initials, ${Object.keys(index).length} in app/public/creators/index.json`);
