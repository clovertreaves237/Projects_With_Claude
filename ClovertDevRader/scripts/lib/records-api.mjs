// Write access to records/ from the dashboard, for `npm run dev` only (a Vite dev-server plugin).
// The static build has no server: there the app keeps progress in the browser and offers other changes
// as Markdown/YAML to copy or download.
//
//   GET   /api/health                 → { ok: true }
//   GET   /api/progress               → planner start date and ticked blocks (progress/plan.json)
//   PUT   /api/progress               → save them
//   POST  /api/gaps · PATCH /api/gaps/<slug>               gap register (KG-05)
//   PATCH /api/videos/<slug>                                publish / schedule (BR-03, BR-04)
//   POST  /api/experiments · PATCH /api/experiments/<slug>  projects and AI experiments
//   POST  /api/assessments                                  log an assessment; optionally raise the topic level (BR-02)
//   PATCH /api/topics/<slug>                                status and next action (levels only via assessments)
//   POST  /api/triage                                       keep (with one maturity label) or dismiss a feed item (IR-04, BR-05)
//   POST  /api/reviews                                      weekly / monthly / quarterly review
//   /api/studio/...                                         Thumbnail Studio projects (see studio-api.mjs)
//   GET /api/backup · POST /api/restore                     backup and restore of your data (see backup-api.mjs)
//
// Safety: JSON only (a cross-site form cannot send it without a CORS preflight, which this never answers),
// same-origin check, slugs restricted to [a-z0-9-], a fixed list of writable fields per record type, enums
// checked against schema/values.yaml. After every record write the data is rebuilt so the app can reload it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { ROOT, RECORDS_DIR, INBOX_PATH, loadValues, loadRecords, loadInbox, slugify } from './records.mjs';
import { buildData } from '../build-data.mjs';
import { handleStudio } from './studio-api.mjs';
import { patchFrontmatter } from './frontmatter.mjs';
import { handleBackup } from './backup-api.mjs';

// P-08: write a changed record by patching only the changed keys (keeps formatting and comments); full rewrite as fallback.
function writeRecord(file, raw, doc, data) {
  const patched = patchFrontmatter(raw, doc.data, data);
  writeFileSync(file, patched ?? matter.stringify(doc.content || '\n', data));
}

const today = () => new Date().toISOString().slice(0, 10);
const READINESS = ['problem', 'concepts', 'demo', 'verified', 'limits'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

const text = (v, max = 2000) => String(v ?? '').trim().slice(0, max);
const slugOk = (s) => /^[a-z0-9-]+$/.test(s);
const dateOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const enumOf = (name, list, v) => { if (!list.includes(v)) throw new HttpError(422, `${name} must be one of ${list.join(', ')}`); return v; };
const list = (v, max = 30) => (Array.isArray(v) ? v : []).map((x) => text(x, 500)).filter(Boolean).slice(0, max);
const httpsOrEmpty = (s, name) => { if (s && !/^https:\/\/\S+$/.test(s)) throw new HttpError(422, `${name} must start with https://`); return s; };

// ---- Record types with create (POST) and/or update (PATCH) ----
export const RESOURCES = {
  // Radar updates (records/radar/): created by triage (Keep). Here only their evaluation can change, e.g.
  // moving up the maturity ladder when a feature ships (one label at a time, IR-04).
  updates: {
    dir: 'radar', type: 'update', create: false, update: true,
    clean(input, V) {
      const out = {};
      if ('maturity' in input) out.maturity = enumOf('maturity (exactly one label, IR-04)', V.maturity, input.maturity);
      if ('relevance' in input) out.relevance = Number(enumOf('relevance', V.relevance.map(String), String(input.relevance)));
      if ('content_opportunity' in input) out.content_opportunity = text(input.content_opportunity, 500) || null;
      if ('experiment' in input) out.experiment = text(input.experiment, 500) || null;
      return out;
    },
    check() {},
  },
  gaps: {
    dir: 'gaps', type: 'gap', create: true, update: true,
    order: ['gap_type', 'severity', 'source', 'question', 'missing', 'why_it_matters', 'resource', 'corrective_exercise', 'closing_evidence', 'blocks_publishing', 'next_level', 'status', 'date_opened'],
    clean(input, V) {
      const out = {};
      for (const k of ['source', 'missing', 'why_it_matters', 'resource', 'corrective_exercise', 'closing_evidence', 'next_level']) if (k in input) out[k] = text(input[k]);
      // P-03: the experiment whose question exposed this gap (optional).
      if ('question' in input) { out.question = text(input.question, 120) || null; if (out.question && !slugOk(out.question)) throw new HttpError(422, 'question must be an experiment slug'); }
      if ('gap_type' in input) out.gap_type = enumOf('gap_type', V.gap_type, input.gap_type);
      if ('severity' in input) out.severity = enumOf('severity', V.gap_severity, input.severity);
      if ('status' in input) out.status = enumOf('status', V.gap_status, input.status);
      if (out.source && !slugOk(out.source)) throw new HttpError(422, 'source must be a topic or video slug');
      return out;
    },
    defaults: () => ({ severity: 'improvement', status: 'open', date_opened: today() }),
    slug: (d) => `${d.source}-${d.missing}`,
    check(data, { creating }) {
      if (creating && !data.gap_type) throw new HttpError(422, 'Pick a gap type');
      if (!data.missing) throw new HttpError(422, 'Say what is missing');
      if (!data.source) throw new HttpError(422, 'Pick the topic or video that exposed the gap');
      if (data.status === 'closed' && !data.closing_evidence) throw new HttpError(422, 'A gap closes only with closing evidence (KG-05)');
      data.blocks_publishing = data.severity === 'critical' && data.status !== 'closed';
      if (data.status === 'closed') data.date_closed ??= today(); else delete data.date_closed;
    },
  },

  videos: {
    // P-05: ideas can be created from the Idea bank (origin: custom); built-in ideas have no origin field.
    dir: 'videos', type: 'video', create: true, update: true,
    order: ['title', 'series', 'format', 'visibility', 'topic', 'level_required', 'framing', 'hook', 'origin', 'thumbnail_idea', 'readiness_checks', 'status'],
    defaults: () => ({ type: 'video', visibility: 'public', status: 'idea', origin: 'custom', readiness_checks: { problem: false, concepts: false, demo: false, verified: false, limits: false } }),
    slug: (d) => `${d.format === 'short' ? 'short-' : ''}${d.title}`,
    clean(input, V) {
      const out = {};
      if ('title' in input) out.title = text(input.title, 140);
      if ('series' in input) out.series = enumOf('series', V.series, input.series);
      if ('format' in input) out.format = enumOf('format', V.video_format, input.format);
      if ('topic' in input) { out.topic = text(input.topic, 120); if (out.topic && !slugOk(out.topic)) throw new HttpError(422, 'topic must be a topic slug'); }
      if ('level_required' in input) { out.level_required = Number(input.level_required); if (!V.level.map(Number).includes(out.level_required)) throw new HttpError(422, `level_required must be one of ${V.level.join(', ')}`); }
      if ('framing' in input) out.framing = text(input.framing, 60) || null;
      if ('hook' in input) out.hook = text(input.hook, 400);
      if ('thumbnail_text' in input) out.thumbnail_idea = { layout: 'big-text', text: text(input.thumbnail_text, 40).toUpperCase() };
      if ('status' in input) out.status = enumOf('status', V.video_status, input.status);
      if ('visibility' in input) out.visibility = enumOf('visibility', V.visibility, input.visibility);
      if ('link' in input) out.link = httpsOrEmpty(text(input.link, 500), 'The link');
      if ('publish_date' in input) { out.publish_date = text(input.publish_date, 10); if (out.publish_date && !dateOk(out.publish_date)) throw new HttpError(422, 'publish_date must be YYYY-MM-DD'); }
      if ('scheduled_for' in input) {
        out.scheduled_for = text(input.scheduled_for, 16);
        if (out.scheduled_for && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(out.scheduled_for)) throw new HttpError(422, 'scheduled_for must be YYYY-MM-DDTHH:mm');
      }
      if ('readiness_checks' in input) out.readiness_checks = Object.fromEntries(READINESS.map((k) => [k, input.readiness_checks?.[k] === true]));
      // The thumbnail file the Thumbnail Studio exported for this video (S-8): a path inside media/thumbnails/.
      if ('thumbnail' in input) { out.thumbnail = text(input.thumbnail, 200) || null; if (out.thumbnail && !/^media\/thumbnails\/[a-z0-9][a-z0-9._-]*\.(png|jpg|jpeg|webp)$/i.test(out.thumbnail)) throw new HttpError(422, 'thumbnail must be a file in media/thumbnails/'); }
      return out;
    },
    check(data, { slug, before, records, now = new Date(), creating }) {
      if (creating) {
        if (!data.title) throw new HttpError(422, 'Give the idea a title');
        if (!data.series || !data.format || !data.topic) throw new HttpError(422, 'Choose a series, a format and a topic');
        if (!records().some((r) => r.type === 'topic' && r.slug === data.topic)) throw new HttpError(422, `No topic called ${data.topic}`);
      }
      if (data.scheduled_for && data.scheduled_for !== before.scheduled_for && new Date(data.scheduled_for) <= now) throw new HttpError(422, 'Pick a date and time in the future');
      // The Ready rule (app/src/lib/ready.js): a public video becomes Ready, or is published, only when its topic
      // has reached level_required and all five checks pass; investigation framing waives the level and "verified".
      const entering = data.status === 'published' || (data.status === 'ready' && before.status !== 'ready');
      if (entering) {
        const blocking = records().filter((r) => r.type === 'gap' && r.data.status === 'open' && r.data.severity === 'critical' && [data.topic, slug].includes(r.data.source));
        if (blocking.length) throw new HttpError(422, `Open critical gap(s) block this video: ${blocking.map((g) => g.data.missing).join('; ')} (BR-04)`);
      }
      if (entering && data.visibility === 'public') {
        const inv = /investigation/i.test(data.framing ?? '');
        const topic = records().find((r) => r.type === 'topic' && r.slug === data.topic);
        const level = Number(topic?.data.level_current ?? 0);
        const missing = READINESS.filter((k) => data.readiness_checks?.[k] !== true && !(inv && k === 'verified'));
        const problems = [
          ...(!inv && level < Number(data.level_required ?? 0) ? [`the topic is at ${level ? `L${level}` : 'no level'}, the video needs L${data.level_required}`] : []),
          ...(missing.length ? [`readiness checks not passed: ${missing.join(', ')}`] : []),
        ];
        if (problems.length) throw new HttpError(422, `Not ready (BR-03): ${problems.join('; ')}`);
      }
      if (data.status === 'published') {
        data.publish_date ||= today();
        data.scheduled_for = null;
      }
    },
  },

  experiments: {
    dir: 'experiments', type: 'experiment', create: true, update: true,
    order: ['kind', 'question', 'method', 'result', 'evidence', 'limitation', 'video_idea', 'topic', 'update', 'status', 'outcome', 'failure_types', 'tags', 'steps_done', 'steps_log'],
    clean(input, V) {
      const out = {};
      for (const k of ['question', 'method', 'result', 'evidence', 'limitation']) if (k in input) out[k] = text(input[k], 4000);
      if ('kind' in input) out.kind = enumOf('kind', V.experiment_kind, input.kind);
      if ('status' in input) out.status = enumOf('status', V.experiment_status, input.status);
      if ('video_idea' in input) { out.video_idea = text(input.video_idea, 120); if (out.video_idea && !slugOk(out.video_idea)) throw new HttpError(422, 'video_idea must be a video slug'); }
      if ('topic' in input) {
        out.topic = (Array.isArray(input.topic) ? input.topic : [input.topic]).map((s) => text(s, 120)).filter(Boolean);
        if (!out.topic.every(slugOk)) throw new HttpError(422, 'topic must be topic slugs');
      }
      if ('steps_done' in input) {
        if (!Array.isArray(input.steps_done) || !input.steps_done.every((n) => Number.isInteger(n) && n > 0 && n < 100)) throw new HttpError(422, 'steps_done must be step numbers');
        out.steps_done = [...new Set(input.steps_done)].sort((a, b) => a - b);
      }
      // P-04: how it ended and the kinds of failure seen.
      if ('outcome' in input) out.outcome = input.outcome ? enumOf('outcome', V.experiment_outcome, input.outcome) : null;
      if ('failure_types' in input) { out.failure_types = [...new Set(list(input.failure_types, 10))]; for (const f of out.failure_types) enumOf('failure_types', V.failure_type, f); }
      // P-03: tags for finding questions again (lower case words, at most 10).
      if ('tags' in input) {
        out.tags = [...new Set(list(input.tags, 10).map((t) => t.toLowerCase().trim()))];
        if (!out.tags.every((t) => /^[a-z0-9][a-z0-9 -]{0,29}$/.test(t))) throw new HttpError(422, 'Tags are short words: letters, numbers, spaces or hyphens (30 characters at most)');
      }
      return out;
    },
    defaults: () => ({ kind: 'ai-experiment', status: 'planned', steps_done: [], topic: [] }),
    slug: (d) => d.question,
    check(data, { before = {} } = {}) {
      if (!data.question) throw new HttpError(422, 'Write the question the experiment answers');
      // P-02: when each step was marked done (local time, to the minute); unmarking a step removes its time.
      const was = new Set((before.steps_done ?? []).map(Number));
      const log = { ...(before.steps_log ?? {}) };
      const d = new Date(); const stamp = `${today()}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      for (const n of data.steps_done ?? []) if (!was.has(Number(n))) log[n] = stamp; // steps done before P-02 keep no time (unknown)
      for (const k of Object.keys(log)) if (!(data.steps_done ?? []).map(Number).includes(Number(k))) delete log[k];
      if (Object.keys(log).length || before.steps_log) data.steps_log = log;
    },
  },

  // Topics: only status and next action are writable here. A level changes only through an assessment (BR-02).
  topics: {
    dir: 'topics', type: 'topic', create: false, update: true, nested: true,
    clean(input, V) {
      const out = {};
      if ('status' in input) out.status = enumOf('status', V.status, input.status);
      if ('next_action' in input) out.next_action = text(input.next_action, 500);
      if ('level_current' in input || 'evidence' in input) throw new HttpError(422, 'Levels change only by logging an assessment (BR-02)');
      return out;
    },
    check() {},
  },

  assessments: {
    dir: 'assessments', type: 'assessment', create: true, update: false,
    order: ['topic', 'level_claimed', 'date', 'evidence', 'assessor_note'],
    clean(input, V) {
      const out = {};
      out.topic = text(input.topic, 120);
      if (!slugOk(out.topic)) throw new HttpError(422, 'Pick a topic');
      out.level_claimed = Number(input.level_claimed);
      enumOf('level_claimed', V.level, out.level_claimed);
      out.date = text(input.date, 10) || today();
      if (!dateOk(out.date)) throw new HttpError(422, 'date must be YYYY-MM-DD');
      out.evidence = (Array.isArray(input.evidence) ? input.evidence : []).slice(0, 12).map((e) => ({
        rubric_item: enumOf('rubric_item', V.rubric_item, e?.rubric_item),
        proof_link: httpsOrEmpty(text(e?.proof_link, 500), 'A proof link') || null,
        note: text(e?.note, 1000) || null,
      }));
      out.assessor_note = text(input.assessor_note, 2000);
      out.set_level = input.set_level === true;
      return out;
    },
    defaults: () => ({}),
    slug: (d) => `${d.topic}-l${d.level_claimed}-${d.date}`,
    check(data, { records }) {
      if (!records().some((r) => r.type === 'topic' && r.slug === data.topic)) throw new HttpError(422, `No topic called ${data.topic}`);
      if (!data.evidence.length) throw new HttpError(422, 'Add at least one evidence item: confidence alone is not evidence (KA-08)');
      const bare = data.evidence.find((e) => !e.proof_link && !e.note);
      if (bare) throw new HttpError(422, `Give a proof link or a note for "${bare.rubric_item}"`);
    },
    // After the file is written: point the topic at it, and raise its level if asked (never lower it).
    after(slug, data) {
      const file = topicFile(data.topic);
      const raw = readFileSync(file, 'utf8'); const doc = matter(raw);
      const t = { ...doc.data };
      t.evidence = [...new Set([...(Array.isArray(t.evidence) ? t.evidence : t.evidence ? [t.evidence] : []), slug])];
      if (data.set_level && (!t.level_current || data.level_claimed > t.level_current)) t.level_current = data.level_claimed;
      writeRecord(file, raw, doc, t);
    },
  },

  reviews: {
    dir: 'reviews', type: 'review', create: true, update: false,
    order: ['period', 'date', 'wins', 'gaps_found', 'level_changes', 'metrics', 'next_actions'],
    clean(input, V) {
      const out = { period: enumOf('period', V.review_period, input.period), date: text(input.date, 10) || today() };
      if (!dateOk(out.date)) throw new HttpError(422, 'date must be YYYY-MM-DD');
      for (const k of ['wins', 'gaps_found', 'level_changes', 'next_actions']) out[k] = list(input[k]);
      out.metrics = Object.fromEntries(Object.entries(input.metrics && typeof input.metrics === 'object' ? input.metrics : {}).slice(0, 20)
        .map(([k, v]) => [slugify(k).replace(/-/g, '_'), typeof v === 'number' ? v : text(v, 200)]));
      out.body = text(input.body, 8000);
      return out;
    },
    defaults: () => ({}),
    slug: (d) => `${d.date}-${d.period}`,
    check(data) { if (!data.wins.length && !data.next_actions.length && !data.body) throw new HttpError(422, 'Write at least one win or one next action'); },
  },
};

// Topics live in subfolders (records/topics/<domain>/...): find the file by slug.
function topicFile(slug) {
  const rec = loadRecords().find((r) => r.type === 'topic' && r.slug === slug);
  if (!rec) throw new HttpError(404, `No topic called ${slug}`);
  return join(ROOT, rec.file);
}

// New records follow the template order (empty fields as null: the validator expects every field).
// Existing records keep their own order; new keys go at the end.
function serialise(res, data, existing) {
  const out = { type: res.type };
  const keys = existing ? Object.keys(existing).filter((k) => k !== 'type') : res.order;
  for (const k of keys) out[k] = data[k] === '' || data[k] === undefined ? null : data[k];
  for (const [k, v] of Object.entries(data)) if (!(k in out) && v !== undefined) out[k] = v === '' ? null : v;
  return out;
}

// Rebuild in-process: a dev server detached from its console on Windows may be unable to start a child process.
function rebuild() {
  try { buildData({ warnOnly: true, quiet: true }); }
  catch (e) { throw new HttpError(500, `Saved, but the data rebuild failed: ${e.message}`); }
}

// ---- Planner progress: progress/plan.json (start date + ticked blocks), outside records/ ----
export const PROGRESS_PATH = () => join(ROOT, 'progress', 'plan.json');
export function readProgress() {
  try { return JSON.parse(readFileSync(PROGRESS_PATH(), 'utf8')); } catch { return { start_date: null, ticks: {} }; }
}
export function cleanProgress(input) {
  const start = input?.start_date ?? null;
  if (start !== null && !dateOk(String(start))) throw new HttpError(422, 'start_date must be YYYY-MM-DD or null');
  const ticks = {};
  for (const [id, t] of Object.entries(input?.ticks ?? {})) {
    if (!/^c\d{1,2}-w\d{1,2}-(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/.test(id) || !DAYS.includes(id.slice(-3))) throw new HttpError(422, `Bad tick id ${id}`);
    const v = Object.fromEntries(['study', 'produce', 'records'].filter((k) => t?.[k] === true).map((k) => [k, true]));
    if (Object.keys(v).length) ticks[id] = v;
  }
  const out = { start_date: start, ticks };
  // Minutes spent on the Radar feed, per day (logged on the Intelligence feed page): { 'YYYY-MM-DD': minutes }.
  // Optional, so an older client that only sends ticks never wipes it (the PUT handler keeps the stored value).
  if (input && 'feed_minutes' in input) {
    out.feed_minutes = {};
    for (const [day, m] of Object.entries(input.feed_minutes ?? {})) {
      if (!dateOk(day)) throw new HttpError(422, `Bad feed day ${day}`);
      const n = Math.round(Number(m));
      if (!Number.isFinite(n) || n < 0 || n > 600) throw new HttpError(422, `Feed minutes for ${day} must be 0–600`);
      if (n > 0) out.feed_minutes[day] = n;
    }
  }
  // P-01 work sessions on planner blocks: [{ id, tick, block, start, end }] (end null while running).
  if (input && 'sessions' in input) {
    if (!Array.isArray(input.sessions) || input.sessions.length > 2000) throw new HttpError(422, 'sessions must be a list of at most 2000');
    out.sessions = input.sessions.map((x) => {
      const okTime = (t) => typeof t === 'string' && !Number.isNaN(Date.parse(t));
      if (!/^s[a-z0-9]{1,20}$/.test(String(x?.id)) || !/^c\d{1,2}-w\d{1,2}-(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/.test(String(x?.tick)) || !['study', 'produce', 'records'].includes(x?.block) || !okTime(x?.start) || (x.end !== null && !okTime(x.end)))
        throw new HttpError(422, 'Bad session');
      if (x.end && Date.parse(x.end) < Date.parse(x.start)) throw new HttpError(422, 'A session cannot end before it starts');
      return { id: x.id, tick: x.tick, block: x.block, start: x.start, end: x.end ?? null };
    });
  }
  out.updated = new Date().toISOString();
  return out;
}

// ---- Radar triage (mirrors scripts/triage.mjs) ----
function triage(input, V) {
  const inbox = loadInbox();
  const item = inbox.items.find((i) => i.id === input?.id);
  if (!item) throw new HttpError(404, 'That feed item is no longer in the inbox');
  if (input.action === 'dismiss') { item.state = 'dismissed'; writeFileSync(INBOX_PATH, JSON.stringify(inbox, null, 2)); return { state: 'dismissed' }; }
  if (input.action !== 'keep') throw new HttpError(422, 'action must be keep or dismiss');
  const category = enumOf('category', V.category, input.category);
  const maturity = enumOf('maturity (exactly one label, IR-04)', V.maturity, input.maturity);
  const relevance = Number(enumOf('relevance', V.relevance.map(String), String(input.relevance)));
  const topics = list(input.topics, 10);
  if (!topics.every(slugOk)) throw new HttpError(422, 'topics must be topic slugs');
  const date = item.date ?? today();
  const dir = join(RECORDS_DIR, 'radar');
  mkdirSync(dir, { recursive: true });
  let slug = `${date}-${slugify(item.title)}`;
  for (let i = 2; existsSync(join(dir, `${slug}.md`)); i++) slug = `${date}-${slugify(item.title)}-${i}`;
  const fm = { type: 'update', title: item.title, source_url: item.link, source: item.sourceName, category, date, maturity, relevance,
    experiment: text(input.experiment, 500) || null, content_opportunity: text(input.content_opportunity, 500) || null, topics };
  const why = text(input.why, 2000);
  writeFileSync(join(dir, `${slug}.md`), matter.stringify(`# ${item.title}\n\n${item.summary ?? ''}\n\n## Why it matters\n\n${why}\n\n## Verification notes\n`, fm));
  item.state = 'triaged';
  item.record = slug;
  writeFileSync(INBOX_PATH, JSON.stringify(inbox, null, 2));
  return { state: 'triaged', slug };
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 256_000) { reject(new HttpError(413, 'Body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new HttpError(400, 'Body is not valid JSON')); } });
    req.on('error', reject);
  });
}

// One request → { status, body }. Exported for the automated tests.
export async function handleRequest(req) {
  const url = new URL(req.url, 'http://local');
  if (url.pathname === '/api/health' && req.method === 'GET') return { status: 200, body: { ok: true } };
  if (url.pathname === '/api/progress' && req.method === 'GET') return { status: 200, body: { ok: true, progress: readProgress() } };
  if (url.pathname.startsWith('/api/studio') && req.method === 'GET') return handleStudio(req, url);
  if (url.pathname === '/api/backup' && req.method === 'GET') return handleBackup(req, url);

  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host) throw new HttpError(403, 'Cross-origin writes are not allowed');
  if (!/^application\/json/.test(req.headers['content-type'] ?? '')) throw new HttpError(415, 'Send JSON');
  if (url.pathname.startsWith('/api/studio')) { const r = await handleStudio(req, url); if (r) return r; }
  if (url.pathname === '/api/restore') { const r = await handleBackup(req, url); if (r) { if (!r.body.dryRun) rebuild(); return r; } }
  const V = loadValues();

  if (url.pathname === '/api/progress' && req.method === 'PUT') {
    const p = cleanProgress(await readJson(req));
    if (!('feed_minutes' in p)) { const kept = readProgress().feed_minutes; if (kept) p.feed_minutes = kept; }
    if (!('sessions' in p)) { const kept = readProgress().sessions; if (kept) p.sessions = kept; }
    mkdirSync(join(ROOT, 'progress'), { recursive: true });
    writeFileSync(PROGRESS_PATH(), `${JSON.stringify(p, null, 2)}\n`);
    return { status: 200, body: { ok: true, progress: p } };
  }
  if (url.pathname === '/api/triage' && req.method === 'POST') {
    const r = triage(await readJson(req), V);
    rebuild();
    return { status: 200, body: { ok: true, ...r } };
  }

  const m = url.pathname.match(/^\/api\/(gaps|videos|experiments|topics|assessments|reviews|updates)(?:\/([a-z0-9-]+))?$/);
  if (!m) throw new HttpError(404, 'Unknown endpoint');
  const R = RESOURCES[m[1]];
  const body = R.clean(await readJson(req), V);
  const ctx = { records: () => loadRecords() };

  if (req.method === 'POST' && !m[2] && R.create) {
    const dir = join(RECORDS_DIR, R.dir);
    mkdirSync(dir, { recursive: true });
    const data = { ...R.defaults(), ...body };
    R.check(data, { ...ctx, creating: true, before: {} });
    const { set_level, body: content, ...fields } = data;
    const base = slugify(R.slug(data)).replace(/-+$/, '') || `${R.type}-${Date.now()}`;
    let slug = base;
    for (let i = 2; existsSync(join(dir, `${slug}.md`)); i++) slug = `${base}-${i}`;
    writeFileSync(join(dir, `${slug}.md`), matter.stringify(content ? `\n${content}\n` : '\n', serialise(R, fields)));
    R.after?.(slug, data);
    rebuild();
    return { status: 201, body: { ok: true, slug } };
  }

  if (req.method === 'PATCH' && m[2] && R.update) {
    const file = R.nested ? topicFile(m[2]) : join(RECORDS_DIR, R.dir, `${m[2]}.md`);
    if (!existsSync(file)) throw new HttpError(404, `No ${R.type} called ${m[2]}`);
    const raw = readFileSync(file, 'utf8'); const doc = matter(raw);
    if (doc.data.type !== R.type) throw new HttpError(409, `That record is not a ${R.type}`);
    const data = { ...doc.data, ...body };
    R.check(data, { ...ctx, creating: false, slug: m[2], before: doc.data });
    writeRecord(file, raw, doc, serialise(R, data, doc.data));
    rebuild();
    return { status: 200, body: { ok: true, slug: m[2] } };
  }
  throw new HttpError(405, 'Method not allowed');
}

export default function recordsApi() {
  return {
    name: 'clovert-records-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api', (req, res) => {
        req.url = `/api${req.url}`;
        const send = (status, body) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(body)); };
        handleRequest(req).then((r) => {
          if (!r) return send(404, { ok: false, error: 'Unknown endpoint' });
          if (r.raw) { res.statusCode = r.status; res.setHeader('content-type', r.type); res.setHeader('cache-control', 'no-store'); return res.end(r.raw); }
          return send(r.status, r.body);
        }).catch((e) => send(e.status ?? 500, { ok: false, error: e.message }));
      });
    },
  };
}
