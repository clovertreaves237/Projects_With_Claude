import { useEffect, useRef, useState } from 'react';
import { toast } from '../components/Toaster.jsx';
import { createPortal } from 'react-dom';
import { PageHeader, Badge, Chips, Empty, label, Stat, SectionLabel } from '../components/ui.jsx';
import { fmtDate } from '../lib/format.js';
import { createGap, updateGap, useWritable, gapMarkdown, gapSlug, download } from '../lib/api.js';

// Knowledge gap register (WS-01 #9). Critical gaps block publishing of their own topic only (BR-04);
// a gap closes only with closing evidence (KG-05). Gaps can be logged, edited and closed here:
// under `npm run dev` they are written to records/gaps/; in the static build they download as .md.
const TYPE_HINT = {
  conceptual: "I can't explain why it works",
  implementation: "I can't build it on my own yet",
  engineering: 'It works, but not robustly (a11y, responsive, performance)',
  verification: "I didn't test or measure it",
  communication: "I couldn't explain it clearly on camera",
  production: 'Recording, editing or audio problem',
};

// Closing target, counted from date_opened: a critical gap blocks publishing, so it gets a week;
// any other gap gets one two-week cycle. Derived here, not stored. The numbers are a setting: gap_target_days in
// schema/values.yaml (P-06); these are the defaults when it is missing.
export const TARGET_DAYS = { critical: 7, default: 14 };
const DAY = 86_400_000;
const dayOf = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export function gapAge(g, now = new Date()) {
  if (!g.date_opened) return null;
  const opened = dayOf(g.date_opened);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = TARGET_DAYS[g.severity] ?? TARGET_DAYS.default;
  const due = new Date(opened.getTime() + target * DAY);
  if (g.status === 'closed') return { closed: true, took: g.date_closed ? Math.max(0, Math.round((dayOf(g.date_closed) - opened) / DAY)) : null, target };
  const age = Math.max(0, Math.round((today - opened) / DAY));
  return { age, target, due, left: target - age, overdue: age > target };
}

function Ageing({ g }) {
  const a = gapAge(g);
  if (!a) return null;
  if (a.closed) return <p className="text-xs text-ok">{a.took === null ? 'Closed' : `Closed in ${a.took} day${a.took === 1 ? '' : 's'}`}{a.took !== null && a.took <= a.target ? ', within the target' : ''}</p>;
  const pct = Math.min(100, (a.age / a.target) * 100);
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className={a.overdue ? 'font-semibold text-critical' : 'text-muted'}>Open {a.age} day{a.age === 1 ? '' : 's'}</span>
        <span className={`whitespace-nowrap ${a.overdue ? 'font-semibold text-critical' : a.left <= 2 ? 'text-electric-600' : 'text-faint'}`}>
          {a.overdue ? `${-a.left} day${a.left === -1 ? '' : 's'} past target` : a.left === 0 ? 'Target is today' : `Close by ${fmtDate(a.due, { day: 'numeric', month: 'short' })} · ${a.left} left`}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={a.target} aria-valuenow={Math.min(a.age, a.target)} aria-label={`Gap age against its ${a.target}-day closing target`}>
        <div className={`h-full rounded-full ${a.overdue ? 'bg-critical' : a.left <= 2 ? 'bg-electric' : 'bg-navy'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function Gaps({ records, param, reload }) {
  Object.assign(TARGET_DAYS, records.values?.gap_target_days ?? {});
  const V = records.values;
  const writable = useWritable();
  const [show, setShow] = useState('open');
  const [dialog, setDialog] = useState(() => (param?.startsWith('new') ? { mode: 'new', source: param.split('/')[1] ?? '', question: param.split('/')[2] ?? '' } : null));
  const setFlash = (m) => m && toast(m);
  const all = records.gap ?? [];
  const topics = new Map((records.topic ?? []).map((t) => [t.slug, t]));
  const videos = new Map((records.video ?? []).map((v) => [v.slug, v]));
  const gaps = all.filter((g) => show === 'all' || g.status === show)
    .sort((a, b) => (a.severity === 'critical' ? -1 : 1) - (b.severity === 'critical' ? -1 : 1) || String(b.date_opened).localeCompare(String(a.date_opened)));
  const counts = { open: all.filter((g) => g.status === 'open').length, closed: all.filter((g) => g.status === 'closed').length, all: all.length };
  const byType = Object.fromEntries(V.gap_type.map((t) => [t, all.filter((g) => g.gap_type === t && g.status === 'open').length]));
  const overdue = all.filter((g) => gapAge(g)?.overdue).length;

  const close = () => { setDialog(null); if (param) window.history.replaceState(null, '', '#/gaps'); };
  const done = (msg) => { close(); setFlash(msg); reload?.(); setTimeout(() => setFlash(null), 5000); };

  return (
    <>
      <PageHeader eyebrow="Build · Section 09" title="Gap register"
        aside={<>
          <Stat n={counts.open} k="Open" />
          <Stat n={all.filter((g) => g.status === 'open' && g.severity === 'critical').length} k="Critical" tone={all.some((g) => g.status === 'open' && g.severity === 'critical') ? 'critical' : 'ink'} />
          <Stat n={overdue} k="Past target" tone={overdue ? 'critical' : 'ink'} />
          <Stat n={counts.closed} k="Closed" />
          <button type="button" onClick={() => setDialog({ mode: 'new', source: '' })}
            className="inline-flex items-center gap-2 self-center whitespace-nowrap rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-paper shadow-card hover:bg-navy-900">
            <span aria-hidden="true" className="text-electric">+</span> Log a gap</button>
        </>}>
        What you can't do yet, written down. Log gaps after every exercise and video. A critical gap blocks publishing of its own topic only, and a gap closes only when its closing evidence is recorded.
      </PageHeader>

      <section aria-labelledby="bytype-h" className="mb-6">
        <SectionLabel id="bytype-h" aside={`Open gaps only · targets: critical ${TARGET_DAYS.critical} days, others ${TARGET_DAYS.default}`}>Open gaps by type</SectionLabel>
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-card sm:grid-cols-3 lg:grid-cols-6">
          {V.gap_type.map((t) => (
            <li key={t} className="bg-white p-4" title={TYPE_HINT[t]}>
              <p className={`font-display text-stat font-[650] tabular-nums ${byType[t] ? 'text-navy' : 'text-faint'}`}>{byType[t]}</p>
              <p className="label-mono mt-2 truncate text-faint">{t}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted">{TYPE_HINT[t]}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="mb-4"><Chips labelText="Filter gaps" options={['open', 'closed', 'all']} value={show} onChange={setShow} counts={counts} /></div>

      {gaps.length ? (
        <ul className="space-y-3">
          {gaps.map((g) => {
            const crit = g.severity === 'critical' && g.status === 'open';
            const src = topics.get(g.source) ?? videos.get(g.source);
            return (
              <li key={g.slug} className={`rounded-2xl border bg-white p-5 shadow-card ${crit ? 'border-critical/40 border-l-4 border-l-critical' : 'border-line'}`}>
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
                  <div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={crit ? 'critical' : 'muted'} dot>{g.severity}</Badge><Badge>{label(g.gap_type)}</Badge>
                      <Badge tone={g.status === 'closed' ? 'ok' : 'muted'}>{g.status}</Badge>
                    </div>
                    <p className="mt-2 font-display text-card font-[650]">{g.missing}</p>
                    {g.why_it_matters && <p className="mt-1 text-sm text-muted">{g.why_it_matters}</p>}
                    <p className="mt-2 text-xs text-faint">From <a href={topics.has(g.source) ? `#/topics/${g.source}` : '#/pipeline'} className="text-navy underline decoration-navy/30 underline-offset-2 hover:decoration-navy">{src?.name ?? src?.title ?? g.source}</a>{g.question && (() => { const ex = (records.experiment ?? []).find((x) => x.slug === g.question); return ex ? <> · question: <a href={`#/${ex.kind === 'project' ? 'projects' : 'ai-lab'}`} className="text-navy underline decoration-navy/30 underline-offset-2 hover:decoration-navy">{ex.question}</a></> : null; })()}{g.date_opened ? ` · opened ${fmtDate(g.date_opened)}` : ''}{g.date_closed ? ` · closed ${fmtDate(g.date_closed)}` : ''}</p>
                  </div>
                  <div><p className="label-mono text-faint">Corrective exercise</p><p className="mt-1 text-sm">{g.corrective_exercise || <span className="italic text-faint">Add one when you edit the gap</span>}</p></div>
                  <div><p className="label-mono text-faint">Evidence to close</p><p className={`mt-1 text-sm ${g.closing_evidence ? '' : 'italic text-faint'}`}>{g.closing_evidence || 'Recorded when the gap closes'}</p></div>
                </div>
                <div className="mt-4 grid grid-cols-1 items-center gap-3 border-t border-line pt-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <Ageing g={g} />
                  <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setDialog({ mode: 'edit', gap: g })} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-navy ring-1 ring-inset ring-line hover:ring-navy/40">Edit</button>
                  {g.status === 'open'
                    ? <button type="button" onClick={() => setDialog({ mode: 'close', gap: g })} className="rounded-lg bg-ok px-3 py-1.5 text-sm font-semibold text-paper hover:bg-ok/90">Close with evidence</button>
                    : <button type="button" onClick={() => setDialog({ mode: 'reopen', gap: g })} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-muted ring-1 ring-inset ring-line hover:text-ink">Reopen</button>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title={show === 'closed' ? 'No closed gaps yet' : 'No gaps logged yet'} icon="◫">
          {show === 'closed' ? 'Closed gaps, with the evidence that closed them, collect here.' : <>Watching private video #1 back is the first big source of gaps. <button type="button" onClick={() => setDialog({ mode: 'new', source: '' })} className="font-semibold text-navy underline underline-offset-2">Log one now</button>; mark it critical only if it would make a video wrong.</>}
        </Empty>
      )}

      {/* Portal: the page wrapper animates (transform), which would trap a fixed overlay inside it. */}
      {dialog && createPortal(<GapDialog dialog={dialog} records={records} writable={writable} onClose={close} onDone={done} />, document.body)}
    </>
  );
}

function GapDialog({ dialog, records, writable, onClose, onDone }) {
  const V = records.values;
  const g = dialog.gap ?? {};
  const [form, setForm] = useState(() => ({
    source: g.source ?? dialog.source ?? '', gap_type: g.gap_type ?? '', severity: g.severity ?? 'improvement',
    missing: g.missing ?? '', why_it_matters: g.why_it_matters ?? '', resource: g.resource ?? '',
    corrective_exercise: g.corrective_exercise ?? '', next_level: g.next_level ?? '', closing_evidence: g.closing_evidence ?? '',
    question: g.question ?? dialog.question ?? '',
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(null); // static build: the downloaded file name
  const box = useRef(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const mode = dialog.mode;
  const title = { new: 'Log a gap', edit: 'Edit gap', close: 'Close gap', reopen: 'Reopen gap' }[mode];

  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.activeElement;
    box.current?.querySelector('select, textarea, input, button[type="submit"]')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    const payload = mode === 'close' ? { status: 'closed', closing_evidence: form.closing_evidence }
      : mode === 'reopen' ? { status: 'open' }
      : form;
    if (mode === 'close' && !form.closing_evidence.trim()) return setError('Describe the evidence that closes this gap: a commit, a recording, a measurement.');
    if (mode === 'new' && (!form.source || !form.gap_type || !form.missing.trim())) return setError('Source, type and what is missing are required.');
    if (writable) {
      setBusy(true);
      try {
        if (mode === 'new') { const r = await createGap(payload); onDone(`Gap saved to records/gaps/${r.slug}.md`); }
        else { await updateGap(g.slug, payload); onDone(mode === 'close' ? 'Gap closed with evidence.' : mode === 'reopen' ? 'Gap reopened.' : 'Gap updated.'); }
      } catch (err) { setError(err.message); } finally { setBusy(false); }
    } else {
      const merged = { ...g, ...form, ...payload, status: payload.status ?? g.status ?? 'open' };
      const name = `${g.slug ?? gapSlug(merged)}.md`;
      download(name, gapMarkdown(merged));
      setSaved(name);
    }
  };

  const grouped = V.domain.map((d) => [d, (records.topic ?? []).filter((t) => t.domain === d)]);
  const field = 'mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-card focus:border-navy/40 focus:outline-none';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-abyss/75  sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="gap-dialog-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white shadow-lift animate-rise sm:rounded-3xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-6 py-4">
          <div>
            <p className="label-mono text-navy">Gap register</p>
            <h2 id="gap-dialog-title" className="font-display text-xl font-[650]">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-paper hover:text-ink">✕</button>
        </div>

        {saved ? (
          <div className="space-y-3 p-6 text-sm">
            <p className="font-semibold text-ok">Downloaded {saved}.</p>
            <p className="text-muted">This is the static build, which can't write files. Move the file into <code className="font-mono">records/gaps/</code>, then run <code className="font-mono">npm run data</code>. Under <code className="font-mono">npm run dev</code>, gaps are saved directly.</p>
            <button type="button" onClick={onClose} className="rounded-xl bg-navy px-4 py-2 font-semibold text-paper">Done</button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5 p-6" noValidate>
            {(mode === 'close' || mode === 'reopen') && <p className="rounded-xl bg-paper p-3 text-sm"><span className="label-mono block text-faint">Gap</span>{g.missing}</p>}

            {(mode === 'new' || mode === 'edit') && <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">Exposed by <span className="text-critical" aria-hidden="true">*</span>
                  <select value={form.source} onChange={set('source')} required className={field}>
                    <option value="">Choose a topic or video…</option>
                    {grouped.map(([d, list]) => list.length ? <optgroup key={d} label={`${d} ${V.domain_names[d]}`}>{list.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</optgroup> : null)}
                    <optgroup label="Videos">{(records.video ?? []).map((v) => <option key={v.slug} value={v.slug}>{v.title}</option>)}</optgroup>
                  </select>
                </label>
                <fieldset>
                  <legend className="text-sm font-medium">Severity</legend>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    {V.gap_severity.map((s) => (
                      <label key={s} className={`cursor-pointer rounded-xl px-3 py-2 text-sm ring-1 ring-inset ${form.severity === s ? (s === 'critical' ? 'bg-critical/8 text-critical ring-critical/40' : 'bg-navy-50 text-navy ring-navy/40') : 'ring-line'}`}>
                        <input type="radio" name="severity" value={s} checked={form.severity === s} onChange={set('severity')} className="sr-only" />
                        <span className="font-semibold">{label(s)}</span>
                        <span className="block text-[0.6875rem] text-muted">{s === 'critical' ? 'Would make a video wrong' : 'Worth fixing, not blocking'}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>

              {(records.experiment ?? []).length > 0 && (
                <label className="block text-sm font-medium">Found while answering a question <span className="font-normal text-faint">(optional)</span>
                  <select value={form.question} onChange={set('question')} className={field}>
                    <option value="">No experiment</option>
                    {(records.experiment ?? []).map((x) => <option key={x.slug} value={x.slug}>{x.question}</option>)}
                  </select>
                </label>
              )}
              <fieldset>
                <legend className="text-sm font-medium">Type <span className="text-critical" aria-hidden="true">*</span></legend>
                <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {V.gap_type.map((t) => (
                    <label key={t} className={`cursor-pointer rounded-xl px-3 py-2 text-sm ring-1 ring-inset ${form.gap_type === t ? 'bg-navy text-paper ring-navy' : 'ring-line hover:ring-navy/30'}`}>
                      <input type="radio" name="gap_type" value={t} checked={form.gap_type === t} onChange={set('gap_type')} className="sr-only" />
                      <span className="font-semibold">{label(t)}</span>
                      <span className={`block text-[0.6875rem] leading-snug ${form.gap_type === t ? 'text-paper/75' : 'text-muted'}`}>{TYPE_HINT[t]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="block text-sm font-medium">What's missing <span className="text-critical" aria-hidden="true">*</span>
                <textarea value={form.missing} onChange={set('missing')} required rows={2} placeholder="e.g. I can't explain why min-width: 0 fixes the overflowing grid item" className={field} />
              </label>
              <label className="block text-sm font-medium">Why it matters
                <textarea value={form.why_it_matters} onChange={set('why_it_matters')} rows={2} placeholder="What goes wrong in a video or a build if this stays open" className={field} />
              </label>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">Corrective exercise
                  <textarea value={form.corrective_exercise} onChange={set('corrective_exercise')} rows={2} placeholder="A small, specific exercise" className={field} />
                </label>
                <label className="block text-sm font-medium">Resource
                  <textarea value={form.resource} onChange={set('resource')} rows={2} placeholder="A resource slug or link" className={field} />
                </label>
              </div>
              <label className="block text-sm font-medium">Next level it unlocks
                <input value={form.next_level} onChange={set('next_level')} placeholder="e.g. Grid L3" className={field} />
              </label>
            </>}

            {(mode === 'close' || (mode === 'edit' && g.status === 'closed')) && (
              <label className="block text-sm font-medium">Closing evidence <span className="text-critical" aria-hidden="true">*</span>
                <textarea value={form.closing_evidence} onChange={set('closing_evidence')} rows={3} placeholder="Commit, CodePen, recording or measurement that shows the gap is closed" className={field} />
                <span className="mt-1 block text-xs font-normal text-muted">Required: a gap closes only with evidence (KG-05).</span>
              </label>
            )}
            {mode === 'reopen' && <p className="text-sm text-muted">The gap goes back to open. Its closing evidence is kept for reference.</p>}

            {error && <p role="alert" className="rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</p>}

            <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white px-6 py-4">
              <p className="text-xs text-faint">{writable === false ? 'Static build: saving downloads a .md file for records/gaps/.' : 'Saved to records/gaps/ as Markdown.'}</p>
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted hover:text-ink">Cancel</button>
                <button type="submit" disabled={busy} className={`rounded-xl px-4 py-2 text-sm font-semibold text-paper disabled:opacity-60 ${mode === 'close' ? 'bg-ok hover:bg-ok/90' : 'bg-navy hover:bg-navy-900'}`}>
                  {busy ? 'Saving…' : { new: 'Save gap', edit: 'Save changes', close: 'Close gap', reopen: 'Reopen' }[mode]}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
