import { useEffect, useRef, useState } from 'react';
import { toast } from '../components/Toaster.jsx';
import { Badge, Empty, label } from '../components/ui.jsx';
import Modal from '../components/Modal.jsx';
import Thumbnail from '../components/Thumbnail.jsx';
import { Md } from '../lib/md.jsx';
import { arr } from '../lib/format.js';
import { createExperiment, updateExperiment, useWritable } from '../lib/api.js';
import { markSvg } from '../../../brand/mark.mjs';

// Practical project tracker (#7) and AI experiment tracker (#8): the same record type, split by `kind`.
// Interactive: steps can be marked done, the experiment loop can be explored and filled in, and new
// experiments created. Under `npm run dev` every change is written to records/experiments/.
const MARK = markSvg({ id: 'lab' });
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

  return (
    <>
      {/* Hero with the brand mark */}
      <header className="grid-paper relative mb-8 overflow-hidden rounded-3xl bg-abyss px-6 py-9 text-paper shadow-lift md:px-10">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-96 w-96 rounded-full bg-[radial-gradient(closest-side,rgb(30_58_138_/_0.60),transparent)]" />
        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="max-w-3xl">
            <p className="label-mono flex flex-wrap items-center gap-3 text-electric">{c.eyebrow}
              <a href={`#/${c.other[0]}`} className="rounded-full px-2.5 py-0.5 text-paper/75 ring-1 ring-inset ring-white/20 hover:bg-white/10 hover:text-paper">{c.other[1]} →</a></p>
            <h1 className="mt-3 font-display text-[clamp(2rem,7.5vw,3.25rem)] font-[650] leading-none tracking-[-0.03em]">{c.title}<span className="text-electric">.</span></h1>
            <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-paper/75">{c.intro}</p>
            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
              {[[list.length, kind === 'project' ? 'Projects' : 'Experiments'], [list.filter((e) => e.status === 'running').length, 'Running'], ...(allSteps.length ? [[`${doneSteps}/${allSteps.length}`, 'Steps done']] : []), [list.filter((e) => e.status === 'done').length, 'Done']].map(([n, k]) => (
                <div key={k} className="flex flex-col-reverse"><dt className="label-mono mt-1 text-[0.625rem] text-paper/60">{k}</dt><dd className="font-display text-3xl font-[650] leading-none tabular-nums">{n}</dd></div>
              ))}
            </dl>
            <button type="button" onClick={() => setCreating(true)} className="mt-7 inline-flex items-center gap-2 rounded-xl bg-electric px-4 py-2.5 text-sm font-semibold text-ink shadow-card hover:bg-electric/90">
              <span aria-hidden="true">+</span> New {c.noun}
            </button>
          </div>
          <LiveMark />
        </div>
      </header>

      {list.length ? (
        <div className="space-y-8">{list.map((e) => <ExperimentCard key={e.slug} e={e} records={records} writable={writable} say={say} />)}</div>
      ) : (
        <Empty title={`No ${c.noun}s yet`} icon="◇">Start one with <button type="button" onClick={() => setCreating(true)} className="font-semibold text-navy underline">New {c.noun}</button>.</Empty>
      )}

      {creating && <NewExperiment kind={kind} records={records} writable={writable} onClose={() => setCreating(false)} onDone={(m) => { setCreating(false); say(m); }} />}
    </>
  );
}

// The CLOVERT mark with a live radar sweep behind it.
function LiveMark() {
  return (
    <div aria-hidden="true" className="relative mx-auto h-52 w-52 sm:h-60 sm:w-60">
      <div className="absolute inset-0 rounded-full ring-1 ring-white/10" />
      <div className="absolute inset-[12%] rounded-full ring-1 ring-white/10" />
      <div className="sweep-beam absolute inset-0 animate-sweep rounded-full" style={{ background: 'conic-gradient(from 0deg, transparent 0deg 300deg, rgb(251 191 36 / 0.05) 310deg, rgb(251 191 36 / 0.35) 360deg)' }} />
      <span className="absolute inset-[22%] block drop-shadow-[0_18px_40px_rgb(251_191_36_/_0.2)] [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: MARK }} />
      <span className="ping absolute right-[18%] top-[30%] h-3 w-3 rounded-full bg-electric" />
    </div>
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

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
      <header className="border-b border-line p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex flex-wrap gap-2"><Badge tone="navy">{label(e.kind)}</Badge>{topics.length > 0 && <Badge>{topics.length} topics</Badge>}</p>
          <div role="radiogroup" aria-label="Status" className="inline-flex rounded-xl bg-paper p-1 ring-1 ring-inset ring-line">
            {['planned', 'running', 'done'].map((s) => (
              <button key={s} type="button" role="radio" aria-checked={e.status === s} disabled={busy}
                onClick={() => e.status !== s && save({ status: s }, `Status set to ${s}.`)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors ${e.status === s ? (s === 'done' ? 'bg-ok text-paper' : s === 'running' ? 'bg-electric text-ink' : 'bg-navy text-paper') : 'text-muted hover:text-ink'}`}>{s}</button>
            ))}
          </div>
        </div>
        <h2 className="mt-4 max-w-4xl font-display text-2xl font-[600] leading-snug tracking-tight md:text-[1.75rem]">{e.question}</h2>
        {error && <p role="alert" className="mt-3 rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</p>}
      </header>

      {steps.length > 0 && <Stepper steps={steps} done={done} next={nextStep} busy={busy}
        onToggle={(n) => save({ steps_done: done.has(n) ? [...done].filter((x) => x !== n) : [...done, n] }, done.has(n) ? `Step ${n} marked not done.` : `Step ${n} done.`)} />}

      <LoopExplorer e={e} records={records} busy={busy} onSave={(k, v) => save({ [k]: v }, `${label(k)} saved.`)} />

      {topics.length > 0 && (
        <div className="border-t border-line px-6 py-5 md:px-8">
          <p className="label-mono text-faint">Topics it trains</p>
          <p className="mt-2 flex flex-wrap gap-1.5">{topics.map((t) => <a key={t.slug} href={`#/topics/${t.slug}`} className="inline-flex transition-transform hover:-translate-y-0.5"><Badge tone="navy">{t.name}</Badge></a>)}</p>
        </div>
      )}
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

// A track of steps: click (or use the arrow keys) to inspect a step, then mark it done.
function Stepper({ steps, done, next, busy, onToggle }) {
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
          <p className="label-mono text-electric">Step {s.n} · week {s.week}{done.has(s.n) ? ' · done' : ''}</p>
          <p className="mt-1 font-display text-xl font-[650]">{s.action}</p>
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
            {e[k] ? <p className="mt-2 text-[0.9375rem] leading-relaxed">{e[k]}</p> : <p className="mt-2 text-sm italic text-faint">Not recorded yet.</p>}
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
