// Exports the share card (1200×630, live progress) to media/progress-card.png.
//   npm run dev        (in another terminal)
//   npm run card
import puppeteer from 'puppeteer-core';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'media');
const BASE = process.env.AUDIT_URL ?? 'http://localhost:5173/';
const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!CHROME) { console.error('No Chrome or Edge found. Set CHROME_PATH.'); process.exit(2); }
try { await fetch(BASE); } catch { console.error(`The dev server isn't running at ${BASE}. Start it with npm run dev.`); process.exit(2); }

mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1300, height: 760, deviceScaleFactor: 1 });
await page.goto(`${BASE}#/card`, { waitUntil: 'networkidle0' });
await page.waitForSelector('[data-card-ready]', { timeout: 10000 });
await page.evaluate(() => document.fonts.ready);
await new Promise((r) => setTimeout(r, 400));
await (await page.$('[data-card-ready]')).screenshot({ path: join(OUT, 'progress-card.png') });
console.log('media/progress-card.png  1200×630');
await browser.close();
