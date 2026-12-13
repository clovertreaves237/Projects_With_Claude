// The rules the app enforces when it writes records (scripts/lib/records-api.mjs), run against a temporary
// copy of the project, so the owner's files are never touched. Run: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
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

test('videos: a public video needs the readiness gate or investigation framing (BR-03)', async () => {
  const r = await call('PATCH', '/api/videos/developer-insights-baseline', { status: 'published', visibility: 'public' });
  assert.equal(r.status, 422);
  assert.match(r.body.error, /BR-03/);
  const ok = await call('PATCH', '/api/videos/developer-insights-baseline', { status: 'published', visibility: 'public', link: 'https://youtu.be/x',
    readiness_checks: { problem: true, concepts: true, demo: true, verified: true, limits: true } });
  assert.equal(ok.status, 200);
  const v = fm('records/videos/developer-insights-baseline.md');
  assert.equal(v.status, 'published');
  assert.match(String(v.publish_date), /^\d{4}-\d{2}-\d{2}$/);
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
});

test('progress: tick ids are checked; the file round-trips', async () => {
  assert.equal((await call('PUT', '/api/progress', { ticks: { '../x': { study: true } } })).status, 422);
  assert.equal((await call('PUT', '/api/progress', { start_date: '14/12/2026' })).status, 422);
  const ok = await call('PUT', '/api/progress', { start_date: '2026-12-14', ticks: { 'c1-w1-Mon': { study: true, produce: false } } });
  assert.equal(ok.status, 200);
  const got = await call('GET', '/api/progress');
  assert.deepEqual(got.body.progress.ticks, { 'c1-w1-Mon': { study: true } });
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
