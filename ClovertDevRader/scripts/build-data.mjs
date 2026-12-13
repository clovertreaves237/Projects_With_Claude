// Validates records, then writes app/public/data/{records,inbox}.json for the dashboard.
// Build fails on validation errors (ARCHITECTURE.md §4.4); `--warn` (used by `npm run dev`) only reports.
import { writeFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadRecords, loadValues, loadInbox } from './lib/records.mjs';
import { validate } from './validate.mjs';

// Also called in-process by scripts/lib/records-api.mjs after the app writes a record.
export function buildData({ warnOnly = false, quiet = false } = {}) {
  const records = loadRecords();
  const values = loadValues();
  const { errors, warnings } = validate(records, values);
  if (!quiet) for (const e of errors) console.log(`  ERROR ${e}`);
  if (errors.length && !warnOnly) return { ok: false, errors, warnings };

  const out = join(ROOT, 'app', 'public', 'data');
  mkdirSync(out, { recursive: true });
  const byType = {};
  for (const r of records) {
    if (!r.type) continue;
    (byType[r.type] ??= []).push({ slug: r.slug, file: r.file, ...r.data, body: r.body });
  }
  // Topics follow the roadmap: by `cycle`, then `sequence` within the cycle; unplanned topics go last, by name.
  byType.topic?.sort((a, b) => (a.cycle ?? 1e9) - (b.cycle ?? 1e9) || (a.sequence ?? 1e9) - (b.sequence ?? 1e9) || String(a.name).localeCompare(String(b.name)));
  writeFileSync(join(out, 'records.json'), JSON.stringify({ built: new Date().toISOString(), values, validation: { errors, warnings }, plan: loadPlan(), roadmap: loadRoadmap(), ...byType }));
  const inbox = loadInbox();
  writeFileSync(join(out, 'inbox.json'), JSON.stringify(inbox));
  return { ok: true, records: records.length, inbox: inbox.items.length, errors, warnings };
}

// All cycle plans (docs/cycle-N-plan.md) merged into one continuous run of weeks for the weekly planner,
// plus the roadmap (docs/roadmap.md) that names every cycle.
function readDoc(file) {
  try { return matter(readFileSync(join(ROOT, 'docs', file), 'utf8')); }
  catch (e) { console.log(`  WARN docs/${file}: frontmatter does not parse (${e.reason ?? e.message}); skipped`); return null; }
}

function loadPlan() {
  const files = readdirSync(join(ROOT, 'docs')).filter((f) => /^cycle-\d+-plan\.md$/.test(f)).sort((a, b) => parseInt(a.slice(6)) - parseInt(b.slice(6)));
  const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/\s\|\s/).map((c) => c.trim());
  const cycles = [];
  const weeks = [];
  for (const file of files) {
    const doc = readDoc(file);
    if (!doc) continue;
    const cycle = Number(file.match(/\d+/)[0]);
    const goal = doc.content.match(/\*\*Goal:\*\*\s*(.+)/)?.[1] ?? '';
    cycles.push({ cycle, file: `docs/${file}`, title: doc.data.title ?? file, goal, start_date: doc.data.start_date ?? null });
    let week = null;
    for (const line of doc.content.split(/\r?\n/)) {
      const h = line.match(/^## Week (\d+):\s*(.+)$/);
      if (h) { week = { n: Number(h[1]), title: h[2].trim(), cycle, days: [] }; weeks.push(week); continue; }
      if (/^## /.test(line)) { week = null; continue; }
      const d = week && line.match(/^\|\s*\*\*(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\*\*\s*\|/);
      if (d) {
        const [, study, produce, deliverable, level] = cells(line);
        week.days.push({ day: d[1], study, produce, deliverable, level });
      }
    }
  }
  if (!weeks.length) return null;
  weeks.sort((a, b) => a.n - b.n);
  const first = cycles[0];
  return { cycles, weeks, cycle: first.cycle, goal: first.goal, file: first.file, start_date: first.start_date };
}

function loadRoadmap() {
  const doc = readDoc('roadmap.md');
  if (!doc) return null;
  const cycles = Object.entries(doc.data.cycles ?? {}).map(([n, c]) => ({ n: Number(n), ...c })).sort((a, b) => a.n - b.n);
  return { cycle_weeks: doc.data.cycle_weeks ?? 2, cycles };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = buildData({ warnOnly: process.argv.includes('--warn') });
  if (!res.ok) {
    console.error(`\n${res.errors.length} validation error(s). Fix them or run "npm run dev" (warn mode).`);
    process.exit(1);
  }
  console.log(`Data built: ${res.records} records, ${res.inbox} inbox items, ${res.errors.length} error(s), ${res.warnings.length} warning(s).`);
}
