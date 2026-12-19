import { useEffect, useRef, useState } from 'react';
import { toast } from '../components/Toaster.jsx';
import { Badge, Empty, label, PageHeader, Stat, Search, CountTabs } from '../components/ui.jsx';
import { matches } from '../lib/search.js';
import Modal from '../components/Modal.jsx';
import Thumbnail from '../components/Thumbnail.jsx';
import { Md } from '../lib/md.jsx';
import { arr } from '../lib/format.js';
import { downloadFile, toCsv, safeName, printReport } from '../lib/export.js';
import { createExperiment, updateExperiment, useWritable } from '../lib/api.js';

// Practical project tracker (#7) and AI experiment tracker (#8): the same record type, split by `kind`.
// Interactive: steps can be marked done, the experiment loop can be explored and filled in, and new
// experiments created. Under `npm run dev` every change is written to records/experiments/.
const COPY = {
  project: {
    eyebrow: 'Build · Section 07', title: 'Projects', other: ['ai-lab', 'AI experiments'], noun: 'project',
    intro: 'Real builds that produce evidence. The flagship compares an AI-generated SaaS dashboard with one you engineer yourself, in 11 steps.',
  },
  'ai-experiment': {
    eyebrow: 'Build · Section 08', title: 'AI experiments', other: ['projects', 'Projects'], noun: 'experiment',
    intro: 'Put AI-generated code to the test: ask a question, run a method, record what happened, and say what the result does not prove. These feed AI TO REALITY.',
  },
};
const LOOP = [
  ['question', 'Question', 'What do you want to know?'],
  ['method', 'Method', 'Tool, prompt and version, recorded exactly'],
  ['result', 'Result', 'What actually happened'],
  ['evidence', 'Evidence', 'Screenshots, measurements, commits'],
  ['limitation', 'Limitation', 'What this does not prove'],
  ['video_idea', 'Video', 'How it becomes content'],
];

// Steps come from the "| n | Action | Week | Done when |" table in the record body.
const parseSteps = (body) => [...String(body ?? '').matchAll(/^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$/gm)]
  .map(([, n, action, week, done]) => ({ n: Number(n), action, week: week.match(/\d+/)?.[0] ?? week, done }));

export default function Experiments({ records, kind, reload }) {
  const c = COPY[kind];
  const writable = useWritable();
  const [creating, setCreating] = useState(false);
  const setFlash = (m) => m && toast(m);
  const list = (records.experiment ?? []).filter((e) => e.kind === kind);
  const allSteps = list.flatMap((e) => parseSteps(e.body));
  const doneSteps = list.reduce((n, e) => n + arr(e.steps_done).length, 0);
  const say = (msg) => { setFlash(msg); reload?.(); setTimeout(() => setFlash(null), 5000); };
  // P-03: questions are searchable and tagged.
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('all');
  const tags = [...new Set(list.flatMap((e) => arr(e.tags)))].sort();
  const shown = list.filter((e) => (tag === 'all' || arr(e.tags).includes(tag)) && matches([e.question, e.method, e.result, e.evidence, e.limitation, arr(e.tags).join(' '), arr(e.failure_types).join(' ')].join(' '), q));

  return (
    <>
      <PageHeader
        eyebrow={<>{c.eyebrow}<a href={`#/${c.other[0]}`} className="whitespace-nowrap rounded-full px-2.5 py-0.5 text-paper/75 ring-1 ring-inset ring-white/20 hover:bg-white/10 hover:text-paper">{c.other[1]} →</a></>}
        title={c.title}
        aside={<>
          <Stat n={list.length} k={kind === 'project' ? 'Projects' : 'Experiments'} />
          <Stat n={list.filter((e) => e.status === 'running').length} k="Running" />
          {allSteps.length > 0 && <span title="Steps done: plan steps of every project here marked done, out of all steps in their plans. Mark a step done on its project card."><Stat n={`${doneSteps}/${allSteps.length}`} k="Steps done" /></span>}
          <Stat n={list.filter((e) => e.status === 'done').length} k="Done" />
          <button type="button" onClick={() => setCreating(true)} className="self-center whitespace-nowrap rounded-xl bg-electric px-4 py-2.5 text-sm font-semibold text-ink shadow-card hover:bg-electric/90">
            <span aria-hidden="true">+ </span>New {c.noun}
          </button>
        </>}>
        {c.intro}
      </PageHeader>

      {list.length > 0 && <Insights list={list} records={records} noun={c.noun} />}

      {list.length > 1 && (
        <section aria-label="Find a question" className="mb-6 rounded-2xl border border-line bg-white p-4 shadow-card">
          <Search value={q} onChange={setQ} placeholder={`Search every ${c.noun}'s question, method, result and tags`} labelText={`Search ${c.noun}s`} count={shown.length} />
          {tags.length > 0 && <div className="mt-3"><CountTabs labelText="Tag" options={['all', ...tags]} value={tag} onChange={setTag} render={(t) => (t === 'all' ? 'All' : t)} counts={Object.fromEntries([['all', list.length], ...tags.map((t) => [t, list.filter((e) => arr(e.tags).includes(t)).length])])} /></div>}
          <p className="mt-3 text-xs text-muted" aria-live="polite">Showing <b className="text-ink">{shown.length}</b> of {list.length}</p>
        </section>
      )}

      {list.length ? (shown.length ? (
        <div className="space-y-8">{shown.map((e) => <ExperimentCard key={e.slug} e={e} records={records} writable={writable} say={say} />)}</div>
      ) : <Empty title="No question matches">Clear the search or pick another tag.</Empty>
      ) : (
        <Empty title={`No ${c.noun}s yet`} icon="◇">Start one with <button type="button" onClick={() => setCreating(true)} className="font-semibold text-navy underline">New {c.noun}</button>.</Empty>
      )}

      {creating && <NewExperiment kind={kind} records={records} writable={writable} onClose={() => setCreating(false)} onDone={(m) => { setCreating(false); say(m); }} />}
    </>
  );
}

function ExperimentCard({ e, records, writable, say }) {
  const steps = parseSteps(e.body);
  const done = new Set(arr(e.steps_done).map(Number));
  const nextStep = steps.find((s) => !done.has(s.n));
  const topics = arr(e.topic).map((s) => (records.topic ?? []).find((t) => t.slug === s) ?? { slug: s, name: s });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async (patch, msg) => {
    if (!writable) { setError(`Static build: set this in ${e.file}, or run npm run dev to save from here.`); return false; }
    setBusy(true); setError(null);
    try { await updateExperiment(e.slug, patch); say(msg); return true; } catch (err) { setError(err.message); return false; } finally { setBusy(false); }
  };

  const ex = (type) => exportExperiment(e, type, { steps, done, topics });

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
      {/* Question on the left; status, facts and exports on the right, so the row uses its width. */}
      <header className="grid grid-cols-1 gap-6 border-b border-line p-6 md:p-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0">
          <p className="flex flex-wrap gap-2"><Badge tone="navy">{label(e.kind)}</Badge></p>
          <h2 className="measure mt-3 font-display text-section font-[600] tracking-tight">{e.question}</h2>
          <Tags e={e} busy={busy} onSave={(tags) => save({ tags }, 'Tags saved.')} />
          <Outcome e={e} values={records.values} busy={busy} onSave={(patch, m) => save(patch, m)} />
          <QuestionGaps e={e} records={records} />
          {error && <p role="alert" className="mt-3 rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</p>}
        </div>
        <aside className="space-y-4 lg:border-l lg:border-line lg:pl-6">
          <div role="radiogroup" aria-label="Status" className="inline-flex rounded-xl bg-paper p-1 ring-1 ring-inset ring-line">
            {['planned', 'running', 'done'].map((s) => (
              <button key={s} type="button" role="radio" aria-checked={e.status === s} disabled={busy}
                onClick={() => e.status !== s && save({ status: s }, `Status set to ${s}.`)}
                className={`whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors ${e.status === s ? (s === 'done' ? 'bg-ok text-paper' : s === 'running' ? 'bg-electric text-ink' : 'bg-navy text-paper') : 'text-muted hover:text-ink'}`}>{s}</button>
            ))}
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            {steps.length > 0 && <div><dt className="label-mono text-faint" title="Plan steps you have marked done, out of all steps in this project's plan. Saved in the record as steps_done.">Steps done</dt><dd className="mt-0.5 font-display text-card font-[650] tabular-nums">{done.size}/{steps.length}</dd></div>}
            <div><dt className="label-mono text-faint">Topics</dt><dd className="mt-0.5 font-display text-card font-[650] tabular-nums">{topics.length}</dd></div>
            <div className="col-span-2"><dt className="label-mono text-faint">Saved in</dt><dd className="mt-0.5 truncate font-mono text-xs text-muted" title={e.file}>{e.file}</dd></div>
          </dl>
          <div>
            <p className="label-mono text-faint">Export</p>
            <p className="mt-1.5 flex flex-wrap gap-1.5">
              {[['pdf', 'PDF'], ['csv', 'CSV'], ['md', 'Markdown'], ['txt', 'Text']].map(([k, t]) => (
                <button key={k} type="button" onClick={() => ex(k)} className="rounded-lg px-2.5 py-1 text-xs font-semibold text-navy ring-1 ring-inset ring-line hover:ring-navy/40">{t}</button>
              ))}
            </p>
          </div>
        </aside>
      </header>

      {steps.length > 0 && <Stepper steps={steps} done={done} next={nextStep} busy={busy} log={e.steps_log ?? {}}
        onToggle={(n) => save({ steps_done: done.has(n) ? [...done].filter((x) => x !== n) : [...done, n].sort((a, b) => a - b) }, done.has(n) ? `Step ${n} marked not done.` : `Step ${n} done.`)} />}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <LoopExplorer e={e} records={records} busy={busy} onSave={(k, v) => save({ [k]: v }, `${label(k)} saved.`)} />
        {topics.length > 0 && (
          <div className="border-t border-line px-6 py-5 md:px-8 lg:border-l lg:border-t-0 lg:py-8 lg:pl-6">
            <p className="label-mono text-faint">Topics it trains · {topics.length}</p>
            <ul className="mt-3 space-y-1.5 text-sm">{topics.slice(0, 6).map((t) => <li key={t.slug}><a href={`#/topics/${t.slug}`} className="text-navy hover:underline">{t.name}</a></li>)}</ul>
            {topics.length > 6 && (
              <details className="mt-1.5 text-sm">
                <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">{topics.length - 6} more</summary>
                <ul className="mt-1.5 space-y-1.5">{topics.slice(6).map((t) => <li key={t.slug}><a href={`#/topics/${t.slug}`} className="text-navy hover:underline">{t.name}</a></li>)}</ul>
              </details>
            )}
          </div>
        )}
      </div>
      {e.body?.trim() && (
        <details className="group border-t border-line">
          <summary className="cursor-pointer list-none px-6 py-4 text-sm font-semibold text-navy md:px-8">
            <span className="inline-block transition-transform group-open:rotate-90" aria-hidden="true">▸</span> Full notes
          </summary>
          <div className="px-6 pb-8 md:px-8"><Md>{e.body}</Md></div>
        </details>
      )}
    </article>
  );
}

// What the records say, computed in the browser from the experiment records (no backend):
// which loop stages are usually left empty, which topics get trained most, and how they end.
function Insights({ list, records, noun }) {
  const n = list.length;
  const stages = LOOP.map(([k, name]) => [name, list.filter((e) => (k === 'video_idea' ? e.video_idea : e[k])).length]);
  const weakest = stages.slice().sort((a, b) => a[1] - b[1])[0];
  const tally = new Map();
  for (const e of list) for (const s of arr(e.topic)) tally.set(s, (tally.get(s) ?? 0) + 1);
  const top = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([s, k]) => [(records.topic ?? []).find((t) => t.slug === s)?.name ?? s, k, s]);
  const outcomes = [['planned', 'Planned'], ['running', 'Running'], ['done', 'Done']].map(([k, t]) => [t, list.filter((e) => e.status === k).length]);
  const verdicts = [['confirmed', 'Confirmed'], ['partly', 'Partly'], ['refuted', 'Refuted']].map(([k, t]) => [t, list.filter((e) => e.outcome === k).length]);
  const fails = new Map(); for (const e of list) for (const f of arr(e.failure_types)) fails.set(f, (fails.get(f) ?? 0) + 1);
  const failTop = [...fails].sort((a, b) => b[1] - a[1]);
  return (
    <section aria-labelledby="insights-h" className="mb-8 rounded-2xl border border-line bg-white p-5 shadow-card md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="insights-h" className="font-display text-card font-[650]">What the records say</h2>
        <span className="text-xs text-faint">Across {n} {noun}{n === 1 ? '' : 's'} · updates as you fill the loop</span>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        <div>
          <p className="label-mono text-faint">Loop stages filled</p>
          <ul className="mt-2 space-y-1.5">{stages.map(([name, k]) => (
            <li key={name} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 text-xs">
              <span className="text-muted">{name}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-navy" style={{ width: `${(k / n) * 100}%` }} /></span>
              <span className="text-right font-mono text-faint">{k}/{n}</span>
            </li>
          ))}</ul>
          {weakest[1] < n && <p className="mt-2 text-xs text-muted">Most often empty: <b className="text-ink">{weakest[0]}</b>.</p>}
        </div>
        <div>
          <p className="label-mono text-faint">Most-trained topics</p>
          {top.length ? <ol className="mt-2 space-y-1.5 text-sm">{top.map(([name, k, s]) => <li key={s} className="flex justify-between gap-3"><a href={`#/topics/${s}`} className="min-w-0 truncate text-navy hover:underline">{name}</a><span className="shrink-0 font-mono text-xs text-faint">{k}</span></li>)}</ol>
            : <p className="mt-2 text-sm text-muted">No topics linked yet.</p>}
        </div>
        <div>
          <p className="label-mono text-faint">Outcomes</p>
          <dl className="mt-2 grid grid-cols-3 gap-2">{outcomes.map(([t, k]) => <div key={t}><dt className="text-xs text-muted">{t}</dt><dd className="font-display text-stat font-[650] tabular-nums">{k}</dd></div>)}</dl>
          <p className="mt-3 text-xs text-muted">{list.filter((e) => e.video_idea).length} of {n} feed a video.</p>
          <dl className="mt-3 grid grid-cols-3 gap-2">{verdicts.map(([t, k]) => <div key={t}><dt className="text-xs text-muted">{t}</dt><dd className="font-display text-card font-[650] tabular-nums">{k}</dd></div>)}</dl>
        </div>
        <div>
          <p className="label-mono text-faint">Failure patterns</p>
          {failTop.length ? <ol className="mt-2 space-y-1.5 text-sm">{failTop.map(([f, k]) => <li key={f} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><span className="truncate">{label(f)}</span><span className="font-mono text-xs text-faint">{k}</span></li>)}</ol>
            : <p className="mt-2 text-sm text-muted">Mark what went wrong on each {noun} (invented API, wrong spec…) and the patterns show here.</p>}
        </div>
      </div>
    </section>
  );
}

// Export one project or experiment: PDF (print dialog), CSV (opens in Excel), Markdown, plain text.
function exportExperiment(e, type, { steps, done, topics }) {
  const fields = LOOP.filter(([k]) => k !== 'video_idea').map(([k, n]) => [n, e[k] ?? '']);
  const facts = [['Kind', label(e.kind)], ['Status', e.status ?? ''], ...(steps.length ? [['Steps done', `${done.size}/${steps.length}`]] : []), ['Video', e.video_idea ?? ''], ['Record', e.file]];
  const name = `${safeName(e.slug)}-${new Date().toISOString().slice(0, 10)}`;
  if (type === 'pdf') return printReport({ eyebrow: `${label(e.kind)} · ${e.status}`, title: e.question, sections: [
    { heading: 'Summary', rows: facts }, ...fields.slice(1).map(([h, text]) => ({ heading: h, text })),
    ...(steps.length ? [{ heading: 'Steps', rows: steps.map((s) => [`${done.has(s.n) ? '✓' : '○'} ${s.n}. ${s.action}`, `Week ${s.week} · done when ${s.done.replace(/`/g, '')}`]) }] : []),
    { heading: 'Topics it trains', items: topics.map((t) => t.name) },
  ] }, name);
  if (type === 'csv') return downloadFile(`${name}.csv`, toCsv([
    ['Section', 'Field', 'Value'], ...facts.map(([k, v]) => ['Summary', k, v]), ...fields.map(([k, v]) => ['Loop', k, v]),
    ...steps.map((s) => ['Step', `${s.n}. ${s.action}`, `${done.has(s.n) ? 'done' : 'open'} · week ${s.week} · done when ${s.done.replace(/`/g, '')}`]),
    ...topics.map((t) => ['Topic', t.slug, t.name]),
  ]), 'text/csv');
  const md = type === 'md';
  const lines = [md ? `# ${e.question}` : e.question.toUpperCase(), '', ...facts.map(([k, v]) => (md ? `- **${k}:** ${v}` : `${k}: ${v}`)), '',
    ...fields.slice(1).flatMap(([k, v]) => [md ? `## ${k}` : `${k.toUpperCase()}`, v || 'Not recorded yet', '']),
    ...(steps.length ? [md ? '## Steps' : 'STEPS', ...steps.map((s) => `${md ? `- [${done.has(s.n) ? 'x' : ' '}]` : done.has(s.n) ? '[done]' : '[open]'} ${s.n}. ${s.action} (week ${s.week}; done when ${s.done.replace(/`/g, '')})`), ''] : []),
    md ? '## Topics it trains' : 'TOPICS IT TRAINS', ...topics.map((t) => `- ${t.name}`), ''];
  return downloadFile(`${name}.${type}`, lines.join('\n'), md ? 'text/markdown' : 'text/plain');
}

// A track of steps: click (or use the arrow keys) to inspect a step, then mark it done.
function Stepper({ steps, done, next, busy, onToggle, log = {} }) {
  const [sel, setSel] = useState(next?.n ?? steps[0].n);
  const btns = useRef({});
  const s = steps.find((x) => x.n === sel) ?? steps[0];
  const pct = Math.round((done.size / steps.length) * 100);
  const R = 34, L = 2 * Math.PI * R;
  const move = (dir) => { const i = steps.findIndex((x) => x.n === sel); const t = steps[Math.min(Math.max(i + dir, 0), steps.length - 1)]; setSel(t.n); btns.current[t.n]?.focus(); };
  const weeks = [...new Set(steps.map((x) => x.week))];

  return (
    <section aria-label="Steps" className="grid-paper bg-abyss p-6 text-paper md:p-8">
      <div className="flex flex-wrap items-center gap-6">
        <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0" role="img" aria-label={`${done.size} of ${steps.length} steps done`}>
          <circle cx="40" cy="40" r={R} fill="none" stroke="#F9FAFB" strokeOpacity="0.1" strokeWidth="7" />
          <circle cx="40" cy="40" r={R} fill="none" stroke="#FBBF24" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(pct / 100) * L} ${L}`} transform="rotate(-90 40 40)" className="transition-[stroke-dasharray] duration-700" />
          <text x="40" y="45" textAnchor="middle" fontSize="16" fontWeight="650" className="fill-paper font-display">{pct}%</text>
        </svg>
        <div>
          <p className="label-mono text-electric">{done.size} of {steps.length} steps done</p>
          <p className="mt-1 text-sm text-paper/75">{next ? <>Next up: <span className="font-semibold text-paper">step {next.n}, {next.action}</span></> : 'Every step is done. Write the result and the evidence below.'}</p>
          <p className="mt-1 text-xs text-paper/55">Steps done counts the plan steps you have marked done. Mark a step done once its "done when" is true; it is saved in this record.</p>
        </div>
      </div>

      {/* The track */}
      <div className="scroll-quiet -mx-1 mt-7 overflow-x-auto px-1 pb-2">
        <div className="relative min-w-[40rem]">
          {/* Each week label starts above its first step (steps sit at equal intervals between the two ends). */}
          <div className="relative h-4 px-[1.125rem]">
            {weeks.map((w) => {
              const i = steps.findIndex((x) => x.week === w);
              return <p key={w} className="label-mono absolute -translate-x-1/2 whitespace-nowrap text-[0.625rem] text-paper/60" style={{ left: `calc(1.125rem + (100% - 2.25rem) * ${i / Math.max(steps.length - 1, 1)})` }}>Week {w}</p>;
            })}
          </div>
          <div className="relative mt-3">
            <div aria-hidden="true" className="absolute left-4 right-4 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/10" />
            <div aria-hidden="true" className="absolute left-4 top-1/2 h-1 -translate-y-1/2 rounded-full bg-electric transition-[width] duration-700"
              style={{ width: `calc((100% - 2rem) * ${Math.max(0, Math.max(0, ...[...done]) - 1) / Math.max(steps.length - 1, 1)})` }} />
            <div className="relative flex justify-between" role="toolbar" aria-label="Choose a step" onKeyDown={(ev) => { if (ev.key === 'ArrowRight') { ev.preventDefault(); move(1); } if (ev.key === 'ArrowLeft') { ev.preventDefault(); move(-1); } }}>
              {steps.map((x) => {
                const ok = done.has(x.n);
                const on = x.n === sel;
                return (
                  <div key={x.n}>
                    <button ref={(el) => (btns.current[x.n] = el)} type="button" tabIndex={on ? 0 : -1} aria-pressed={on} onClick={() => setSel(x.n)}
                      aria-label={`Step ${x.n}: ${x.action}${ok ? ', done' : next?.n === x.n ? ', next' : ''}`}
                      className={`grid h-9 w-9 place-items-center rounded-full font-mono text-xs font-bold transition-all duration-200 ${on ? 'scale-125 ring-4 ring-electric/40' : 'hover:scale-110'} ${ok ? 'bg-electric text-ink' : next?.n === x.n ? 'bg-paper text-ink' : 'bg-abyss-2 text-paper/80 ring-1 ring-white/20'}`}>
                      {ok ? '✓' : x.n}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* The selected step */}
      <div key={s.n} className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-white/[0.05] p-5 animate-rise md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div>
          <p className="label-mono text-electric">Step {s.n} · week {s.week}{done.has(s.n) ? ` · done${log[s.n] ? ` ${new Date(log[s.n]).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}` : ''}</p>
          <p className="mt-1 font-display text-card font-[650]">{s.action}</p>
          {s.done !== '—' && <p className="mt-2 text-sm leading-relaxed text-paper/75"><span className="label-mono mr-2 text-paper/60">Done when</span>{s.done.replace(/`/g, '')}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`#/planner/${s.week}`} className="rounded-xl px-3 py-2 text-sm font-semibold text-paper ring-1 ring-inset ring-white/20 hover:bg-white/10">Week {s.week} in planner</a>
          <button type="button" disabled={busy} onClick={() => onToggle(s.n)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60 ${done.has(s.n) ? 'text-paper ring-1 ring-inset ring-white/30 hover:bg-white/10' : 'bg-electric text-ink hover:bg-electric/90'}`}>
            {done.has(s.n) ? 'Mark not done' : 'Mark done'}
          </button>
        </div>
      </div>
    </section>
  );
}

// The six-stage experiment loop. Click a stage (or press play) to walk it; empty stages can be filled in here.
function LoopExplorer({ e, records, busy, onSave }) {
  const firstEmpty = LOOP.findIndex(([k]) => !e[k]);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [k, name, hint] = LOOP[i];
  const video = (records.video ?? []).find((v) => v.slug === e.video_idea);
  const filled = LOOP.filter(([key]) => e[key]).length;

  useEffect(() => {
    if (!playing || editing) return undefined;
    const t = setInterval(() => setI((x) => (x + 1) % LOOP.length), 3500);
    return () => clearInterval(t);
  }, [playing, editing]);
  const pick = (n) => { setI(n); setEditing(false); };

  return (
    <section aria-label="Experiment loop" className="p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="label-mono text-muted">Experiment loop · {filled} of 6 filled</p>
        <span className="flex gap-2">
          {firstEmpty > -1 && <button type="button" onClick={() => { pick(firstEmpty); setPlaying(false); }} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-navy ring-1 ring-inset ring-line hover:ring-navy/40">Fill the next empty stage</button>}
          <button type="button" aria-pressed={playing} onClick={() => setPlaying((p) => !p)} className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-paper hover:bg-navy-900">{playing ? '❚❚ Pause' : '▶ Walk the loop'}</button>
        </span>
      </div>

      <ol className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6" role="tablist" aria-label="Loop stages">
        {LOOP.map(([key, n], idx) => {
          const on = idx === i;
          const has = !!e[key];
          return (
            <li key={key} role="presentation">
              <button type="button" role="tab" aria-selected={on} aria-controls="loop-panel" onClick={() => { pick(idx); setPlaying(false); }}
                className={`relative w-full overflow-hidden rounded-xl px-3 py-2.5 text-left transition-all ${on ? 'bg-navy text-paper shadow-lift' : 'bg-paper text-ink ring-1 ring-inset ring-line hover:ring-navy/30'}`}>
                <span className={`font-mono text-[0.625rem] ${on ? 'text-electric' : 'text-faint'}`}>0{idx + 1}</span>
                <span className="block text-sm font-semibold">{n}</span>
                <span aria-hidden="true" className={`absolute right-2 top-2 h-2 w-2 rounded-full ${has ? 'bg-ok' : on ? 'bg-paper/30' : 'bg-line'}`} />
                <span className="sr-only">{has ? ' (filled)' : ' (empty)'}</span>
                {on && playing && <span aria-hidden="true" key={i} className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-electric" style={{ animation: 'loopbar 3.5s linear' }} />}
              </button>
            </li>
          );
        })}
      </ol>

      <div id="loop-panel" role="tabpanel" aria-label={name} key={i} className="mt-4 rounded-2xl border border-line bg-paper p-5 animate-rise">
        <p className="label-mono text-faint">{name} · {hint}</p>
        {k === 'video_idea' ? (
          video ? (
            <a href={`#/ideas/${video.slug}`} className="group mt-3 flex items-center gap-4">
              <span className="w-40 shrink-0 overflow-hidden rounded-lg shadow-card"><Thumbnail video={video} label={false} /></span>
              <span><span className="block font-display text-lg font-[650] group-hover:text-navy">{video.title}</span><span className="text-sm text-muted">Open the production brief →</span></span>
            </a>
          ) : <p className="mt-2 text-sm italic text-faint">No video linked yet. Set <code className="font-mono">video_idea</code> in {e.file}.</p>
        ) : editing ? (
          <div className="mt-3">
            <label className="sr-only" htmlFor={`edit-${e.slug}`}>{name}</label>
            <textarea id={`edit-${e.slug}`} value={draft} onChange={(ev) => setDraft(ev.target.value)} rows={4} data-autofocus
              className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-card focus:border-navy/40 focus:outline-none" />
            <p className="mt-2 flex gap-2">
              <button type="button" disabled={busy} onClick={async () => { if (await onSave(k, draft)) setEditing(false); }} className="rounded-lg bg-navy px-3 py-1.5 text-sm font-semibold text-paper disabled:opacity-60">{busy ? 'Saving…' : 'Save'}</button>
              <button type="button" onClick={() => setEditing(false)} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-muted hover:text-ink">Cancel</button>
            </p>
          </div>
        ) : (
          <>
            {e[k] ? <p className="measure mt-2 text-body">{e[k]}</p> : <p className="mt-2 text-sm italic text-faint">Not recorded yet.</p>}
            <button type="button" onClick={() => { setDraft(e[k] ?? ''); setEditing(true); setPlaying(false); }} className="mt-3 rounded-lg px-3 py-1.5 text-xs font-semibold text-navy ring-1 ring-inset ring-line hover:ring-navy/40">{e[k] ? 'Edit' : `Write the ${name.toLowerCase()}`}</button>
          </>
        )}
      </div>
    </section>
  );
}

function NewExperiment({ kind, records, writable, onClose, onDone }) {
  const [f, setF] = useState({ question: '', method: '', topic: [], video_idea: '', status: 'planned' });
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const topics = records.topic ?? [];
  const set = (k) => (ev) => setF((x) => ({ ...x, [k]: ev.target.value }));
  const field = 'mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-card focus:border-navy/40 focus:outline-none';

  const submit = async (ev) => {
    ev.preventDefault();
    if (!f.question.trim()) return setError('Write the question the experiment answers.');
    if (!writable) return setError('Static build: create the file from records/_templates/experiment.md, or run npm run dev to save from here.');
    setBusy(true); setError(null);
    try { const r = await createExperiment({ ...f, kind }); onDone(`Created records/experiments/${r.slug}.md`); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal eyebrow={kind === 'project' ? 'Projects' : 'AI experiments'} title={`New ${kind === 'project' ? 'project' : 'experiment'}`} onClose={onClose}
      footer={<>
        <span className="text-xs text-faint">Saved to records/experiments/ as Markdown.</span>
        <span className="flex gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted hover:text-ink">Cancel</button>
          <button type="submit" form="new-exp" disabled={busy} className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900 disabled:opacity-60">{busy ? 'Saving…' : 'Create'}</button>
        </span>
      </>}>
      <form id="new-exp" onSubmit={submit} className="space-y-4" noValidate>
        <label className="block text-sm font-medium">Question <span className="text-critical" aria-hidden="true">*</span>
          <textarea value={f.question} onChange={set('question')} rows={2} placeholder="e.g. Does the AI's generated form pass a keyboard-only run?" className={field} />
        </label>
        <label className="block text-sm font-medium">Method
          <textarea value={f.method} onChange={set('method')} rows={3} placeholder="Tool, model/version, exact prompt, date, and what you will measure" className={field} />
        </label>
        <div>
          <label className="block text-sm font-medium">Topics it trains
            <select value={pick} onChange={(ev) => { const v = ev.target.value; if (v && !f.topic.includes(v)) setF((x) => ({ ...x, topic: [...x.topic, v] })); setPick(''); }} className={field}>
              <option value="">Add a topic…</option>
              {records.values.domain.map((d) => <optgroup key={d} label={`${d} ${records.values.domain_names[d]}`}>{topics.filter((t) => t.domain === d).map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</optgroup>)}
            </select>
          </label>
          {f.topic.length > 0 && <p className="mt-2 flex flex-wrap gap-1.5">{f.topic.map((s) => (
            <button key={s} type="button" onClick={() => setF((x) => ({ ...x, topic: x.topic.filter((t) => t !== s) }))} className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-medium text-navy ring-1 ring-inset ring-navy/15">
              {topics.find((t) => t.slug === s)?.name ?? s}<span aria-hidden="true">✕</span><span className="sr-only">remove</span>
            </button>
          ))}</p>}
        </div>
        <label className="block text-sm font-medium">Video it feeds
          <select value={f.video_idea} onChange={set('video_idea')} className={field}>
            <option value="">None yet</option>
            {(records.video ?? []).map((v) => <option key={v.slug} value={v.slug}>{v.title}</option>)}
          </select>
        </label>
        {error && <p role="alert" className="rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</p>}
      </form>
    </Modal>
  );
}

// P-03 tags on a question: shown as chips; add one with Enter, remove with its ×.
function Tags({ e, busy, onSave }) {
  const [v, setV] = useState('');
  const tags = arr(e.tags);
  const add = () => { const t = v.trim().toLowerCase(); if (t && !tags.includes(t)) onSave([...tags, t]); setV(''); };
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      {tags.map((t) => <span key={t} className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2 py-0.5 text-xs font-semibold text-navy">#{t}<button type="button" disabled={busy} onClick={() => onSave(tags.filter((x) => x !== t))} className="grid h-4 w-4 place-items-center rounded-full hover:bg-white" aria-label={`Remove tag ${t}`}>×</button></span>)}
      <label className="inline-flex items-center"><span className="sr-only">Add a tag</span>
        <input value={v} onChange={(ev) => setV(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); add(); } }} onBlur={() => v.trim() && add()} placeholder="+ tag" maxLength={30} disabled={busy}
          className="w-20 rounded-full border border-dashed border-line bg-transparent px-2 py-0.5 text-xs focus:w-32 focus:border-navy/40 focus:outline-none" />
      </label>
    </div>
  );
}

// P-04 how it ended, and what went wrong (for patterns across experiments).
function Outcome({ e, values, busy, onSave }) {
  const fails = arr(e.failure_types);
  return (
    <div className="mt-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="label-mono text-faint">Outcome</span>
        <div role="radiogroup" aria-label="Outcome" className="inline-flex rounded-lg bg-paper p-0.5 ring-1 ring-inset ring-line">
          {[['', 'Not yet'], ...values.experiment_outcome.map((o) => [o, label(o)])].map(([o, t]) => (
            <button key={o || 'none'} type="button" role="radio" aria-checked={(e.outcome ?? '') === o} disabled={busy} onClick={() => (e.outcome ?? '') !== o && onSave({ outcome: o || null }, `Outcome: ${t.toLowerCase()}.`)}
              className={`whitespace-nowrap rounded-md px-2.5 py-0.5 text-xs font-semibold ${(e.outcome ?? '') === o ? (o === 'refuted' ? 'bg-critical text-paper' : o === 'confirmed' ? 'bg-ok text-paper' : 'bg-navy text-paper') : 'text-muted hover:text-ink'}`}>{t}</button>
          ))}
        </div>
      </div>
      <details className="text-sm" open={fails.length > 0}>
        <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">What went wrong{fails.length ? ` · ${fails.length}` : ''}</summary>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Failure types">
          {values.failure_type.map((f) => { const on = fails.includes(f); return (
            <button key={f} type="button" aria-pressed={on} disabled={busy} onClick={() => onSave({ failure_types: on ? fails.filter((x) => x !== f) : [...fails, f] }, 'Failure types saved.')}
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${on ? 'bg-critical/10 text-critical ring-critical/40' : 'text-muted ring-line hover:text-ink'}`}>{label(f)}</button>); })}
        </div>
      </details>
    </div>
  );
}

// P-03 gaps found while answering this question, and a shortcut to log one.
function QuestionGaps({ e, records }) {
  const gaps = (records.gap ?? []).filter((g) => g.question === e.slug);
  const source = arr(e.topic)[0] ?? '';
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
      {gaps.length ? <span>Gaps it exposed: {gaps.map((g, i) => <span key={g.slug}>{i ? ', ' : ''}<a href="#/gaps" className="font-semibold text-navy hover:underline">{g.missing}</a>{g.status === 'closed' ? ' (closed)' : ''}</span>)}</span> : <span>No gaps logged from this question yet.</span>}
      <a href={`#/gaps/new/${source}/${e.slug}`} className="font-semibold text-navy hover:underline">Log a gap from it →</a>
    </p>
  );
}
