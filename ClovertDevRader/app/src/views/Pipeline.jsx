import { useState } from 'react';
import { PageHeader, Badge, Empty, label, Stat, Segmented, SectionLabel, balancedCols } from '../components/ui.jsx';
import Card from '../components/Card.jsx';
import Modal from '../components/Modal.jsx';
import { toast } from '../components/Toaster.jsx';
import { unlockState } from './Ideas.jsx';
import { fmtDate } from '../lib/format.js';
import { ReadyRing } from '../components/Charts.jsx';
import { readiness, STAGES, READY_CHECKS } from '../lib/ready.js';
import { updateVideo, useWritable, yamlPatch } from '../lib/api.js';

// Production pipeline (WS-01 #13): one video record (records/videos/<slug>.md) moving through its `status`:
// Idea → Script → Record → Edit → Ready → Published. Each stage is a status value in the record; the card opens
// a panel to move it, tick its readiness checks, and see what still stands between it and Ready (lib/ready.js).
export default function Pipeline({ records, reload }) {
  const videos = records.video ?? [];
  const topics = new Map((records.topic ?? []).map((t) => [t.slug, t]));
  const writable = useWritable();
  const [view, setView] = useState('grid');
  const [open, setOpen] = useState(null);
  const stages = STAGES.map(([s, name, what]) => [s, name, what, videos.filter((v) => v.status === s)]);
  const ready = (v) => readiness(v, topics.get(v.topic), records.gap ?? []);
  const v = open && videos.find((x) => x.slug === open);

  return (
    <>
      <PageHeader eyebrow="Publish · Section 13" title="Production"
        aside={<><Stat n={videos.length} k="Videos" /><Stat n={videos.filter((x) => !['idea', 'published'].includes(x.status)).length} k="In production" /><Stat n={videos.filter((x) => x.status !== 'published' && ready(x).ready).length} k="Ready now" tone="navy" /><Stat n={videos.filter((x) => x.status === 'published').length} k="Published" /></>}>
        Idea → script → record → edit → ready → published. A video is ready when its topic has reached the required level and all five readiness checks pass. Open a video to move it along.
      </PageHeader>

      {!videos.length ? <Empty title="No video records yet" file="records/videos/">Production follows each video from idea to published. Every video starts as an idea: <a href="#/ideas" className="font-semibold text-navy underline underline-offset-2">add one in the Idea bank</a> with New idea, or copy <code className="font-mono">records/_templates/video.md</code> into <code className="font-mono">records/videos/</code>.</Empty> : (
        <>
          <section aria-labelledby="stages-h" className="mb-6 rounded-2xl border border-line bg-white p-5 shadow-card">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="stages-h" className="font-display text-card font-[650]">The pipeline</h2>
              <Segmented labelText="View" options={[['grid', 'Grid'], ['board', 'Board']]} value={view} onChange={setView} />
            </div>
            <ol className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
              {stages.map(([s, name, what, list], i) => (
                <li key={s} className={`rounded-xl p-3 ${list.length ? 'bg-navy-50' : 'bg-paper'}`}>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="whitespace-nowrap text-sm font-semibold"><span className="mr-1.5 font-mono text-[0.625rem] text-faint">{String(i + 1).padStart(2, '0')}</span>{name}</span>
                    <span className={`font-display text-card font-[650] tabular-nums ${list.length ? 'text-navy' : 'text-faint'}`}>{list.length}</span>
                  </span>
                  <span className="mt-1 block text-xs leading-snug text-muted">{what}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-faint">Each stage is the <code className="font-mono">status</code> field of the video's record in <code className="font-mono">records/videos/</code>; moving a video here rewrites that field.</p>
          </section>

          {view === 'grid' ? (
            <div className="space-y-8">
              {stages.filter(([, , , list]) => list.length).map(([s, name, , list]) => (
                <section key={s} aria-labelledby={`st-${s}`}>
                  <SectionLabel id={`st-${s}`} aside={`${list.length} video${list.length === 1 ? '' : 's'}`}>{name}</SectionLabel>
                  <ul className={`grid gap-4 ${balancedCols(list.length)}`}>
                    {list.map((x) => <VideoCard key={x.slug} v={x} r={ready(x)} onOpen={() => setOpen(x.slug)} />)}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <div tabIndex={0} aria-label="Production stages (scrolls sideways on small screens)" className="scroll-quiet overflow-x-auto pb-3">
              <div className="grid min-w-[72rem] grid-cols-6 gap-4">
                {stages.map(([s, name, , list], i) => (
                  <section key={s} className="min-w-0" aria-label={`${name}: ${list.length}`}>
                    <h2 className="mb-3 flex items-center gap-2">
                      <span className={`grid h-6 w-6 place-items-center rounded-full font-mono text-[0.6875rem] font-semibold ${list.length ? 'bg-navy text-electric' : 'bg-line text-muted'}`}>{i + 1}</span>
                      <span className="font-display text-base font-[650]">{name}</span>
                      <span className="ml-auto font-mono text-xs text-faint">{list.length}</span>
                    </h2>
                    <ul className="space-y-3">
                      {list.map((x) => <VideoCard key={x.slug} v={x} r={ready(x)} onOpen={() => setOpen(x.slug)} />)}
                      {!list.length && <li aria-hidden="true" className="h-20 rounded-2xl border border-dashed border-line" />}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {v && <VideoPanel v={v} topic={topics.get(v.topic)} r={ready(v)} writable={writable} onClose={() => setOpen(null)} onSaved={(m) => { toast(m); reload?.(); }} />}
    </>
  );
}

function VideoCard({ v, r, onOpen }) {
  const line = v.status === 'published' ? `Published ${fmtDate(v.publish_date, { day: 'numeric', month: 'short' })}`
    : r.ready ? 'Ready: every condition is met'
    : `${r.unmet.length} condition${r.unmet.length === 1 ? '' : 's'} before Ready`;
  return (
    <li className="min-w-0">
      <Card onOpen={onOpen}
        eyebrow={`${v.series} · ${v.format}`}
        aside={v.visibility === 'private' ? <Badge>private</Badge> : null}
        title={v.title} line={line}
        meta={<>{v.status !== 'published' && <Badge tone={r.ready ? 'ok' : 'muted'} dot>{r.ready ? 'Ready' : 'Not ready'}</Badge>}
          {v.scheduled_for && v.status !== 'published' && <Badge tone="electric">Scheduled {fmtDate(v.scheduled_for, { day: 'numeric', month: 'short' })}</Badge>}</>} />
    </li>
  );
}

function VideoPanel({ v, topic, r, writable, onClose, onSaved }) {
  const [checks, setChecks] = useState(() => Object.fromEntries(READY_CHECKS.map(([k]) => [k, v.readiness_checks?.[k] === true])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [yaml, setYaml] = useState(null);
  const i = STAGES.findIndex(([s]) => s === v.status);
  const prev = STAGES[i - 1];
  const next = STAGES[i + 1];
  const [tone, text] = unlockState(v, topic);
  const dirty = READY_CHECKS.some(([k]) => checks[k] !== (v.readiness_checks?.[k] === true));
  // The rule, evaluated against the checks as ticked in this panel (not yet saved).
  const live = readiness({ ...v, readiness_checks: checks }, topic, r.blocking);

  const save = async (patch, msg) => {
    setError(null);
    if (!writable) { setYaml(yamlPatch(patch)); return; }
    setBusy(true);
    try { await updateVideo(v.slug, patch); onSaved(msg); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const move = (to) => save({ status: to[0], readiness_checks: checks }, `${v.title}: moved to ${to[1]}.`);

  return (
    <Modal side eyebrow={`${v.series} · ${label(v.visibility)} · ${v.format}`} title={v.title} onClose={onClose}
      footer={v.status === 'published'
        ? <>{v.link ? <a href={v.link} target="_blank" rel="noreferrer" className="text-sm font-semibold text-navy hover:underline">Watch ↗</a> : <span className="text-xs text-faint">No link recorded</span>}<a href="#/archive" className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper">Open the archive</a></>
        : <>
          <a href={`#/archive/schedule/${v.slug}`} className="rounded-xl px-3 py-2 text-sm font-semibold text-navy ring-1 ring-inset ring-line hover:ring-navy/40">{v.scheduled_for ? 'Reschedule' : 'Schedule'}</a>
          <a href={`#/archive/publish/${v.slug}`} className={`rounded-xl px-4 py-2 text-sm font-semibold ${live.ready || v.visibility === 'private' ? 'bg-navy text-paper hover:bg-navy-900' : 'text-muted ring-1 ring-inset ring-line'}`}>Publish…</a>
        </>}>
      {/* Stage stepper */}
      <ol className="flex items-center gap-1" aria-label="Stage">
        {STAGES.map(([s, name], k) => (
          <li key={s} className="flex min-w-0 flex-1 flex-col items-center gap-1" aria-current={k === i ? 'step' : undefined}>
            <span className={`h-1.5 w-full rounded-full ${k < i ? 'bg-navy' : k === i ? 'bg-electric' : 'bg-line'}`} />
            <span className={`truncate text-[0.6875rem] ${k === i ? 'font-semibold text-ink' : 'text-faint'}`}>{name}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-muted">{STAGES[i]?.[2]}</p>
      {v.status !== 'published' && (
        <p className="mt-3 flex flex-wrap gap-2">
          {prev && <button type="button" disabled={busy} onClick={() => move(prev)} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-muted ring-1 ring-inset ring-line hover:text-ink disabled:opacity-50">← Back to {prev[1]}</button>}
          {next && next[0] !== 'published' && (
            <button type="button" disabled={busy || (next[0] === 'ready' && !live.ready && v.visibility === 'public')} onClick={() => move(next)}
              title={next[0] === 'ready' && !live.ready && v.visibility === 'public' ? 'Meet every condition below first' : undefined}
              className="rounded-lg bg-navy px-3 py-1.5 text-sm font-semibold text-paper hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-50">Move to {next[1]} →</button>
          )}
          {next?.[0] === 'published' && <span className="self-center text-xs text-muted">Next: publish it (button below) with its date and link.</span>}
        </p>
      )}

      {/* The Ready rule, condition by condition */}
      <section className="mt-6 rounded-2xl border border-line p-4" aria-labelledby="ready-h">
        <div className="flex items-center gap-3">
          <ReadyRing n={READY_CHECKS.filter(([k]) => checks[k]).length} />
          <div>
            <h3 id="ready-h" className="font-display text-card font-[650]">{live.ready ? 'Ready' : `${live.unmet.length} condition${live.unmet.length === 1 ? '' : 's'} to go`}</h3>
            <p className="text-xs text-muted">Level reached + five checks + no critical gap{live.investigation ? ' · investigation framing waives the level and "verify"' : ''}.</p>
          </div>
        </div>
        <ul className="mt-4 space-y-2 text-sm">
          {live.conds.map((c) => {
            const box = READY_CHECKS.some(([k]) => k === c.key);
            return (
              <li key={c.key} className="flex items-start gap-2.5">
                {box ? (
                  <input type="checkbox" checked={checks[c.key]} disabled={v.status === 'published'} onChange={(e) => setChecks((x) => ({ ...x, [c.key]: e.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0 accent-navy" aria-label={c.text} />
                ) : <span aria-hidden="true" className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded text-[0.625rem] font-bold ${c.ok ? 'bg-ok text-paper' : c.waived ? 'bg-line text-muted' : 'bg-critical text-paper'}`}>{c.ok ? '✓' : c.waived ? '–' : '!'}</span>}
                <span className={c.ok ? '' : c.waived ? 'text-faint line-through' : 'text-ink'}>{c.text}{c.waived && <span className="ml-1 text-xs no-underline">(waived)</span>}
                  {c.key === 'level' && topic && !c.ok && !c.waived && <> · <a href={`#/assessments/new/${topic.slug}`} className="font-semibold text-navy hover:underline">log an assessment</a></>}
                  {c.key === 'gaps' && !c.ok && <> · <a href="#/gaps" className="font-semibold text-navy hover:underline">open the gaps</a></>}
                </span>
              </li>
            );
          })}
        </ul>
        {dirty && v.status !== 'published' && <button type="button" disabled={busy} onClick={() => save({ readiness_checks: checks }, 'Readiness checks saved.')} className="mt-4 rounded-lg bg-navy px-3 py-1.5 text-sm font-semibold text-paper disabled:opacity-50">{busy ? 'Saving…' : 'Save the checks'}</button>}
      </section>

      <dl className="mt-5 space-y-3 text-sm">
        <div><dt className="label-mono text-faint">Topic</dt><dd className="mt-1">{topic ? <a href={`#/topics/${topic.slug}`} className="text-navy hover:underline">{topic.name}</a> : v.topic} <Badge tone={tone} dot>{text}</Badge></dd></div>
        <div><dt className="label-mono text-faint">Brief</dt><dd className="mt-1"><a href={`#/ideas/${v.slug}`} className="text-navy hover:underline">Hook, shot list and thumbnail →</a></dd></div>
        <div><dt className="label-mono text-faint">Record</dt><dd className="mt-1 font-mono text-xs text-muted">{v.file}</dd></div>
      </dl>
      {yaml && <div className="mt-4 rounded-xl bg-paper p-3 text-sm"><p className="text-muted">Static build: paste into {v.file}, then run <code className="font-mono">npm run data</code>.</p><pre className="mt-2 overflow-x-auto font-mono text-xs">{yaml}</pre></div>}
      {error && <p role="alert" className="mt-4 rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</p>}
    </Modal>
  );
}
