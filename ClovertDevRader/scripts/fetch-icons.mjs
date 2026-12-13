// Fetches each resource's and creator's site icon once, into app/public/icons/, so the app can show them
// offline. Contacts each site directly (no third-party icon service). Re-run when sites are added.
//   npm run icons            (skips hosts already fetched)
//   npm run icons -- --force
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRecords } from './lib/records.mjs';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'app', 'public', 'icons');
const INDEX = join(OUT, 'index.json');
const force = process.argv.includes('--force');
const MAX = 200_000;
const TYPES = { 'image/png': 'png', 'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico', 'image/svg+xml': 'svg', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; clovert-dev-radar icon fetcher)' };

const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };
const records = loadRecords();
const urls = [
  ...records.filter((r) => r.type === 'resource').map((r) => r.data.url),
  ...records.filter((r) => r.type === 'creator').map((r) => r.data.link),
].filter(Boolean);
const hosts = [...new Set(urls.map(host).filter(Boolean))].sort();

mkdirSync(OUT, { recursive: true });
const index = existsSync(INDEX) && !force ? JSON.parse(readFileSync(INDEX, 'utf8')) : {};

async function get(url, ms = 8000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { signal: c.signal, redirect: 'follow', headers: UA }); } finally { clearTimeout(t); }
}

// The page's own <link rel="icon">, else /favicon.ico.
async function candidates(h) {
  const list = [];
  try {
    const res = await get(`https://${h}/`);
    if (res.ok && (res.headers.get('content-type') ?? '').includes('html')) {
      const html = (await res.text()).slice(0, 200_000);
      const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).filter((l) => /rel=["'][^"']*\b(icon|apple-touch-icon)\b/i.test(l));
      links.sort((a, b) => (/apple-touch-icon/i.test(b) ? 1 : 0) - (/apple-touch-icon/i.test(a) ? 1 : 0) || (/\.svg/i.test(b) ? 1 : 0) - (/\.svg/i.test(a) ? 1 : 0));
      for (const l of links) { const href = l.match(/href=["']([^"']+)["']/i)?.[1]; if (href) list.push(new URL(href, res.url).href); }
    }
  } catch { /* fall through to /favicon.ico */ }
  list.push(`https://${h}/favicon.ico`);
  return [...new Set(list)];
}

let ok = 0; let failed = 0;
for (const h of hosts) {
  if (index[h] && existsSync(join(OUT, index[h]))) continue;
  let saved = null;
  for (const url of await candidates(h)) {
    try {
      const res = await get(url);
      const type = (res.headers.get('content-type') ?? '').split(';')[0].trim();
      const ext = TYPES[type];
      if (!res.ok || !ext) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (!buf.length || buf.length > MAX) continue;
      if (ext === 'svg' && /<script|on\w+=/i.test(buf.toString('utf8'))) continue; // never keep scripted SVG
      const file = `${h.replace(/[^a-z0-9.-]/gi, '_')}.${ext}`;
      writeFileSync(join(OUT, file), buf);
      saved = file;
      break;
    } catch { /* try the next candidate */ }
  }
  if (saved) { index[h] = saved; ok++; console.log(`  ✓ ${h}`); } else { failed++; console.log(`  · ${h} (no icon)`); }
}
writeFileSync(INDEX, `${JSON.stringify(index, null, 2)}\n`);
console.log(`\nIcons: ${ok} new, ${failed} without an icon, ${Object.keys(index).length} in app/public/icons/index.json`);
