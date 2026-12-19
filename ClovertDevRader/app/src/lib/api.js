import { useEffect, useState } from 'react';

// Talks to scripts/lib/records-api.mjs (only present under `npm run dev`).
async function call(method, path, body) {
  const r = await fetch(`./api/${path}`, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const json = await r.json().catch(() => ({}));
  if (!r.ok || !json.ok) throw new Error(json.error ?? `HTTP ${r.status}`);
  return json;
}
export const createGap = (gap) => call('POST', 'gaps', gap);
export const updateGap = (slug, patch) => call('PATCH', `gaps/${slug}`, patch);
export const updateVideo = (slug, patch) => call('PATCH', `videos/${slug}`, patch);
export const createVideo = (v) => call('POST', 'videos', v);
export const createExperiment = (e) => call('POST', 'experiments', e);
export const updateExperiment = (slug, patch) => call('PATCH', `experiments/${slug}`, patch);
export const createAssessment = (a) => call('POST', 'assessments', a);
export const updateTopic = (slug, patch) => call('PATCH', `topics/${slug}`, patch);
export const triageItem = (t) => call('POST', 'triage', t);
export const updateUpdate = (slug, patch) => call('PATCH', `updates/${slug}`, patch);
export const createReview = (r) => call('POST', 'reviews', r);

// True when the app can write records (dev server running), false for the static build.
export function useWritable() {
  const [ok, setOk] = useState(null);
  useEffect(() => {
    fetch('./api/health').then((r) => r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null)
      .then((j) => setOk(!!j?.ok)).catch(() => setOk(false));
  }, []);
  return ok;
}

// A gap record as Markdown, for the static build (download it into records/gaps/).
export function gapMarkdown(g) {
  const q = (v) => (v === undefined || v === null || v === '' ? '' : ` ${JSON.stringify(String(v))}`);
  const lines = ['---', 'type: gap', `gap_type: ${g.gap_type}`, `severity: ${g.severity}`, `source: ${g.source}`, ...(g.question ? [`question: ${g.question}`] : []), `missing:${q(g.missing)}`, `why_it_matters:${q(g.why_it_matters)}`,
    `resource:${q(g.resource)}`, `corrective_exercise:${q(g.corrective_exercise)}`, `closing_evidence:${q(g.closing_evidence)}`, `blocks_publishing: ${g.severity === 'critical' && g.status !== 'closed'}`,
    `next_level:${q(g.next_level)}`, `status: ${g.status ?? 'open'}`, `date_opened: ${g.date_opened ?? new Date().toISOString().slice(0, 10)}`, '---', ''];
  return lines.join('\n');
}
export const gapSlug = (g) => `${g.source}-${g.missing}`.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60).replace(/-+$/, '');

export function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// YAML lines for a change to an existing record, for the static build (paste into the record's frontmatter).
export function yamlPatch(patch) {
  const v = (x) => (x === null || x === undefined || x === '' ? '' : ` ${JSON.stringify(x)}`);
  return Object.entries(patch).map(([k, x]) => (x && typeof x === 'object' && !Array.isArray(x)
    ? `${k}:\n${Object.entries(x).map(([a, b]) => `  ${a}: ${b}`).join('\n')}`
    : `${k}:${v(x)}`)).join('\n');
}
