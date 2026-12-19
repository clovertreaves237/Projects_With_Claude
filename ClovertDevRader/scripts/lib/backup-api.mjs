// P-09 Backup and restore, for `npm run dev` (called from records-api.mjs).
//   GET  /api/backup                    → { files: [{ path, encoding: 'utf8' | 'base64', data }] }  everything that is yours
//   POST /api/restore { files, dryRun } → { summary: { new, changed, same, refused } }; writes only when dryRun is false
// What is yours: records/**/*.md, progress/plan.json, radar/inbox.json, studio/** (projects, images, kits, templates;
// not exports, which can be re-made). Nothing else can be read or written through these routes, and every path is
// checked against those folders after normalising it, so "../" tricks are refused.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, relative, sep } from 'node:path';
import { ROOT } from './records.mjs';

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const TEXT = /\.(md|json|ya?ml|txt)$/i;
const allowed = (rel) => {
  const p = rel.split(sep).join('/');
  if (p.includes('..') || p.startsWith('/')) return false;
  return (/^records\/.+\.md$/.test(p) && !p.includes('/.obsidian/')) || p === 'progress/plan.json' || p === 'radar/inbox.json'
    || (/^studio\/[a-z0-9_-]+\/.+/.test(p) && !/^studio\/[^/]+\/exports\//.test(p));
};
function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) walk(full, out); else out.push(full);
  }
  return out;
}

export function backupFiles() {
  const files = [];
  for (const full of [...walk(join(ROOT, 'records')), join(ROOT, 'progress', 'plan.json'), join(ROOT, 'radar', 'inbox.json'), ...walk(join(ROOT, 'studio'))]) {
    if (!existsSync(full) || !statSync(full).isFile()) continue;
    const rel = relative(ROOT, full).split(sep).join('/');
    if (!allowed(rel)) continue;
    const text = TEXT.test(rel);
    files.push({ path: rel, encoding: text ? 'utf8' : 'base64', data: readFileSync(full, text ? 'utf8' : 'base64') });
  }
  return files;
}

export function restoreFiles(files, dryRun = true) {
  if (!Array.isArray(files) || files.length > 20_000) throw new HttpError(422, 'A backup is a list of files');
  const summary = { new: 0, changed: 0, same: 0, refused: [] };
  const writes = [];
  for (const f of files) {
    const rel = normalize(String(f?.path ?? '')).split(sep).join('/');
    if (!allowed(rel) || !['utf8', 'base64'].includes(f.encoding) || typeof f.data !== 'string') { summary.refused.push(String(f?.path ?? '?')); continue; }
    const buf = Buffer.from(f.data, f.encoding);
    const full = join(ROOT, rel);
    if (!full.startsWith(ROOT)) { summary.refused.push(rel); continue; }
    if (!existsSync(full)) summary.new++;
    else if (Buffer.compare(readFileSync(full), buf) === 0) { summary.same++; continue; }
    else summary.changed++;
    writes.push([full, buf]);
  }
  if (!dryRun) for (const [full, buf] of writes) { mkdirSync(dirname(full), { recursive: true }); writeFileSync(full, buf); }
  return summary;
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Backup too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new HttpError(400, 'Body is not valid JSON')); } });
    req.on('error', reject);
  });
}

export async function handleBackup(req, url) {
  if (url.pathname === '/api/backup' && req.method === 'GET') return { status: 200, body: { ok: true, created: new Date().toISOString(), files: backupFiles() } };
  if (url.pathname === '/api/restore' && req.method === 'POST') {
    const body = await readBody(req, 300_000_000);
    return { status: 200, body: { ok: true, dryRun: body.dryRun !== false, summary: restoreFiles(body.files, body.dryRun !== false) } };
  }
  return null;
}
