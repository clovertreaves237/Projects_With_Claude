import { useMemo, useState } from 'react';
import { toast } from '../components/Toaster.jsx';
import { PageHeader, Panel, Badge, CountTabs, Search, Empty, ExtLink, Stat } from '../components/ui.jsx';
import { useProgress, logFeedMinutes } from '../lib/progress.js';
import { matches } from '../lib/search.js';
import { ago, initials } from '../lib/format.js';
import Modal from '../components/Modal.jsx';
import { WeeklyBars } from '../components/Charts.jsx';
import { triageItem, useWritable } from '../lib/api.js';

// Industry intelligence feed (WS-01 #10). Raw items from official feeds; nothing is a fact until triaged
// with a maturity label (IR-04, BR-05).
export default function Radar({ records, inbox, reload }) {
  const V = records.values;
  const writable = useWritable();
  const [keep, setKeep] = useState(null);
  const setFlash = (m) => m && toast(m);
  const [busy, setBusy] = useState(null);
  const say = (m) => { setFlash(m); reload?.(); setTimeout(() => setFlash(null), 5000); };
  const keptThisWeek = (records.update ?? []).filter((u) => (Date.now() - new Date(u.date).getTime()) / 86_400_000 < 7).length;
  const dismiss = async (i) => {
    if (!writable) return setFlash('Static build: run npm run triage, or npm run dev to triage here.');
    setBusy(i.id);
    try { await triageItem({ id: i.id, action: 'dismiss' }); say(`Dismissed: ${i.title}`); } catch (e) { toast(e.message, 'error'); } finally { setBusy(null); }
  };
  const [cat, setCat] = useState('all');
  const [state, setState] = useState('new');
  const [q, setQ] = useState('');

  const items = useMemo(() => inbox.items.filter((i) =>
    (state === 'all' || i.state === state) &&
    (cat === 'all' || i.categories?.includes(cat)) &&
    matches(`${i.title} ${i.sourceName} ${i.summary ?? ''}`, q)
  ).sort((a, b) => String(b.date).localeCompare(String(a.date))), [inbox, cat, state, q]);
  const pool = inbox.items.filter((i) => state === 'all' || i.state === state);
  const catCounts = Object.fromEntries([['all', pool.length], ...V.category.map((c) => [c, pool.filter((i) => i.categories?.includes(c)).length])]);
  const sources = Object.entries(inbox.sources ?? {});
  const failing = sources.filter(([, s]) => !s.ok);
  const { feed } = useProgress();
  const weekMinutes = minutesInWeek(feed, 0);

  return (
    <>
      <PageHeader eyebrow="Radar · Section 10" title="Intelligence feed"
        aside={<>
          <Stat n={inbox.items.filter((i) => i.state === 'new').length} k="Untriaged" />
          <Stat n={`${keptThisWeek}/5`} k="Kept this week" />
          <Stat n={`${weekMinutes}/${BUDGET}`} k="Minutes this week" tone={weekMinutes > BUDGET ? 'critical' : 'ink'} />
        </>}>
        News from official sources and newsletters, fetched by <code className="font-mono text-sm">npm run feeds</code>. Nothing here counts as fact until it's triaged with a maturity label. Experimental is not the same as established.
      </PageHeader>

      {/* Main column (filters + items) and a side column that stays in view while the list scrolls. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <div className="mb-4 space-y-4 rounded-2xl border border-line bg-white p-4 shadow-card md:p-5">
            <Search value={q} onChange={setQ} placeholder="Search titles, summaries and sources" labelText="Search the feed" count={items.length} />
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
              <CountTabs labelText="State" options={['new', 'triaged', 'dismissed', 'all']} value={state} onChange={setState}
                render={(s) => (s === 'new' ? 'Untriaged' : s[0].toUpperCase() + s.slice(1))}
                counts={Object.fromEntries([...['new', 'triaged', 'dismissed'].map((s) => [s, inbox.items.filter((i) => i.state === s).length]), ['all', inbox.items.length]])} />
              <CountTabs labelText="Category" options={['all', ...V.category.filter((c) => catCounts[c])]} value={cat} onChange={setCat} counts={catCounts}
                render={(c) => (c === 'all' ? 'All' : <span title={V.category_names[c]}>{c}</span>)} />
            </div>
          </div>
          <div className="mb-4 rounded-2xl border border-line bg-white p-4 shadow-card md:p-5">
            <WeeklyBars label={`Items fetched per week${cat !== 'all' ? ` · ${cat} only` : ''}`} unit="items" data={weekly(inbox.items.filter((i) => cat === 'all' || i.categories?.includes(cat)))} />
          </div>
          <p className="label-mono mb-3 flex flex-wrap justify-between gap-2 text-faint"><span>{items.length} item{items.length === 1 ? '' : 's'}</span><span className={keptThisWeek >= 5 ? 'text-electric-600' : ''}>{keptThisWeek}/5 kept this week</span></p>
          {items.length ? (
            <ul className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
              {items.map((i) => (
                <li key={i.id} className="cv-auto-sm group flex gap-4 border-b border-line p-4 last:border-0 hover:bg-paper/60 md:p-5">
                  <span aria-hidden="true" className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl font-mono text-xs font-semibold ${i.official ? 'bg-navy text-paper' : 'bg-navy-50 text-navy'}`}>{initials(i.sourceName)}</span>
                  <div className="min-w-0 grow">
                    {/* Meta row: source and date on the left with clear separation; labels on the right. */}
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                      <p className="flex min-w-0 items-center gap-2 text-xs text-muted">
                        <span className="truncate font-semibold text-ink">{i.sourceName}</span>
                        <span aria-hidden="true" className="text-faint">·</span>
                        <time dateTime={i.date ?? undefined} title={i.date ? new Date(i.date).toLocaleString() : undefined} className="whitespace-nowrap">{ago(i.date) || 'no date'}</time>
                      </p>
                      <p className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {i.official && <Badge tone="navy">official</Badge>}
                        {i.categories?.map((c) => <Badge key={c} title={V.category_names[c]}>{c}</Badge>)}
                        {i.state !== 'new' && <Badge tone={i.state === 'triaged' ? 'ok' : 'muted'}>{i.state}</Badge>}
                      </p>
                    </div>
                    <a href={i.link} target="_blank" rel="noreferrer" className="mt-2 block font-display text-card font-[600] text-ink group-hover:text-navy">{i.title}<span className="sr-only"> (opens in a new tab)</span></a>
                    {i.summary && <p className="measure mt-1 line-clamp-2 text-sm text-muted">{i.summary}</p>}
                    {i.state === 'new' && (
                      <p className="mt-3 flex gap-2">
                        <button type="button" onClick={() => setKeep(i)} className="rounded-lg bg-navy px-3 py-1 text-xs font-semibold text-paper hover:bg-navy-900">Keep<span className="sr-only"> {i.title}</span></button>
                        <button type="button" disabled={busy === i.id} onClick={() => dismiss(i)} className="rounded-lg px-3 py-1 text-xs font-semibold text-muted ring-1 ring-inset ring-line hover:text-ink disabled:opacity-50">Dismiss<span className="sr-only"> {i.title}</span></button>
                      </p>
                    )}
                    {i.state === 'triaged' && i.record && <p className="mt-2 text-xs"><a href="#/evaluations" className="font-semibold text-navy hover:underline">Kept as an update record →</a></p>}
                  </div>
                </li>
              ))}
            </ul>
          ) : <Empty title="Nothing in this view">Change the filters, or fetch fresh items with <code className="font-mono">npm run feeds</code> and rebuild with <code className="font-mono">npm run data</code>.</Empty>}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto scroll-quiet">
          <FeedTime feed={feed} weekMinutes={weekMinutes} />
          <Panel title={`Sunday routine · ≤ ${BUDGET} min`}>
            <ol className="space-y-2 text-sm">
              {[['npm run feeds', 'fetch every source'], ['Keep or dismiss', 'here, or npm run triage; keeping needs a maturity label'], ['Keep at most 5', 'link each to a topic, experiment or idea'], ['Manual checks', 'the sources below with no feed']].map(([a, b], n) => (
                <li key={a} className="flex gap-3"><span className="font-mono text-xs font-semibold text-navy">{n + 1}</span><span><span className="font-mono text-[0.8125rem] font-semibold">{a}</span><span className="block text-xs text-muted">{b}</span></span></li>
              ))}
            </ol>
          </Panel>
          <Panel title="Manual checks">
            <ul className="space-y-2 text-sm">{(inbox.manual ?? []).map((m) => (
              <li key={m.id} className="flex items-baseline justify-between gap-2"><ExtLink href={m.site}>{m.name}</ExtLink><span className="font-mono text-[0.6875rem] text-faint">{m.frequency}</span></li>
            ))}</ul>
          </Panel>
          <Panel title="Sources">
            <p className="flex items-center gap-2 text-sm"><span aria-hidden="true" className={`h-2 w-2 rounded-full ${failing.length ? 'bg-critical' : 'bg-ok'}`} />{sources.length - failing.length} of {sources.length} feeds OK</p>
            {failing.map(([id, s]) => <p key={id} className="mt-1 font-mono text-[0.6875rem] text-critical">{id}: {s.error}</p>)}
            <p className="mt-2 text-xs text-muted">Last fetch {inbox.updated ? ago(inbox.updated) : 'never'}</p>
          </Panel>
        </aside>
      </div>
      {keep && <KeepDialog item={keep} records={records} writable={writable} onClose={() => setKeep(null)} onDone={(m) => { setKeep(null); say(m); }} />}
    </>
  );
}

// Keep a feed item as an update record: exactly one maturity label (IR-04), from the original source (IR-05).
const TEST = ['It changes how I build in my current domains', 'It is stable, or close to stable', 'My audience would act on it this year'];
function KeepDialog({ item, records, writable, onClose, onDone }) {
  const V = records.values;
  const [f, setF] = useState({ category: item.categories?.[0] ?? V.category[0], maturity: '', relevance: 2, topics: [], experiment: '', content_opportunity: '', why: '' });
  const [test, setTest] = useState([false, false, false]);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const yes = test.filter(Boolean).length;
  const field = 'mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-card focus:border-navy/40 focus:outline-none';
  const submit = async (e) => {
    e.preventDefault();
    if (!f.maturity) return setError('Pick exactly one maturity label, from the original source.');
    if (!writable) return setError('Static build: run npm run triage, or npm run dev to triage here.');
    setBusy(true); setError(null);
    try { const r = await triageItem({ id: item.id, action: 'keep', ...f, relevance: Number(f.relevance) }); onDone(`Kept as records/radar/${r.slug}.md`); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <Modal eyebrow={`Radar triage · ${item.sourceName}`} title="Keep this update" onClose={onClose} wide
      footer={<>
        <span className={`text-xs ${yes >= 2 ? 'text-ok' : 'text-faint'}`}>Importance test: {yes}/3 yes{yes >= 2 ? ' · worth keeping' : ' · two yeses to keep'}</span>
        <span className="flex gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted hover:text-ink">Cancel</button>
          <button type="submit" form="keep-form" disabled={busy} className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900 disabled:opacity-60">{busy ? 'Saving…' : 'Keep'}</button>
        </span>
      </>}>
      <form id="keep-form" onSubmit={submit} className="space-y-5" noValidate>
        <div className="rounded-xl bg-paper p-4">
          <p className="font-display text-lg font-[650] leading-snug">{item.title}</p>
          {item.summary && <p className="mt-1 line-clamp-3 text-sm text-muted">{item.summary}</p>}
          <a href={item.link} target="_blank" rel="noreferrer" onClick={() => setOpened(true)} className="mt-2 inline-block text-sm font-semibold text-navy underline underline-offset-2">Open the original source<span className="sr-only"> (opens in a new tab)</span> ↗</a>
          {!opened && <span className="ml-2 text-xs text-electric-600">Read it before labelling (IR-05)</span>}
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Importance test</legend>
          <div className="mt-1 grid gap-1.5">{TEST.map((t, i) => (
            <label key={t} className="flex items-center gap-2.5 text-sm"><input type="checkbox" checked={test[i]} onChange={(e) => setTest((x) => x.map((v, j) => (j === i ? e.target.checked : v)))} className="h-4 w-4 accent-navy" />{t}</label>
          ))}</div>
        </fieldset>
        <fieldset>
          <legend className="text-sm font-medium">Maturity <span className="text-critical" aria-hidden="true">*</span> <span className="font-normal text-muted">· exactly one; experimental is not established</span></legend>
          <div className="mt-1 grid grid-cols-1 gap-1.5 sm:grid-cols-2">{V.maturity.map((m, i) => (
            <label key={m} className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1 ring-inset ${f.maturity === m ? 'bg-navy text-paper ring-navy' : 'ring-line hover:ring-navy/30'}`}>
              <input type="radio" name="maturity" value={m} checked={f.maturity === m} onChange={set('maturity')} className="sr-only" />
              <span className={`font-mono text-xs ${f.maturity === m ? 'text-electric' : 'text-faint'}`}>{i + 1}</span>{V.maturity_names[m]}
            </label>
          ))}</div>
        </fieldset>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Category
            <select value={f.category} onChange={set('category')} className={field}>{V.category.map((c) => <option key={c} value={c}>{c} · {V.category_names[c]}</option>)}</select>
          </label>
          <fieldset>
            <legend className="text-sm font-medium">Relevance</legend>
            <div className="mt-1 grid grid-cols-3 gap-1">{[[1, 'Low'], [2, 'Medium'], [3, 'High']].map(([n, t]) => (
              <label key={n} className={`cursor-pointer rounded-xl px-2 py-2 text-center text-sm ring-1 ring-inset ${Number(f.relevance) === n ? 'bg-navy-50 font-semibold text-navy ring-navy/40' : 'ring-line'}`}>
                <input type="radio" name="relevance" value={n} checked={Number(f.relevance) === n} onChange={set('relevance')} className="sr-only" />{t}
              </label>
            ))}</div>
          </fieldset>
        </div>
        <label className="block text-sm font-medium">Related topic
          <select value="" onChange={(e) => e.target.value && setF((x) => ({ ...x, topics: [...new Set([...x.topics, e.target.value])] }))} className={field}>
            <option value="">Add a topic…</option>
            {V.domain.map((d) => <optgroup key={d} label={`${d} ${V.domain_names[d]}`}>{(records.topic ?? []).filter((t) => t.domain === d).map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</optgroup>)}
          </select>
        </label>
        {f.topics.length > 0 && <p className="-mt-3 flex flex-wrap gap-1.5">{f.topics.map((s) => <button key={s} type="button" onClick={() => setF((x) => ({ ...x, topics: x.topics.filter((t) => t !== s) }))} className="rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-medium text-navy">{(records.topic ?? []).find((t) => t.slug === s)?.name ?? s} ✕<span className="sr-only"> remove</span></button>)}</p>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Practical experiment<input value={f.experiment} onChange={set('experiment')} placeholder="optional" className={field} /></label>
          <label className="block text-sm font-medium">Content opportunity<input value={f.content_opportunity} onChange={set('content_opportunity')} placeholder="e.g. DEVELOPER INSIGHTS short" className={field} /></label>
        </div>
        <label className="block text-sm font-medium">Why it matters<textarea value={f.why} onChange={set('why')} rows={2} className={field} /></label>
        {error && <p role="alert" className="rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</p>}
      </form>
    </Modal>
  );
}

// ---- Feed time: minutes logged per day in progress/plan.json (feed_minutes), never estimated. ----
const BUDGET = 45; // the weekly Radar routine, Sunday (ARCHITECTURE §6.3, IR-06)
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mondayBack = (k) => { const m = new Date(); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7) - k * 7); return m; };
function minutesInWeek(feed, k) {
  const a = mondayBack(k); let n = 0;
  for (let d = 0; d < 7; d++) { const x = new Date(a); x.setDate(x.getDate() + d); n += feed?.[isoDay(x)] ?? 0; }
  return n;
}

function FeedTime({ feed, weekMinutes }) {
  const [min, setMin] = useState('');
  const [day, setDay] = useState(() => isoDay(new Date()));
  const data = Array.from({ length: 8 }, (_, i) => { const k = 7 - i; const a = mondayBack(k); return { label: a.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), title: `week of ${a.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}`, n: minutesInWeek(feed, k) }; });
  const thisWeek = Array.from({ length: 7 }, (_, d) => { const x = mondayBack(0); x.setDate(x.getDate() + d); return [isoDay(x), x]; }).filter(([k]) => feed?.[k]);
  const left = BUDGET - weekMinutes;
  const submit = (e) => {
    e.preventDefault();
    const n = Math.round(Number(min));
    if (!n || n < 1 || n > 600) return toast('Enter the minutes you spent: 1 to 600.', 'error');
    logFeedMinutes(day, n); setMin('');
    toast(`Logged ${n} min of feed time for ${new Date(`${day}T12:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}.`);
  };
  return (
    <Panel title="Feed time">
      <p className="text-sm"><span className="font-display text-stat font-[650] tabular-nums">{weekMinutes}</span><span className="text-muted"> of {BUDGET} min this week</span></p>
      <p className={`mt-1 text-xs ${left < 0 ? 'font-semibold text-critical' : 'text-muted'}`}>{left < 0 ? `${-left} min over the weekly budget.` : weekMinutes ? `${left} min left in the budget.` : 'Nothing logged this week yet.'}</p>
      <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-2">
        <label className="text-xs font-medium text-muted">Minutes
          <input type="number" inputMode="numeric" min="1" max="600" value={min} onChange={(e) => setMin(e.target.value)} placeholder="30" className="mt-1 block w-20 rounded-lg border border-line bg-white px-2 py-1.5 text-sm text-ink" />
        </label>
        <label className="text-xs font-medium text-muted">Day
          <input type="date" value={day} max={isoDay(new Date())} onChange={(e) => setDay(e.target.value || isoDay(new Date()))} className="mt-1 block rounded-lg border border-line bg-white px-2 py-1.5 font-mono text-xs text-ink" />
        </label>
        <button type="submit" className="rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-paper hover:bg-navy-900">Log time</button>
      </form>
      {thisWeek.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs">{thisWeek.map(([k, x]) => (
          <li key={k} className="flex items-center justify-between gap-2"><span className="text-muted">{x.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            <span className="flex items-center gap-2"><span className="font-mono">{feed[k]} min</span><button type="button" onClick={() => logFeedMinutes(k, -feed[k])} className="text-faint hover:text-critical" aria-label={`Clear ${feed[k]} minutes logged on ${k}`}>✕</button></span></li>
        ))}</ul>
      )}
      <div className="mt-4 border-t border-line pt-3">
        <p className="label-mono text-faint">Last 6 weeks · target {BUDGET} min</p>
        <ul className="mt-2 space-y-1.5" aria-label="Feed minutes per week">
          {data.slice(-6).map((w) => (
            <li key={w.label} className="grid grid-cols-[3.25rem_minmax(0,1fr)_3.25rem] items-center gap-2 text-xs" title={w.title}>
              <span className="whitespace-nowrap font-mono text-faint">{w.label}</span>
              <span className="relative h-2 rounded-full bg-line">
                <span className={`absolute inset-y-0 left-0 rounded-full ${w.n > BUDGET ? 'bg-critical' : 'bg-navy'}`} style={{ width: `${Math.min(100, (w.n / BUDGET) * 100)}%` }} />
              </span>
              <span className={`text-right font-mono ${w.n > BUDGET ? 'text-critical' : w.n ? 'text-ink' : 'text-faint'}`}>{w.n} min</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-faint">Only what you log here, never an estimate. Saved to progress/plan.json.</p>
      </div>
    </Panel>
  );
}

// Feed items per week for the last 8 weeks (Monday-based).
function weekly(items) {
  const monday = new Date(); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return Array.from({ length: 8 }, (_, k) => {
    const a = new Date(monday); a.setDate(a.getDate() - (7 - k) * 7);
    const b = new Date(a); b.setDate(b.getDate() + 7);
    const n = items.filter((i) => { const d = new Date(i.date); return d >= a && d < b; }).length;
    return { label: a.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), title: `week of ${a.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}`, n };
  });
}
