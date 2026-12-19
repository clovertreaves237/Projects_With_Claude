// Validates every record in records/ against schema/values.yaml and the
// business rules in docs/ARCHITECTURE.md §4.4.
//   npm run validate        → exits 1 on any error (used by build)
//   npm run validate:warn   → reports only, always exits 0 (use while editing)
import { pathToFileURL } from 'node:url';
import { loadRecords, loadValues } from './lib/records.mjs';

const REQUIRED = {
  topic: ['name', 'domain', 'prerequisites', 'level_current', 'level_target', 'resources', 'concepts', 'exercise', 'experiment', 'evidence', 'video_ideas', 'readiness', 'gaps', 'next_action', 'status'],
  assessment: ['topic', 'level_claimed', 'date', 'evidence', 'assessor_note'],
  resource: ['name', 'url', 'subject', 'level', 'cost', 'why', 'official', 'study_what', 'has_exercises', 'verified', 'role', 'topics'],
  creator: ['name', 'expertise', 'learn_what', 'best_material', 'link', 'level', 'follow_frequency', 'role'],
  update: ['title', 'source_url', 'category', 'date', 'maturity', 'relevance', 'experiment', 'content_opportunity'],
  experiment: ['kind', 'question', 'method', 'result', 'evidence', 'limitation', 'video_idea', 'status'],
  gap: ['gap_type', 'severity', 'source', 'missing', 'why_it_matters', 'resource', 'corrective_exercise', 'closing_evidence', 'blocks_publishing', 'next_level', 'status'],
  video: ['title', 'series', 'format', 'visibility', 'topic', 'level_required', 'framing', 'readiness_checks', 'status'],
  review: ['period', 'date', 'wins', 'gaps_found', 'level_changes', 'metrics', 'next_actions'],
  domain: ['code', 'name', 'subdomains', 'publish_qualification'],
};
const READINESS = ['problem', 'concepts', 'demo', 'verified', 'limits'];
const blank = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
const arr = (v) => (Array.isArray(v) ? v : blank(v) ? [] : [v]);

export function validate(records = loadRecords(), V = loadValues()) {
  const errors = [];
  const warnings = [];
  const err = (r, msg) => errors.push(`${r.file}: ${msg}`);
  const warn = (r, msg) => warnings.push(`${r.file}: ${msg}`);
  const bySlug = new Map(records.map((r) => [r.slug, r]));
  const ofType = (t) => records.filter((r) => r.type === t);
  const exists = (slug, ...types) => bySlug.has(slug) && (!types.length || types.includes(bySlug.get(slug).type));
  const enumCheck = (r, field, allowed, { optional = false } = {}) => {
    const v = r.data[field];
    if (blank(v)) { if (!optional) err(r, `${field} is empty (allowed: ${allowed.join(', ')})`); return; }
    if (!allowed.includes(v)) err(r, `${field} "${v}" is not an allowed value (${allowed.join(', ')})`);
  };

  for (const r of records) {
    // BR-08: spelling is CLOVERT everywhere.
    if (/\bclover\b/i.test(r.raw)) err(r, 'contains "CLOVER" without the final T (BR-08)');
    if (r.parseError) { err(r, `frontmatter does not parse: ${r.parseError}`); continue; }
    if (!r.type) { err(r, 'missing "type" in frontmatter'); continue; }
    if (!REQUIRED[r.type]) { err(r, `unknown type "${r.type}"`); continue; }
    for (const f of REQUIRED[r.type]) if (!(f in r.data)) err(r, `missing field "${f}"`);
  }

  // ---- Topics ----
  for (const r of ofType('topic')) {
    const d = r.data;
    enumCheck(r, 'domain', V.domain);
    enumCheck(r, 'status', V.status);
    if (!blank(d.level_current) && !V.level.includes(d.level_current)) err(r, `level_current must be null or 1–4`);
    if (!blank(d.level_target) && !V.level.includes(d.level_target)) err(r, `level_target must be 1–4`);
    enumCheck(r, 'stage', V.stage ?? [], { optional: true });
    if (!blank(d.cycle) && !(Number.isInteger(d.cycle) && d.cycle >= 1)) err(r, 'cycle must be a whole number from 1 (planned learning cycle)');
    for (const s of arr(d.resources)) if (!exists(s, 'resource')) warn(r, `resource "${s}" has no record`);
    for (const s of arr(d.video_ideas)) if (!exists(s, 'video')) warn(r, `video "${s}" has no record`);
    for (const s of arr(d.prerequisites)) if (!exists(s, 'topic')) warn(r, `prerequisite "${s}" has no topic record`);
      else if (Number.isInteger(d.cycle) && Number.isInteger(bySlug.get(s).data.cycle) && bySlug.get(s).data.cycle > d.cycle) warn(r, `prerequisite "${s}" is planned for a later cycle (${bySlug.get(s).data.cycle} > ${d.cycle})`);
      else if (Number.isInteger(d.cycle) && bySlug.get(s).data.cycle === d.cycle && Number(bySlug.get(s).data.sequence) >= Number(d.sequence)) warn(r, `prerequisite "${s}" comes later in the same cycle (#${bySlug.get(s).data.sequence} ≥ #${d.sequence}); study prerequisites first`);
    if (!blank(d.experiment) && !exists(d.experiment, 'experiment')) warn(r, `experiment "${d.experiment}" has no record`);
    // US-03 / RL-07: one primary + few supplementary.
    const res = arr(d.resources).map((s) => bySlug.get(s)?.data).filter(Boolean);
    if (res.filter((x) => x.role === 'primary').length > 1) warn(r, 'more than one primary resource (RL-07)');
    if (res.filter((x) => x.role === 'supplementary').length > 2) warn(r, 'more than two supplementary resources (US-03)');

    // BR-02 / KA-08: a level claim needs evidence (an assessment record at that level or higher).
    if (!blank(d.level_current)) {
      const assessments = arr(d.evidence).map((s) => bySlug.get(s)).filter((a) => a?.type === 'assessment');
      for (const s of arr(d.evidence)) if (!exists(s, 'assessment')) err(r, `evidence "${s}" is not an assessment record`);
      if (!assessments.some((a) => Number(a.data.level_claimed) >= d.level_current && arr(a.data.evidence).length > 0))
        err(r, `level_current ${d.level_current} has no supporting assessment with evidence (BR-02)`);
    }

    // TP-03 / TP-04 / BR-03 / BR-04: publication gate.
    if (['published', 'producing', 'ready-to-teach'].includes(d.status)) {
      const ready = READINESS.every((k) => d.readiness?.[k] === true);
      const learningInPublic = arr(d.video_ideas).some((s) => /investigation/i.test(bySlug.get(s)?.data?.framing ?? ''));
      if (!ready && !learningInPublic)
        (d.status === 'published' ? err : warn)(r, `status "${d.status}" but readiness checks are incomplete and no linked video is framed as an investigation (TP-03/TP-04)`);
      const critical = ofType('gap').filter((g) => g.data.severity === 'critical' && g.data.status === 'open' && (g.data.source === r.slug || arr(d.gaps).includes(g.slug)));
      if (critical.length && d.status === 'published') err(r, `published while critical gap(s) are open: ${critical.map((g) => g.slug).join(', ')} (BR-04)`);
    }
  }

  // ---- Assessments ----
  for (const r of ofType('assessment')) {
    if (!exists(r.data.topic, 'topic')) err(r, `topic "${r.data.topic}" has no record`);
    if (!V.level.includes(r.data.level_claimed)) err(r, 'level_claimed must be 1–4');
    const ev = arr(r.data.evidence).filter((e) => e && !blank(e.rubric_item));
    if (!ev.length) err(r, 'no evidence items: confidence alone is not evidence (KA-08)');
    for (const e of ev) {
      if (!V.rubric_item.includes(e.rubric_item)) err(r, `rubric_item "${e.rubric_item}" is not allowed`);
      if (blank(e.proof_link) && blank(e.note)) warn(r, `evidence "${e.rubric_item}" has no proof_link or note`);
    }
  }

  // ---- Resources ----
  for (const r of ofType('resource')) {
    const d = r.data;
    if (blank(d.url) || !/^https?:\/\//.test(d.url)) err(r, 'url must be an http(s) link (AC-01)');
    enumCheck(r, 'cost', V.cost);
    enumCheck(r, 'role', V.resource_role);
    enumCheck(r, 'kind', V.resource_kind ?? [], { optional: true });
    if (blank(d.verified)) err(r, 'verified must be a date or "unverified" (RL-08)');
    else if (d.verified !== 'unverified' && !/^\d{4}-\d{2}-\d{2}$/.test(String(d.verified))) err(r, `verified "${d.verified}" must be YYYY-MM-DD or "unverified"`);
    if (d.cost === 'paid' && (blank(d.why) || String(d.why).length < 20)) err(r, 'paid resource needs a reason it adds value (CO-03)');
    for (const s of arr(d.topics)) if (!exists(s, 'topic')) warn(r, `topic "${s}" has no record`);
  }

  // ---- Domains (CU-02): every listed topic, resource and creator must exist ----
  for (const r of ofType('domain')) {
    const d = r.data;
    for (const s of arr(d.topics)) if (!exists(s, 'topic')) warn(r, `topic "${s}" has no record`);
    for (const f of ['official_docs', 'books', 'courses']) for (const s of arr(d[f])) if (!exists(s, 'resource')) warn(r, `${f}: resource "${s}" has no record`);
    for (const s of arr(d.creators)) if (!exists(s, 'creator')) warn(r, `creator "${s}" has no record`);
    for (const t of ofType('topic').filter((t) => t.data.domain === d.code)) if (arr(d.topics).length && !arr(d.topics).includes(t.slug)) warn(r, `topic "${t.slug}" is in ${d.code} but missing from the domain's learning order`);
  }

  // ---- Creators ----
  for (const r of ofType('creator')) enumCheck(r, 'role', V.creator_role);

  // ---- Industry updates (IR-04, BR-05) ----
  for (const r of ofType('update')) {
    if (Array.isArray(r.data.maturity)) err(r, 'maturity must be exactly one label (IR-04)');
    else enumCheck(r, 'maturity', V.maturity);
    enumCheck(r, 'category', V.category);
    if (blank(r.data.source_url) || !/^https?:\/\//.test(r.data.source_url)) err(r, 'source_url (original source) is required (IR-08)');
    if (!blank(r.data.relevance) && !V.relevance.includes(r.data.relevance)) err(r, 'relevance must be 1–3');
  }

  // ---- Gaps (KG-02..05) ----
  for (const r of ofType('gap')) {
    enumCheck(r, 'gap_type', V.gap_type);
    enumCheck(r, 'severity', V.gap_severity);
    enumCheck(r, 'status', V.gap_status);
    if (!blank(r.data.source) && !exists(r.data.source, 'topic', 'video')) warn(r, `source "${r.data.source}" is not a topic or video`);
    if (r.data.status === 'closed' && blank(r.data.closing_evidence)) err(r, 'closed without closing_evidence (KG-05)');
    if (r.data.severity === 'critical' && r.data.status !== 'closed' && r.data.blocks_publishing !== true) warn(r, 'open critical gap should have blocks_publishing: true');
  }

  // ---- Videos ----
  for (const r of ofType('video')) {
    enumCheck(r, 'series', V.series);
    enumCheck(r, 'format', V.video_format);
    enumCheck(r, 'visibility', V.visibility);
    enumCheck(r, 'status', V.video_status);
    if (!blank(r.data.topic) && !exists(r.data.topic, 'topic')) warn(r, `topic "${r.data.topic}" has no record`);
    if (!blank(r.data.scheduled_for) && r.data.status !== 'published' && new Date(r.data.scheduled_for) < new Date()) warn(r, `scheduled for ${r.data.scheduled_for} but not marked published yet`);
    // The Ready rule (app/src/lib/ready.js): level reached and all five checks; investigation framing waives
    // the level and "verified". Checked for public videos that are Ready or published.
    if (['ready', 'published'].includes(r.data.status) && r.data.visibility === 'public') {
      const inv = /investigation/i.test(r.data.framing ?? '');
      const missing = READINESS.filter((k) => r.data.readiness_checks?.[k] !== true && !(inv && k === 'verified'));
      const topic = records.find((x) => x.type === 'topic' && x.slug === r.data.topic);
      const level = Number(topic?.data.level_current ?? 0);
      if (missing.length) err(r, `${r.data.status} without readiness checks (${missing.join(', ')})${inv ? '' : ' and not framed as an investigation'} (BR-03)`);
      if (!inv && level < Number(r.data.level_required ?? 0)) err(r, `${r.data.status} but its topic is at L${level}; it needs L${r.data.level_required} (BR-03)`);
    }
    if (r.data.status === 'published' && r.data.visibility === 'public') {
      if (blank(r.data.link)) warn(r, 'published video has no link');
    }
  }

  for (const r of ofType('review')) enumCheck(r, 'period', V.review_period);
  for (const r of ofType('experiment')) {
    enumCheck(r, 'kind', V.experiment_kind); enumCheck(r, 'status', V.experiment_status);
    if (r.data.outcome) enumCheck(r, 'outcome', V.experiment_outcome);
    for (const f of r.data.failure_types ?? []) if (!V.failure_type.includes(f)) warn(r, `failure type "${f}" is not one of ${V.failure_type.join(', ')}`);
  }
  for (const r of ofType('gap')) if (r.data.question && !exists(r.data.question, 'experiment')) warn(r, `question "${r.data.question}" has no experiment record`);

  return { errors, warnings, count: records.length };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const warnOnly = process.argv.includes('--warn');
  const { errors, warnings, count } = validate();
  for (const w of warnings) console.log(`  warn  ${w}`);
  for (const e of errors) console.log(`  ERROR ${e}`);
  console.log(`\n${count} records · ${errors.length} error(s) · ${warnings.length} warning(s)`);
  if (errors.length && !warnOnly) process.exit(1);
}
