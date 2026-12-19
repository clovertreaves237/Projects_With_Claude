import { useState } from 'react';
import { PageHeader, CountTabs, Empty, Stat, Field, Badge } from '../components/ui.jsx';
import Modal from '../components/Modal.jsx';
import { toast } from '../components/Toaster.jsx';
import { fmtDate } from '../lib/format.js';
import { updateUpdate, useWritable, yamlPatch } from '../lib/api.js';

// Technology update evaluation (WS-01 #11). Each triaged update carries exactly one maturity label (IR-04);
// the ladder shows how far from "usable in production" each one is.
// Data: records/radar/*.md, written when a feed item is kept (Intelligence feed → Keep, or npm run triage).
// An update's maturity changes here (detail panel) as the feature moves through its lifecycle.
export default function Evaluations({ records, reload }) {
  const V = records.values;
  const writable = useWritable();
  const updates = records.update ?? [];
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(null);
  const list = updates.filter((u) => cat === 'all' || u.category === cat);
  const catCounts = Object.fromEntries([['all', updates.length], ...V.category.map((c) => [c, updates.filter((u) => u.category === c).length])]);
  const usableFrom = V.maturity.indexOf('stable');
  const usable = updates.filter((u) => V.maturity.indexOf(u.maturity) >= usableFrom).length;
  const u = open && updates.find((x) => x.slug === open);

  return (
    <>
      <PageHeader eyebrow="Radar · Section 11" title="Update evaluations"
        aside={<><Stat n={updates.length} k="Evaluated" /><Stat n={updates.length - usable} k="Not yet usable" /><Stat n={usable} k="Safe to teach" tone={usable ? 'navy' : 'ink'} /></>}>
        Triaged updates, placed on the maturity ladder. Teach a feature as usable only from <span className="font-semibold">Available in a stable release</span> onward, and always say which browsers support it.
      </PageHeader>

      <p className="mb-5 rounded-xl border border-line bg-white px-4 py-3 text-sm text-muted shadow-card">
        <span className="font-semibold text-ink">Where the numbers come from:</span> every update you <a href="#/radar" className="font-semibold text-navy hover:underline">keep in the Intelligence feed</a> becomes a record in <code className="font-mono text-xs">records/radar/</code> with one maturity label, and lands in that column below. Click an update to move it when the feature matures.
      </p>

      {updates.length > 0 && <div className="mb-5"><CountTabs labelText="Category" options={['all', ...V.category.filter((c) => catCounts[c])]} value={cat} onChange={setCat} counts={catCounts} render={(c) => (c === 'all' ? 'All' : <span title={V.category_names[c]}>{c}</span>)} /></div>}

      <section aria-label="Maturity ladder">
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {V.maturity.map((m, i) => {
            const here = list.filter((x) => x.maturity === m);
            const ok = i >= usableFrom;
            return (
              <li key={m} className="flex min-w-0 flex-col">
                <div className={`flex items-start justify-between gap-3 rounded-xl px-3 pb-3 pt-2.5 ${ok ? 'bg-navy text-paper' : 'bg-navy-50 text-navy'}`}>
                  <span className="min-w-0">
                    <span className={`font-mono text-[0.625rem] ${ok ? 'text-electric' : 'text-faint'}`}>{String(i + 1).padStart(2, '0')}</span>
                    <span className="mt-0.5 block text-[0.8125rem] font-semibold leading-tight">{V.maturity_names[m]}</span>
                  </span>
                  <span className="font-display text-card font-[650] tabular-nums">{here.length}</span>
                </div>
                <ul className="mt-2 grow space-y-2">
                  {here.map((x) => (
                    <li key={x.slug}>
                      <button type="button" onClick={() => setOpen(x.slug)} aria-haspopup="dialog" className="card-click w-full rounded-xl border border-line bg-white p-3 text-left shadow-card">
                        <span className="flex items-center justify-between gap-2 text-[0.6875rem] text-faint">
                          <span className="whitespace-nowrap font-mono">{x.category} · {fmtDate(x.date, { day: 'numeric', month: 'short' })}</span>
                          <span role="img" aria-label={`Relevance ${x.relevance} of 3`} className="flex gap-1">{[1, 2, 3].map((n) => <span key={n} className={`h-1.5 w-1.5 rounded-full ${n <= (x.relevance ?? 0) ? 'bg-electric-600' : 'bg-line'}`} />)}</span>
                        </span>
                        <span className="mt-1 line-clamp-2 text-[0.8125rem] font-medium leading-snug text-ink">{x.title}</span>
                      </button>
                    </li>
                  ))}
                  {!here.length && <li aria-hidden="true" className="h-12 rounded-xl border border-dashed border-line" />}
                </ul>
              </li>
            );
          })}
        </ol>
      </section>
      <p className="mt-2 flex items-center gap-2 text-xs text-muted"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-navy" />Dark columns: safe to teach as usable, with support data.</p>

      {!updates.length && (
        <div className="mt-6">
          <Empty title="No evaluated updates yet" icon="◔">
            <p>Every column reads 0 because nothing has been kept yet. In the <a href="#/radar" className="font-semibold text-navy underline underline-offset-2">Intelligence feed</a>, choose <b>Keep</b> on an item, give it one maturity label, and it appears here. Aim for at most 5 a week.</p>
          </Empty>
        </div>
      )}

      {u && <UpdateDialog u={u} V={V} writable={writable} onClose={() => setOpen(null)} onDone={(m) => { setOpen(null); toast(m); reload?.(); }} />}
    </>
  );
}

function UpdateDialog({ u, V, writable, onClose, onDone }) {
  const [maturity, setMaturity] = useState(u.maturity);
  const [relevance, setRelevance] = useState(Number(u.relevance ?? 2));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [yaml, setYaml] = useState(null);
  const changed = maturity !== u.maturity || relevance !== Number(u.relevance);
  const save = async () => {
    const patch = { maturity, relevance };
    if (!writable) { setYaml(yamlPatch(patch)); return; }
    setBusy(true); setError(null);
    try { await updateUpdate(u.slug, patch); onDone(`${u.title}: now ${V.maturity_names[maturity]}.`); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <Modal side eyebrow={`${u.category} · ${V.category_names[u.category] ?? ''}`} title={u.title} onClose={onClose}
      footer={<><a href={u.source_url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-navy hover:underline">Original source ↗<span className="sr-only"> (opens in a new tab)</span></a>
        <button type="button" disabled={!changed || busy} onClick={save} className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900 disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button></>}>
      <fieldset>
        <legend className="text-sm font-medium">Maturity <span className="font-normal text-muted">· exactly one, from the original source</span></legend>
        <div className="mt-2 grid grid-cols-1 gap-1.5">{V.maturity.map((m, i) => (
          <label key={m} className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm ring-1 ring-inset ${maturity === m ? 'bg-navy text-paper ring-navy' : 'ring-line hover:ring-navy/30'}`}>
            <input type="radio" name="maturity" value={m} checked={maturity === m} onChange={() => setMaturity(m)} className="sr-only" />
            <span className={`font-mono text-xs ${maturity === m ? 'text-electric' : 'text-faint'}`}>{String(i + 1).padStart(2, '0')}</span>{V.maturity_names[m]}
            {m === u.maturity && <span className="ml-auto text-xs opacity-70">current</span>}
          </label>
        ))}</div>
      </fieldset>
      <fieldset className="mt-5">
        <legend className="text-sm font-medium">Relevance</legend>
        <div className="mt-2 grid grid-cols-3 gap-1">{[[1, 'Low'], [2, 'Medium'], [3, 'High']].map(([n, t]) => (
          <label key={n} className={`cursor-pointer rounded-xl px-2 py-2 text-center text-sm ring-1 ring-inset ${relevance === n ? 'bg-navy-50 font-semibold text-navy ring-navy/40' : 'ring-line'}`}>
            <input type="radio" name="relevance" value={n} checked={relevance === n} onChange={() => setRelevance(n)} className="sr-only" />{t}
          </label>
        ))}</div>
      </fieldset>
      <dl className="mt-5 space-y-4">
        <Field name="Source">{u.source}</Field>
        <Field name="Kept on">{fmtDate(u.date)}</Field>
        <Field name="Content opportunity">{u.content_opportunity}</Field>
        <Field name="Topics">{(u.topics ?? []).length ? <span className="flex flex-wrap gap-1.5">{u.topics.map((t) => <a key={t} href={`#/topics/${t}`}><Badge tone="navy">{t}</Badge></a>)}</span> : null}</Field>
        <Field name="Record"><code className="font-mono text-xs">{u.file}</code></Field>
      </dl>
      {yaml && <div className="mt-4 rounded-xl bg-paper p-3 text-sm"><p className="text-muted">Static build: paste this into {u.file}, then run <code className="font-mono">npm run data</code>.</p><pre className="mt-2 font-mono text-xs">{yaml}</pre></div>}
      {error && <p role="alert" className="mt-4 rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</p>}
    </Modal>
  );
}
