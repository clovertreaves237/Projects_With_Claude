// P-10 offline: after `vite build`, list every file the static site needs and give the service worker a build-specific
// version, so a new deploy installs a fresh worker (old caches are dropped) and every page opens offline, not only the
// pages already visited. The large on-demand model files (MediaPipe, UpscalerJS) are left out: they download the first
// time a Studio tool needs them and are cached then.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const DIST = join(import.meta.dirname, '..', 'app', 'dist');
if (!existsSync(join(DIST, 'sw.js'))) { console.warn('precache: no app/dist/sw.js (run npm run build)'); process.exit(0); }
const SKIP = /^(mediapipe|upscaler)\/|^sw\.js$|^precache\.json$|\.map$/;
const files = [];
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const f = join(d, e.name); if (e.isDirectory()) walk(f); else files.push(f); } };
walk(DIST);
const list = files.map((f) => relative(DIST, f).split(sep).join('/')).filter((p) => !SKIP.test(p)).sort();
const hash = createHash('sha256');
for (const p of list) hash.update(p).update(readFileSync(join(DIST, p)));
const version = `clovert-${hash.digest('hex').slice(0, 12)}`;
writeFileSync(join(DIST, 'precache.json'), JSON.stringify({ version, files: list.map((p) => `./${p}`) }));
const sw = readFileSync(join(DIST, 'sw.js'), 'utf8').replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`);
writeFileSync(join(DIST, 'sw.js'), sw);
const bytes = list.reduce((n, p) => n + statSync(join(DIST, p)).size, 0);
console.log(`precache: ${list.length} files (${(bytes / 1048576).toFixed(1)} MB), service worker ${version}`);
