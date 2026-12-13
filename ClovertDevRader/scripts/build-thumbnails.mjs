// Exports each video idea's thumbnail as a PNG, from the brand template in the idea bank.
//   npm run dev              (in another terminal)
//   npm run thumbs           → media/thumbnails/<slug>.png   (1280×720; shorts and reels 1080×1920)
//   npm run thumbs -- --only public-ai-to-reality-01-hierarchy-review
// Private practice videos are skipped (they don't get a designed thumbnail).
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'media', 'thumbnails');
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

const data = JSON.parse(readFileSync(join(ROOT, 'app', 'public', 'data', 'records.json'), 'utf8'));
const only = arg('--only')?.split(',');
const videos = (data.video ?? []).filter((v) => v.thumbnail_idea && v.visibility === 'public' && (!only || only.includes(v.slug)));
if (!videos.length) { console.log('No public videos with a thumbnail_idea to export.'); process.exit(0); }

try { await fetch(BASE); } catch { console.error(`The dev server isn't running at ${BASE}. Start it with npm run dev.`); process.exit(2); }

mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage();
for (const v of videos) {
  const vertical = ['short', 'reel'].includes(v.format);
  await page.setViewport({ width: vertical ? 1180 : 1380, height: vertical ? 2020 : 820, deviceScaleFactor: 1 });
  await page.goto(`${BASE}#/thumb/${v.slug}`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('[data-thumb-ready]', { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  await (await page.$('[data-thumb-ready] > div[role="img"]')).screenshot({ path: join(OUT, `${v.slug}.png`) });
  console.log(`media/thumbnails/${v.slug}.png  ${vertical ? '1080×1920' : '1280×720'}`);
}
await browser.close();
