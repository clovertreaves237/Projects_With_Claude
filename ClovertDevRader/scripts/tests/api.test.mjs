// The rules the app enforces when it writes records (scripts/lib/records-api.mjs), run against a temporary
// copy of the project, so the owner's files are never touched. Run: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, existsSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';

const REAL = join(import.meta.dirname, '..', '..');
const TMP = mkdtempSync(join(tmpdir(), 'clovert-test-'));
for (const d of ['schema', 'records', 'docs']) cpSync(join(REAL, d), join(TMP, d), { recursive: true });
mkdirSync(join(TMP, 'radar'), { recursive: true });
cpSync(join(REAL, 'radar', 'inbox.json'), join(TMP, 'radar', 'inbox.json'));
process.env.CLOVERT_ROOT = TMP; // must be set before the modules below load

let handleRequest; let validate; let matter;
before(async () => {
  ({ handleRequest } = await import('../lib/records-api.mjs'));
  ({ validate } = await import('../validate.mjs'));
  matter = (await import('gray-matter')).default;
});
after(() => rmSync(TMP, { recursive: true, force: true }));

const req = (method, url, body, headers = {}) => {
  const r = Readable.from(body === undefined ? [] : [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))]);
  Object.assign(r, { method, url, headers: { host: 'localhost:5173', 'content-type': 'application/json', ...headers } });
  return r;
};
const call = async (method, url, body, headers) => {
  try { return await handleRequest(req(method, url, body, headers)); }
  catch (e) { return { status: e.status ?? 500, body: { ok: false, error: e.message } }; }
};
const fm = (rel) => matter(readFileSync(join(TMP, rel), 'utf8')).data;

test('health answers', async () => {
  const r = await call('GET', '/api/health');
  assert.equal(r.status, 200);
});

test('writes from another origin, or without JSON, are refused', async () => {
  assert.equal((await call('POST', '/api/gaps', {}, { origin: 'http://evil.example' })).status, 403);
  assert.equal((await call('POST', '/api/gaps', 'x=1', { 'content-type': 'application/x-www-form-urlencoded' })).status, 415);
  assert.equal((await call('PATCH', '/api/gaps/..%2F..%2Fpackage', {})).status, 404);
});

test('gaps: a gap closes only with closing evidence (KG-05)', async () => {
  const c = await call('POST', '/api/gaps', { gap_type: 'conceptual', severity: 'improvement', source: 'flexbox', missing: 'why min-width 0 fixes overflow' });
  assert.equal(c.status, 201);
  assert.equal((await call('PATCH', `/api/gaps/${c.body.slug}`, { status: 'closed' })).status, 422);
  assert.equal((await call('PATCH', `/api/gaps/${c.body.slug}`, { status: 'closed', closing_evidence: 'https://codepen.io/x' })).status, 200);
  assert.equal(fm(`records/gaps/${c.body.slug}.md`).status, 'closed');
  assert.equal((await call('POST', '/api/gaps', { gap_type: 'nope', source: 'flexbox', missing: 'x' })).status, 422);
});

test('videos: the Ready rule: topic level reached and all five checks, or investigation framing (BR-03)', async () => {
  const all5 = { problem: true, concepts: true, demo: true, verified: true, limits: true };
  const r = await call('PATCH', '/api/videos/developer-insights-baseline', { status: 'published', visibility: 'public' });
  assert.equal(r.status, 422);
  assert.match(r.body.error, /BR-03/);
  // All five checks, but the topic (web-standards) has no level yet and the video needs L2: still not ready.
  const low = await call('PATCH', '/api/videos/developer-insights-baseline', { status: 'ready', readiness_checks: all5 });
  assert.equal(low.status, 422);
  assert.match(low.body.error, /needs L2/);
  // Raise the topic to L2 the only way a level changes: an assessment with evidence.
  assert.equal((await call('POST', '/api/assessments', { topic: 'web-standards', level_claimed: 2, date: '2026-12-13', set_level: true,
    evidence: [{ rubric_item: 'implemented-independently', note: 'built it' }] })).status, 201);
  assert.equal((await call('PATCH', '/api/videos/developer-insights-baseline', { status: 'ready', readiness_checks: all5 })).status, 200);
  const ok = await call('PATCH', '/api/videos/developer-insights-baseline', { status: 'published', visibility: 'public', link: 'https://youtu.be/x',
    readiness_checks: all5 });
  assert.equal(ok.status, 200);
  const v = fm('records/videos/developer-insights-baseline.md');
  assert.equal(v.status, 'published');
  assert.match(String(v.publish_date), /^\d{4}-\d{2}-\d{2}$/);
});

test('videos: an investigation may go out before the level, without "verified", but needs the other four checks', async () => {
  const slug = 'public-ai-to-reality-01-hierarchy-review'; // framing: investigation; topic interface-analysis has no level; needs L2
  assert.match(fm(`records/videos/${slug}.md`).framing, /investigation/i);
  assert.equal((await call('PATCH', `/api/videos/${slug}`, { status: 'ready', readiness_checks: { problem: true } })).status, 422);
  assert.equal((await call('PATCH', `/api/videos/${slug}`, { status: 'ready', readiness_checks: { problem: true, concepts: true, demo: true, limits: true } })).status, 200);
});

test('videos: an open critical gap on the topic blocks publishing (BR-04)', async () => {
  await call('POST', '/api/gaps', { gap_type: 'verification', severity: 'critical', source: 'interface-analysis', missing: 'contrast not measured' });
  const r = await call('PATCH', '/api/videos/public-ai-to-reality-01-hierarchy-review', { status: 'published', visibility: 'public' });
  assert.equal(r.status, 422);
  assert.match(r.body.error, /BR-04/);
});

test('videos: schedules must be in the future; links must be https', async () => {
  assert.equal((await call('PATCH', '/api/videos/public-ai-to-reality-02-responsive', { scheduled_for: '2020-01-01T10:00' })).status, 422);
  const future = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 16);
  assert.equal((await call('PATCH', '/api/videos/public-ai-to-reality-02-responsive', { scheduled_for: future })).status, 200);
  assert.equal(fm('records/videos/public-ai-to-reality-02-responsive.md').scheduled_for, future);
  assert.equal((await call('PATCH', '/api/videos/public-ai-to-reality-02-responsive', { link: 'javascript:alert(1)' })).status, 422);
});

test('assessments: evidence is required, and the level is raised but never lowered (BR-02)', async () => {
  assert.equal((await call('POST', '/api/assessments', { topic: 'flexbox', level_claimed: 2, evidence: [] })).status, 422);
  assert.equal((await call('POST', '/api/assessments', { topic: 'flexbox', level_claimed: 2, evidence: [{ rubric_item: 'debugged' }] })).status, 422, 'evidence needs a proof link or note');
  assert.equal((await call('PATCH', '/api/topics/flexbox', { level_current: 3 })).status, 422, 'levels only via assessments');
  const a = await call('POST', '/api/assessments', { topic: 'flexbox', level_claimed: 3, date: '2026-12-13', set_level: true, evidence: [{ rubric_item: 'implemented-independently', proof_link: 'https://codepen.io/x' }] });
  assert.equal(a.status, 201);
  const file = 'records/topics/flexbox.md';
  assert.equal(fm(file).level_current, 3);
  assert.ok(fm(file).evidence.includes(a.body.slug));
  await call('POST', '/api/assessments', { topic: 'flexbox', level_claimed: 1, date: '2026-12-14', set_level: true, evidence: [{ rubric_item: 'debugged', note: 'fixed overflow' }] });
  assert.equal(fm(file).level_current, 3, 'a lower claim must not lower the level');
});

test('triage: keeping needs exactly one maturity label (IR-04); dismiss marks the item', async () => {
  const inbox = JSON.parse(readFileSync(join(TMP, 'radar', 'inbox.json'), 'utf8'));
  const [a, b] = inbox.items.filter((i) => i.state === 'new');
  assert.equal((await call('POST', '/api/triage', { id: a.id, action: 'keep', category: 'E', relevance: 2 })).status, 422);
  const k = await call('POST', '/api/triage', { id: a.id, action: 'keep', category: 'E', maturity: 'stable', relevance: 2 });
  assert.equal(k.status, 200);
  assert.equal(fm(`records/radar/${k.body.slug}.md`).maturity, 'stable');
  assert.equal((await call('POST', '/api/triage', { id: b.id, action: 'dismiss' })).status, 200);
  const after = JSON.parse(readFileSync(join(TMP, 'radar', 'inbox.json'), 'utf8'));
  assert.equal(after.items.find((i) => i.id === b.id).state, 'dismissed');
  // A kept update moves along the maturity ladder later; one valid label only, and the other fields stay.
  assert.equal((await call('PATCH', `/api/updates/${k.body.slug}`, { maturity: 'mostly-done' })).status, 422);
  assert.equal((await call('PATCH', `/api/updates/${k.body.slug}`, { maturity: 'production-ready', relevance: 3 })).status, 200);
  const u = fm(`records/radar/${k.body.slug}.md`);
  assert.equal(u.maturity, 'production-ready');
  assert.equal(u.relevance, 3);
  assert.equal(u.category, 'E');
  assert.equal((await call('PATCH', '/api/updates/no-such-update', { maturity: 'stable' })).status, 404);
});

test('progress: tick ids are checked; the file round-trips', async () => {
  assert.equal((await call('PUT', '/api/progress', { ticks: { '../x': { study: true } } })).status, 422);
  assert.equal((await call('PUT', '/api/progress', { start_date: '14/12/2026' })).status, 422);
  const ok = await call('PUT', '/api/progress', { start_date: '2026-12-14', ticks: { 'c1-w1-Mon': { study: true, produce: false } } });
  assert.equal(ok.status, 200);
  const got = await call('GET', '/api/progress');
  assert.deepEqual(got.body.progress.ticks, { 'c1-w1-Mon': { study: true } });
});

test('progress: feed minutes are checked, and ticking never wipes them', async () => {
  assert.equal((await call('PUT', '/api/progress', { start_date: null, ticks: {}, feed_minutes: { 'Sunday': 30 } })).status, 422);
  assert.equal((await call('PUT', '/api/progress', { start_date: null, ticks: {}, feed_minutes: { '2026-12-13': 9999 } })).status, 422);
  assert.equal((await call('PUT', '/api/progress', { start_date: '2026-12-14', ticks: {}, feed_minutes: { '2026-12-13': 40, '2026-12-06': 0 } })).status, 200);
  // A client that only knows about ticks (older tab, or the planner) saves without the field: minutes stay.
  assert.equal((await call('PUT', '/api/progress', { start_date: '2026-12-14', ticks: { 'c1-w1-Tue': { study: true } } })).status, 200);
  const got = (await call('GET', '/api/progress')).body.progress;
  assert.deepEqual(got.feed_minutes, { '2026-12-13': 40 });
  assert.deepEqual(got.ticks, { 'c1-w1-Tue': { study: true } });
});

test('reviews and experiments are created; every record still validates', async () => {
  assert.equal((await call('POST', '/api/reviews', { period: 'weekly' })).status, 422);
  assert.equal((await call('POST', '/api/reviews', { period: 'weekly', date: '2026-12-13', wins: ['x'] })).status, 201);
  const e = await call('POST', '/api/experiments', { kind: 'ai-experiment', question: 'Does it pass a keyboard run?' });
  assert.equal(e.status, 201);
  assert.equal((await call('PATCH', `/api/experiments/${e.body.slug}`, { steps_done: ['x'] })).status, 422);
  const { errors } = validate();
  assert.deepEqual(errors, [], 'the validator must accept every record the API wrote');
  assert.ok(existsSync(join(TMP, 'app', 'public', 'data', 'records.json')), 'the data is rebuilt after writes');
  assert.ok(readdirSync(join(TMP, 'records', 'reviews')).length === 1);
});

// Thumbnail Studio storage (scripts/lib/studio-api.mjs): studio/<slug>/project.json + assets/ + exports/.
const PNG_1PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
test('studio: projects save, list, take images as files, duplicate and delete', async () => {
  assert.deepEqual((await call('GET', '/api/studio')).body.projects, []);
  const p = { title: 'Grid video', brief: { title: 'CSS Grid', platforms: ['youtube-video'] }, variations: [], exports: [] };
  let r = await call('PUT', '/api/studio/grid-video', p);
  assert.equal(r.status, 200);
  assert.ok(existsSync(join(TMP, 'studio', 'grid-video', 'project.json')));
  // Image data never goes inside project.json; it is posted as an asset file.
  assert.equal((await call('PUT', '/api/studio/grid-video', { ...p, x: PNG_1PX })).status, 422);
  r = await call('POST', '/api/studio/grid-video/assets', { id: 'cover', dataUrl: PNG_1PX });
  assert.equal(r.status, 201); assert.equal(r.body.file, 'cover.png');
  r = await call('GET', '/api/studio/grid-video/assets/cover.png');
  assert.equal(r.type, 'image/png'); assert.equal(r.raw.subarray(1, 4).toString(), 'PNG');
  // Exports: the name must be safe and match the image type.
  assert.equal((await call('POST', '/api/studio/grid-video/exports', { file: '../evil.png', dataUrl: PNG_1PX })).status, 422);
  assert.equal((await call('POST', '/api/studio/grid-video/exports', { file: 'thumb.jpg', dataUrl: PNG_1PX })).status, 422);
  assert.equal((await call('POST', '/api/studio/grid-video/exports', { file: 'thumb.png', dataUrl: PNG_1PX })).status, 201);
  assert.equal((await call('POST', '/api/studio/grid-video/assets', { id: 'x', dataUrl: 'data:text/html;base64,PGI+' })).status, 422);
  // Listing, with the cover file for the library card.
  await call('PUT', '/api/studio/grid-video', { ...p, assets: { cover: { file: 'cover.png' } } });
  const list = (await call('GET', '/api/studio')).body.projects;
  assert.equal(list.length, 1); assert.equal(list[0].cover, 'cover.png'); assert.equal(list[0].exports, 0);
  // Duplicate copies images but not exports; delete removes the folder.
  r = await call('POST', '/api/studio/grid-video/duplicate', {});
  assert.equal(r.body.slug, 'grid-video-copy');
  assert.ok(existsSync(join(TMP, 'studio', 'grid-video-copy', 'assets', 'cover.png')));
  assert.ok(!existsSync(join(TMP, 'studio', 'grid-video-copy', 'exports')));
  assert.equal((await call('DELETE', '/api/studio/grid-video-copy', {})).status, 200);
  assert.ok(!existsSync(join(TMP, 'studio', 'grid-video-copy')));
  assert.equal((await call('PUT', '/api/studio/grid-video', p, { origin: 'http://evil.example' })).status, 403);
});

test('studio kits (S-2): saved as settings only, listed, deleted', async () => {
  assert.deepEqual((await call('GET', '/api/studio-kits')).body.kits, []);
  assert.equal((await call('PUT', '/api/studio-kits/css-lab', { name: 'CSS LAB look', bg: { type: 'solid', colors: ['#0A1438'] } })).status, 200);
  assert.ok(existsSync(join(TMP, 'studio', '_kits', 'css-lab.json')));
  assert.equal((await call('PUT', '/api/studio-kits/bad', { name: 'x', img: PNG_1PX })).status, 422);
  assert.equal((await call('GET', '/api/studio-kits')).body.kits[0].name, 'CSS LAB look');
  // The _kits folder is never listed as a project.
  assert.ok(!(await call('GET', '/api/studio')).body.projects.some((p) => p.slug === '_kits'));
  assert.equal((await call('DELETE', '/api/studio-kits/css-lab', {})).status, 200);
  assert.deepEqual((await call('GET', '/api/studio-kits')).body.kits, []);
});

test('export packs (S-8): files go to media/thumbnails/, and a video links only to a file there', async () => {
  const r = await call('POST', '/api/studio/grid-video/media', { file: 'public-ai-to-reality-01-hierarchy-review-youtube-video.png', dataUrl: PNG_1PX });
  assert.equal(r.status, 201);
  assert.equal(r.body.path, 'media/thumbnails/public-ai-to-reality-01-hierarchy-review-youtube-video.png');
  assert.ok(existsSync(join(TMP, 'media', 'thumbnails', 'public-ai-to-reality-01-hierarchy-review-youtube-video.png')));
  assert.equal((await call('POST', '/api/studio/grid-video/media', { file: '../x.png', dataUrl: PNG_1PX })).status, 422);
  assert.equal((await call('POST', '/api/studio/grid-video/media', { file: 'x.jpg', dataUrl: PNG_1PX })).status, 422);
  assert.equal((await call('PATCH', '/api/videos/public-ai-to-reality-01-hierarchy-review', { thumbnail: 'records/../secret.png' })).status, 422);
  const ok = await call('PATCH', '/api/videos/public-ai-to-reality-01-hierarchy-review', { thumbnail: r.body.path });
  assert.equal(ok.status, 200);
  assert.equal(fm('records/videos/public-ai-to-reality-01-hierarchy-review.md').thumbnail, r.body.path);
});

test('studio templates (P-18): layers plus one JPEG preview, never photos', async () => {
  const doc = { w: 1280, h: 720, layers: [{ id: 'a', kind: 'text', text: 'HI' }] };
  const jpg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  assert.equal((await call('PUT', '/api/studio-templates/split', { name: 'Split', doc, preview: jpg })).status, 200);
  assert.ok(existsSync(join(TMP, 'studio', '_templates', 'split.json')));
  assert.equal((await call('PUT', '/api/studio-templates/bad', { name: 'x', doc: { ...doc, bg: PNG_1PX } })).status, 422);
  assert.equal((await call('PUT', '/api/studio-templates/bad2', { name: 'x', doc, preview: PNG_1PX })).status, 422);
  assert.equal((await call('GET', '/api/studio-templates')).body.templates[0].name, 'Split');
  assert.ok(!(await call('GET', '/api/studio')).body.projects.some((p) => p.slug === '_templates'));
  assert.equal((await call('DELETE', '/api/studio-templates/split', {})).status, 200);
});

test('progress: work sessions (P-01) are checked, and saving without them keeps them', async () => {
  const s = { id: 'sabc1', tick: 'c1-w1-Mon', block: 'study', start: '2026-12-14T09:00:00.000Z', end: '2026-12-14T09:45:00.000Z' };
  assert.equal((await call('PUT', '/api/progress', { start_date: '2026-12-14', ticks: {}, sessions: [s, { ...s, id: 'sabc2', end: null }] })).status, 200);
  assert.equal((await call('PUT', '/api/progress', { start_date: '2026-12-14', ticks: {}, sessions: [{ ...s, block: 'nap' }] })).status, 422);
  assert.equal((await call('PUT', '/api/progress', { start_date: '2026-12-14', ticks: {}, sessions: [{ ...s, end: '2026-12-14T08:00:00.000Z' }] })).status, 422);
  assert.equal((await call('PUT', '/api/progress', { start_date: '2026-12-14', ticks: { 'c1-w1-Mon': { study: true } } })).status, 200);
  const kept = (await call('GET', '/api/progress')).body.progress.sessions;
  assert.equal(kept.length, 2); assert.equal(kept[1].end, null);
});

test('experiments: step times (P-02), outcome and failure types (P-04), tags (P-03); gaps cite a question', async () => {
  const r = await call('POST', '/api/experiments', { question: 'Does the AI invent CSS properties?', kind: 'ai-experiment', steps_done: [1] });
  assert.equal(r.status, 201);
  const slug = r.body.slug; const file = `records/experiments/${slug}.md`;
  assert.match(fm(file).steps_log['1'], /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  await call('PATCH', `/api/experiments/${slug}`, { steps_done: [1, 2] });
  const first = fm(file).steps_log;
  assert.ok(first['1'] && first['2']);
  await call('PATCH', `/api/experiments/${slug}`, { steps_done: [2] });
  assert.deepEqual(Object.keys(fm(file).steps_log), ['2']);
  assert.equal((await call('PATCH', `/api/experiments/${slug}`, { outcome: 'refuted', failure_types: ['invented-api', 'outdated-syntax'], tags: ['CSS', 'grid'] })).status, 200);
  const d = fm(file);
  assert.equal(d.outcome, 'refuted'); assert.deepEqual(d.failure_types, ['invented-api', 'outdated-syntax']); assert.deepEqual(d.tags, ['css', 'grid']);
  assert.equal((await call('PATCH', `/api/experiments/${slug}`, { outcome: 'maybe' })).status, 422);
  assert.equal((await call('PATCH', `/api/experiments/${slug}`, { failure_types: ['nonsense'] })).status, 422);
  assert.equal((await call('PATCH', `/api/experiments/${slug}`, { tags: ['<script>'] })).status, 422);
  const g = await call('POST', '/api/gaps', { gap_type: 'conceptual', severity: 'improvement', source: 'css-grid', missing: 'Which properties exist', question: slug });
  assert.equal(g.status, 201);
  assert.equal(fm(`records/gaps/${g.body.slug}.md`).question, slug);
});

test('videos: a new idea of your own (P-05) is created with origin custom; title, series, format and topic are required', async () => {
  assert.equal((await call('POST', '/api/videos', { title: 'x', series: 'CSS LAB', format: 'long-form' })).status, 422);
  assert.equal((await call('POST', '/api/videos', { title: 'x', series: 'NOPE', format: 'long-form', topic: 'css-grid' })).status, 422);
  assert.equal((await call('POST', '/api/videos', { title: 'x', series: 'CSS LAB', format: 'long-form', topic: 'no-such-topic' })).status, 422);
  const r = await call('POST', '/api/videos', { title: 'Why your grid overflows on phones', series: 'CSS LAB', format: 'short', topic: 'css-grid', level_required: 2, hook: 'One line fixes it.', thumbnail_text: 'grid overflow' });
  assert.equal(r.status, 201); assert.equal(r.body.slug, 'short-why-your-grid-overflows-on-phones');
  const d = fm(`records/videos/${r.body.slug}.md`);
  assert.equal(d.origin, 'custom'); assert.equal(d.status, 'idea'); assert.equal(d.thumbnail_idea.text, 'GRID OVERFLOW'); assert.equal(d.readiness_checks.verified, false);
});

test('saving keeps the record as written (P-08): only the changed line moves, comments and layout stay', async () => {
  const dir = join(TMP, 'records', 'topics');
  const file = readdirSync(dir, { recursive: true }).map(String).find((f) => f.endsWith('css-grid.md'));
  const path = join(dir, file);
  const before = readFileSync(path, 'utf8')
    .replace(/^status: .*$/m, 'status: not-started   # not-started | studying | practising')
    .replace(/^---\r?\n/, '---\n# A comment the owner wrote at the top\n');
  writeFileSync(path, before);
  assert.equal((await call('PATCH', '/api/topics/css-grid', { status: 'studying', next_action: 'Read the spec on grid areas' })).status, 200);
  const after = readFileSync(path, 'utf8');
  assert.match(after, /# A comment the owner wrote at the top/);
  assert.match(after, /^status: studying   # not-started \| studying \| practising$/m);
  assert.match(after, /^next_action: Read the spec on grid areas$/m);
  const changed = before.split('\n').filter((l, i) => l !== after.split('\n')[i]);
  assert.ok(changed.length <= 2, `only the changed lines differ (${changed.length})`);
  assert.equal(fm(join('records', 'topics', file)).status, 'studying');
});

test('backup and restore (P-09): only your data folders, a dry run first, then the write', async () => {
  const b = await call('GET', '/api/backup');
  assert.equal(b.status, 200);
  const paths = b.body.files.map((f) => f.path);
  assert.ok(paths.some((p) => p.startsWith('records/')) && paths.includes('radar/inbox.json'));
  assert.ok(paths.every((p) => /^(records\/|progress\/|radar\/|studio\/)/.test(p)));
  const topic = b.body.files.find((f) => f.path.endsWith('/css-grid.md'));
  const edited = { ...topic, data: topic.data.replace(/^next_action: .*$/m, 'next_action: Restored from a backup') };
  const evil = [{ path: '../package.json', encoding: 'utf8', data: '{}' }, { path: 'app/src/main.jsx', encoding: 'utf8', data: 'x' }, { path: 'studio/p/exports/a.png', encoding: 'base64', data: '' }];
  const dry = await call('POST', '/api/restore', { files: [...b.body.files.filter((f) => f !== topic), edited, ...evil], dryRun: true });
  assert.equal(dry.body.summary.changed, 1); assert.equal(dry.body.summary.refused.length, 3); assert.ok(dry.body.summary.same > 10);
  assert.notEqual(fm(topic.path).next_action, 'Restored from a backup');
  const real = await call('POST', '/api/restore', { files: [edited], dryRun: false });
  assert.equal(real.body.summary.changed, 1);
  assert.equal(fm(topic.path).next_action, 'Restored from a backup');
  assert.ok(!existsSync(join(TMP, '..', 'package.json')) || readFileSync(join(TMP, '..', 'package.json'), 'utf8') !== '{}');
});
