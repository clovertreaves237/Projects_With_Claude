import { useMemo, useState } from 'react';
import Modal from '../components/Modal.jsx';
import { toast } from '../components/Toaster.jsx';
import { createVideo, useWritable } from '../lib/api.js';
import { PageHeader, Badge, Empty, Stat, CountTabs, Search, LevelMeter, label } from '../components/ui.jsx';
import Thumbnail, { isVertical } from '../components/Thumbnail.jsx';
import { Md } from '../lib/md.jsx';
import { matches } from '../lib/search.js';

// Video idea bank (WS-01 #12): every idea as a production brief: the topic it teaches, the hook,
// how to shoot it, and the thumbnail (concept, content and how to make it), previewed live.
// Whether the topic's level already allows the idea (BR-03), or it goes out as learning in public (TP-04).
const SERIES_NOTE = {
  'CSS LAB': 'One CSS idea, tested properly',
  'AI TO REALITY': 'AI output vs engineered result',
  'UI RECONSTRUCTION': 'Rebuilding real interfaces',
  'FRONTEND ENGINEERING': 'Deeper engineering topics',
  'DESIGN EVOLUTION': 'Design decisions, before and after',
  'DEVELOPER INSIGHTS': 'Industry news, with maturity labels',
};
const RULES = [
  ['4 words or fewer', 'The words add to the title; they never repeat it.'],
  ['Real screens only', 'Screenshots from your own builds. Never show a result the video does not prove.'],
  ['Brand system', 'Abyss and navy ground, one yellow accent, Bricolage Grotesque, CLOVERT corner mark.'],
  ['Readable small', 'Check it at 168 px wide, the size of a suggested-video tile.'],
  ['Export', 'npm run dev, then npm run thumbs → media/thumbnails/<slug>.png (1280×720, shorts 1080×1920).'],
];

export function unlockState(v, t) {
  if ((t?.level_current ?? 0) >= v.level_required) return ['ok', 'Unlocked'];
  if (/investigation/i.test(v.framing ?? '')) return ['electric', 'Learning in public'];
  return ['muted', `Unlocks at L${v.level_required}`];
}

export default function Ideas({ records, param, reload }) {
  const V = records.values;
  const ideas = (records.video ?? []).filter((v) => v.status === 'idea');
  const topics = new Map((records.topic ?? []).map((t) => [t.slug, t]));
  const open = param && (records.video ?? []).find((v) => v.slug === param); // any stage: Production links here too
  if (open) return <Brief video={open} topic={topics.get(open.topic)} records={records} />;
  return <Bank ideas={ideas} topics={topics} V={V} records={records} reload={reload} />;
}

// Public: planned for the YouTube channel. Private: the practice recordings of the private phase
// (videos #1–#3, weeks 1–2): recorded, watched back for gaps, never published.
const VIS_NOTE = { public: 'Planned for the channel', private: 'Practice recordings (#1–#3): recorded and reviewed for gaps, never published' };

function Bank({ ideas, topics, V, records, reload }) {
  const [creating, setCreating] = useState(false);
  const [origin, setOrigin] = useState('All');
  const custom = ideas.filter((v) => v.origin === 'custom').length;
  const [series, setSeries] = useState('All');
  const [format, setFormat] = useState('All');
  const [vis, setVis] = useState('All');
  const [q, setQ] = useState('');
  const list = useMemo(() => ideas.filter((v) =>
    (series === 'All' || v.series === series)
    && (origin === 'All' || (origin === 'custom') === (v.origin === 'custom'))
    && (vis === 'All' || v.visibility === vis)
    && (format === 'All' || (format === 'Shorts' ? isVertical(v) : !isVertical(v)))
    && matches([v.title, v.hook, v.series, topics.get(v.topic)?.name, v.thumbnail_idea?.text, v.body].join(' '), q)), [ideas, series, format, vis, q, topics, origin]);
  const seriesCounts = Object.fromEntries([['All', ideas.length], ...V.series.map((s) => [s, ideas.filter((v) => v.series === s).length])]);
  const pub = ideas.filter((v) => v.visibility === 'public').length;

  return (
    <>
      <PageHeader eyebrow="Publish · Section 12" title="Idea bank"
        aside={<><Stat n={ideas.length} k="Ideas" /><Stat n={pub} k="Public" /><Stat n={ideas.length - pub} k="Private practice" /><Stat n={custom} k="Your own" /><button type="button" onClick={() => setCreating(true)} className="self-center whitespace-nowrap rounded-xl bg-electric px-4 py-2.5 text-sm font-semibold text-ink shadow-card hover:bg-electric/90"><span aria-hidden="true">+ </span>New idea</button></>}>
        Every idea is a production brief: the topic it teaches, the hook, how to shoot it, and the thumbnail. Open one for the shot list and how to make its thumbnail.
      </PageHeader>

      <p className="mb-5 rounded-xl border border-line bg-white px-4 py-3 text-sm text-muted shadow-card">
        <span className="font-semibold text-ink">{pub} public</span> = {VIS_NOTE.public.toLowerCase()}. <span className="font-semibold text-ink">{ideas.length - pub} private</span> = {VIS_NOTE.private.toLowerCase()}. Every idea is a file in <code className="font-mono text-xs">records/videos/</code>.
      </p>

      <section aria-label="Find an idea" className="mb-6 space-y-4 rounded-2xl border border-line bg-white p-4 shadow-card md:p-5">
        <Search value={q} onChange={setQ} placeholder="Search titles, hooks, topics, thumbnail words" labelText="Search ideas" count={list.length} />
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <CountTabs labelText="Series" options={['All', ...V.series.filter((s) => seriesCounts[s])]} value={series} onChange={setSeries} counts={seriesCounts}
            render={(o) => o} />
          <CountTabs labelText="Visibility" options={['All', 'public', 'private']} value={vis} onChange={setVis} render={(o) => (o === 'All' ? 'All' : o === 'public' ? 'Public' : 'Private')}
            counts={{ All: ideas.length, public: pub, private: ideas.length - pub }} />
          <CountTabs labelText="Format" options={['All', 'Long-form', 'Shorts']} value={format} onChange={setFormat}
            counts={{ All: ideas.length, 'Long-form': ideas.filter((v) => !isVertical(v)).length, Shorts: ideas.filter(isVertical).length }} />
          <CountTabs labelText="Origin" options={['All', 'built-in', 'custom']} value={origin} onChange={setOrigin} render={(o) => (o === 'All' ? 'All' : o === 'custom' ? 'Your own' : 'Built-in')}
            counts={{ All: ideas.length, 'built-in': ideas.length - custom, custom }} />
        </div>
      </section>

      {list.length ? (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((v) => {
            const t = topics.get(v.topic);
            const [tone, text] = unlockState(v, t);
            return (
              <li key={v.slug}>
                <a href={`#/ideas/${v.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lift">
                  <span className="relative block aspect-video overflow-hidden bg-abyss">
                    {isVertical(v)
                      ? <span className="grid-paper flex h-full items-center justify-center"><Thumbnail video={v} className="h-[88%] w-auto rounded-lg shadow-lift" label={false} /></span>
                      : <Thumbnail video={v} className="w-full" label={false} />}
                    <span className="absolute right-2 top-2 rounded-md bg-abyss/80 px-1.5 py-0.5 font-mono text-[0.6875rem] font-semibold text-paper">{v.shoot?.length ?? v.format}</span>
                  </span>
                  <span className="flex grow flex-col p-4">
                    <span className="label-mono truncate text-navy">{v.series} · {isVertical(v) ? 'Short' : label(v.format)}</span>
                    <span className="mt-1.5 line-clamp-2 font-display text-card font-[650] group-hover:text-navy">{v.title}</span>
                    <span className="mt-auto flex flex-nowrap items-center gap-1.5 overflow-hidden pt-4">
                      <Badge tone={tone} dot>{text}</Badge>
                      {v.visibility === 'private' && <Badge title={VIS_NOTE.private}>private</Badge>}
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : <Empty title={ideas.length ? 'No ideas match' : 'The bank is empty'}>{ideas.length ? <>Nothing matches these filters. <button type="button" onClick={() => { setQ(''); setSeries('All'); setFormat('All'); setVis('All'); setOrigin('All'); }} className="font-semibold text-navy underline underline-offset-2">Show every idea</button>.</> : <>Every video starts here. Use <b>New idea</b> above: it is saved in <code className="font-mono">records/videos/</code>. Or create one from <code className="font-mono">_templates/video.md</code> with <code className="font-mono">status: idea</code>.</>}</Empty>}

      <section aria-labelledby="thumb-rules" className="mt-10 rounded-2xl border border-line bg-white p-6 shadow-card">
        <h2 id="thumb-rules" className="font-display text-section font-[650] tracking-tight text-ink">Thumbnail rules · all series</h2>
        <ol className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {RULES.map(([k, d], i) => (
            <li key={k}><p className="font-mono text-xs font-semibold text-electric-600">0{i + 1}</p><p className="mt-1 font-display font-[650]">{k}</p><p className="mt-1 text-sm leading-relaxed text-muted">{d}</p></li>
          ))}
        </ol>
      </section>
      {creating && <NewIdea records={records} onClose={() => setCreating(false)} onDone={(slug) => { setCreating(false); reload?.(); location.hash = `#/ideas/${slug}`; }} />}
    </>
  );
}

function Brief({ video: v, topic: t, records }) {
  const V = records.values;
  const [tone, text] = unlockState(v, t);
  const th = v.thumbnail_idea ?? {};
  const s = v.shoot ?? {};
  const vertical = isVertical(v);
  const checks = Object.entries(v.readiness_checks ?? {});
  return (
    <>
      <a href="#/ideas" className="label-mono inline-flex items-center gap-1.5 text-navy hover:underline"><span aria-hidden="true">←</span> Idea bank</a>
      <header className="page-band grid-paper relative mb-8 mt-3 overflow-hidden rounded-3xl bg-abyss px-6 py-7 text-paper shadow-lift md:px-8">
        <p className="label-mono flex items-center gap-2 text-navy"><span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-electric" />{v.series} · {SERIES_NOTE[v.series]}</p>
        <h1 className="mt-2 max-w-4xl font-display text-page font-[650] tracking-[-0.02em]">{v.title}</h1>
        <p className="mt-3 flex flex-wrap gap-2">
          <Badge tone={tone} dot>{text}</Badge><Badge>{vertical ? 'Short · 9:16' : `${label(v.format)} · 16:9`}</Badge><Badge>{label(v.visibility)}</Badge><Badge>{label(v.framing)}</Badge>{s.length && <Badge tone="navy">{s.length}</Badge>}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* Thumbnail */}
        <section aria-labelledby="th-h" className="min-w-0 space-y-4">
          <h2 id="th-h" className="font-display text-section font-[650] tracking-tight text-ink">Thumbnail</h2>
          <div className={`grid-paper overflow-hidden rounded-2xl bg-abyss shadow-lift ${vertical ? 'flex justify-center p-6' : ''}`}>
            <Thumbnail video={v} className={vertical ? 'w-full max-w-[17rem] rounded-xl' : 'w-full'} />
          </div>
          <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><dt className="label-mono text-faint">On the thumbnail</dt><dd className="mt-1 font-display text-lg font-[700] uppercase tracking-tight">{th.text}</dd>{th.sub && <dd className="text-sm text-muted">{th.sub}</dd>}</div>
              <div><dt className="label-mono text-faint">Layout</dt><dd className="mt-1 text-sm">{label(th.layout)}{th.left_label ? ` · ${th.left_label} vs ${th.right_label}` : ''}{th.number ? ` · ${th.number}` : ''}</dd>
                <dt className="label-mono mt-3 text-faint">Face</dt><dd className="mt-1 text-sm">{th.face ?? 'Optional'}</dd></div>
              <div className="sm:col-span-2"><dt className="label-mono text-faint">Thumbnail idea</dt><dd className="mt-1 text-sm leading-relaxed">{th.visual}</dd></div>
            </dl>
            {th.generate?.length > 0 && (
              <div className="mt-5 border-t border-line pt-4">
                <p className="label-mono text-faint">How to make it</p>
                <ol className="mt-2 space-y-2 text-sm">
                  {th.generate.map((g, i) => <li key={i} className="flex gap-3"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-navy-50 font-mono text-[0.6875rem] font-semibold text-navy">{i + 1}</span><span className="leading-relaxed">{g}</span></li>)}
                </ol>
                <p className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted">
                  <a href={`#/thumb/${v.slug}`} target="_blank" rel="noreferrer" className="font-semibold text-navy hover:underline">Open full size ↗<span className="sr-only"> (opens in a new tab)</span></a>
                  <a href={`#/studio/new/${v.slug}`} className="font-semibold text-navy hover:underline">Design it in Thumbnail Studio →</a>
                  <span>Export: <code className="font-mono">npm run thumbs -- --only {v.slug}</code></span>
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Production */}
        <section aria-labelledby="shoot-h" className="min-w-0 space-y-4">
          <h2 id="shoot-h" className="font-display text-section font-[650] tracking-tight text-ink">How to shoot it</h2>
          {v.hook && (
            <blockquote className="rounded-2xl bg-navy p-5 text-paper shadow-card">
              <p className="label-mono text-electric">Hook · first 3 seconds</p>
              <p className="mt-2 font-display text-card font-[600]">“{v.hook}”</p>
            </blockquote>
          )}
          <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div><dt className="label-mono text-faint">Setup</dt><dd className="mt-1 text-sm leading-relaxed">{s.setup ?? 'Not planned yet'}</dd></div>
              <div><dt className="label-mono text-faint">Length</dt><dd className="mt-1 font-mono text-sm font-semibold">{s.length ?? '—'}</dd></div>
            </dl>
            {s.shots?.length > 0 && (
              <>
                <p className="label-mono mt-5 text-faint">Shot list</p>
                <ol className="relative mt-3 space-y-3 before:absolute before:bottom-2 before:left-[0.6875rem] before:top-2 before:w-px before:bg-line">
                  {s.shots.map((shot, i) => (
                    <li key={i} className="relative flex gap-3 text-sm">
                      <span className="relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white font-mono text-[0.6875rem] font-semibold text-navy ring-1 ring-navy/25">{i + 1}</span>
                      <span className="pt-0.5 leading-relaxed">{shot}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
            {s.b_roll && <p className="mt-5 border-t border-line pt-4 text-sm"><span className="label-mono mr-2 text-faint">B-roll</span>{s.b_roll}</p>}
          </div>

          {t && (
            <a href={`#/topics/${t.slug}`} className="group block rounded-2xl border border-line bg-white p-5 shadow-card hover:border-navy/30">
              <p className="label-mono text-faint">Topic it teaches · {t.domain} {V.domain_names[t.domain]}</p>
              <p className="mt-1 font-display text-lg font-[650] group-hover:text-navy">{t.name}</p>
              <p className="mt-1 text-sm text-muted">{t.next_action}</p>
              <div className="mt-3 flex items-center justify-between"><LevelMeter current={t.level_current} target={t.level_target} names={V.level_names} /><span className="text-xs text-muted">Needs L{v.level_required}</span></div>
            </a>
          )}

          <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
            <p className="label-mono text-faint">Readiness gate</p>
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {checks.map(([k, ok]) => (
                <li key={k} className="flex items-center gap-2 text-sm"><span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-md text-[0.6875rem] ${ok ? 'bg-ok text-paper' : 'ring-1 ring-inset ring-line'}`}>{ok ? '✓' : ''}</span>{label(k)}<span className="sr-only">{ok ? ': done' : ': to do'}</span></li>
              ))}
            </ul>
            {v.body && <div className="mt-4 border-t border-line pt-4"><Md className="text-sm">{v.body}</Md></div>}
            <p className="mt-4 text-xs text-faint">Edit this brief in <code className="font-mono">{v.file}</code>.</p>
          </div>
        </section>
      </div>
    </>
  );
}

// P-05: a new idea of your own, saved as records/videos/<slug>.md with origin: custom (built-in ideas have none).
function NewIdea({ records, onClose, onDone }) {
  const V = records.values;
  const writable = useWritable();
  const [f, setF] = useState({ title: '', series: V.series[0], format: 'long-form', topic: '', level_required: 2, hook: '', thumbnail_text: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const field = 'mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-card focus:border-navy/40 focus:outline-none';
  const submit = async (e) => {
    e.preventDefault(); setErr(null);
    if (!f.title.trim() || !f.topic) { setErr('A title and a topic are needed.'); return; }
    if (!writable) { setErr('Saving needs the dev server (npm run dev). In the static build, copy records/_templates/video.md into records/videos/ instead.'); return; }
    setBusy(true);
    try { const r = await createVideo({ ...f, level_required: Number(f.level_required) }); toast(`Idea saved to records/videos/${r.slug}.md`); onDone(r.slug); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal title="New idea" eyebrow="Idea bank · your own" onClose={onClose}
      footer={<><span className="text-xs text-faint">Saved with origin: custom, beside the built-in ideas.</span><button type="submit" form="new-idea" disabled={busy} className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900 disabled:opacity-50">{busy ? 'Saving…' : 'Save the idea'}</button></>}>
      <form id="new-idea" onSubmit={submit} className="space-y-4" noValidate>
        {err && <p role="alert" className="rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{err}</p>}
        <label className="block text-sm font-medium">Title <span className="text-critical" aria-hidden="true">*</span><input data-autofocus required value={f.title} onChange={set('title')} maxLength={140} placeholder="e.g. Why your grid overflows on phones" className={field} /></label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Series<select value={f.series} onChange={set('series')} className={field}>{V.series.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="block text-sm font-medium">Format<select value={f.format} onChange={set('format')} className={field}>{V.video_format.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
          <label className="block text-sm font-medium">Topic <span className="text-critical" aria-hidden="true">*</span><select required value={f.topic} onChange={set('topic')} className={field}><option value="">Choose a topic…</option>{V.domain.map((d) => <optgroup key={d} label={`${d} · ${V.domain_names[d]}`}>{(records.topic ?? []).filter((t) => t.domain === d).map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</optgroup>)}</select></label>
          <label className="block text-sm font-medium">Level it needs<select value={f.level_required} onChange={set('level_required')} className={field}>{V.level.map((l) => <option key={l} value={l}>L{l} · {V.level_names[l]}</option>)}</select></label>
        </div>
        <label className="block text-sm font-medium">Hook <span className="font-normal text-faint">(the first 3 seconds)</span><textarea rows={2} value={f.hook} onChange={set('hook')} maxLength={400} className={field} /></label>
        <label className="block text-sm font-medium">Thumbnail words <span className="font-normal text-faint">(4 or fewer)</span><input value={f.thumbnail_text} onChange={set('thumbnail_text')} maxLength={40} className={field} /></label>
      </form>
    </Modal>
  );
}
