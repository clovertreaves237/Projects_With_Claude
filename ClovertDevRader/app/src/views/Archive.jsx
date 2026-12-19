import { useMemo, useState } from 'react';
import { toast } from '../components/Toaster.jsx';
import { PageHeader, Badge, Empty, ExtLink, Stat, SectionLabel, label } from '../components/ui.jsx';
import { downloadFile, toCsv } from '../lib/export.js';
import Thumbnail, { isVertical } from '../components/Thumbnail.jsx';
import PublishDialog, { releaseOf, READY } from '../components/PublishDialog.jsx';
import { useWritable } from '../lib/api.js';
import { fmtDate } from '../lib/format.js';
import { usePlanClock } from '../lib/plan.js';

// Published archive (WS-01 #14) with a release desk: publish a video now or schedule it, see what is
// coming up on a calendar that lines up with the plan's weeks, and what has gone out (newest first).
// #/archive/publish/<slug> or #/archive/schedule/<slug> opens the dialog directly (used by Production).
const STAGE_ORDER = ['ready', 'editing', 'recording', 'scripting', 'idea'];

export default function Archive({ records, param, reload }) {
  const V = records.values;
  const writable = useWritable();
  const videos = records.video ?? [];
  const [openP, slugP] = (param ?? '').split('/');
  const [dialog, setDialog] = useState(() => (['publish', 'schedule'].includes(openP) && videos.some((v) => v.slug === slugP) ? { mode: openP, slug: slugP } : null));
  const setFlash = (m) => m && toast(m);
  const [filter, setFilter] = useState('public');
  const now = new Date();

  const published = videos.filter((v) => v.status === 'published').sort((a, b) => String(b.publish_date).localeCompare(String(a.publish_date)));
  const scheduled = videos.filter((v) => v.status !== 'published' && v.scheduled_for).sort((a, b) => String(a.scheduled_for).localeCompare(String(b.scheduled_for)));
  const candidates = useMemo(() => videos.filter((v) => v.status !== 'published' && !v.scheduled_for && (filter === 'all' || v.visibility === filter))
    .sort((a, b) => STAGE_ORDER.indexOf(a.status) - STAGE_ORDER.indexOf(b.status)), [videos, filter]);
  const topics = new Map((records.topic ?? []).map((t) => [t.slug, t]));
  const bySeries = Object.fromEntries(V.series.map((s) => [s, published.filter((v) => v.series === s).length]));
  const open = dialog && videos.find((v) => v.slug === dialog.slug);
  const close = () => { setDialog(null); if (param) window.history.replaceState(null, '', '#/archive'); };
  const done = (msg) => { close(); setFlash(msg); reload?.(); setTimeout(() => setFlash(null), 6000); };

  return (
    <>
      <PageHeader eyebrow="Publish · Section 14" title="Published archive"
        aside={<><Stat n={published.length} k="Published" /><Stat n={scheduled.length} k="Scheduled" tone={scheduled.length ? 'navy' : 'ink'} /><Stat n={videos.filter((v) => v.status === 'ready').length} k="Ready" /></>}>
        Publish a video or schedule its release, then rewatch each one at the monthly review and log what you'd now explain differently as a gap.
      </PageHeader>

      {/* Release desk */}
      <section aria-labelledby="desk-h" className="grid-paper mb-8 overflow-hidden rounded-3xl bg-abyss p-5 text-paper shadow-lift sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label-mono text-electric">Release desk</p>
            <h2 id="desk-h" className="mt-1 font-display text-section font-[650] tracking-tight">Publish now, or put it on the calendar.</h2>
          </div>
          {writable === false && <p className="max-w-xs text-xs text-paper/70">Static build: the desk gives you the lines to paste into the record. Run <code className="font-mono">npm run dev</code> to save directly.</p>}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          {/* Scheduled */}
          <div className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <h3 className="font-display text-[1rem] font-[650] tracking-tight text-paper">Up next · {scheduled.length} scheduled</h3>
            {scheduled.length ? (
              <ol className="mt-3 space-y-2">
                {scheduled.map((v) => {
                  const at = releaseOf(v);
                  const overdue = at < now;
                  const days = Math.ceil((at - now) / 86_400_000);
                  return (
                    <li key={v.slug} className={`flex flex-wrap items-center gap-3 rounded-xl p-3 ${overdue ? 'bg-[#FCA5A5]/10 ring-1 ring-[#FCA5A5]/40' : 'bg-white/[0.05]'}`}>
                      <span className="grid w-14 shrink-0 place-items-center rounded-lg bg-abyss py-1.5 text-center ring-1 ring-white/10">
                        <span className="label-mono text-[0.625rem] text-electric">{fmtDate(at, { month: 'short' })}</span>
                        <span className="font-display text-xl font-[650] leading-none">{at.getDate()}</span>
                      </span>
                      <span className="min-w-0 grow basis-40">
                        <span className="block truncate font-medium">{v.title}</span>
                        <span className={`block text-xs ${overdue ? 'text-[#FCA5A5]' : 'text-paper/70'}`}>{overdue ? 'Release time passed: publish it or reschedule' : `${fmtDate(at, { weekday: 'short' })} ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')} · in ${days} day${days === 1 ? '' : 's'}`} · {v.visibility}</span>
                      </span>
                      <span className="flex gap-1.5">
                        <button type="button" onClick={() => setDialog({ mode: 'publish', slug: v.slug })} className="rounded-lg bg-electric px-2.5 py-1 text-xs font-semibold text-ink hover:bg-electric/90">Publish</button>
                        <button type="button" onClick={() => setDialog({ mode: 'schedule', slug: v.slug })} className="rounded-lg px-2.5 py-1 text-xs font-semibold text-paper ring-1 ring-inset ring-white/20 hover:bg-white/10">Reschedule</button>
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : <p className="mt-3 text-sm text-paper/70">Nothing scheduled yet. Pick a video on the right and choose <span className="font-semibold text-paper">Schedule</span>.</p>}
            <ReleaseCalendar videos={videos} records={records} />
          </div>

          {/* Candidates */}
          <div className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-[1rem] font-[650] tracking-tight text-paper">To release · {candidates.length}</h3>
              <div role="group" aria-label="Visibility" className="flex gap-1">
                {['public', 'private', 'all'].map((f) => (
                  <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${filter === f ? 'bg-electric text-ink' : 'text-paper/75 hover:bg-white/10'}`}>{label(f)}</button>
                ))}
              </div>
            </div>
            <ul className="scroll-quiet mt-3 max-h-[26rem] space-y-2 overflow-y-auto pr-1">
              {candidates.map((v) => {
                const n = READY.filter(([k]) => v.readiness_checks?.[k]).length;
                return (
                  <li key={v.slug} className="flex items-center gap-3 rounded-xl bg-white/[0.05] p-2.5">
                    <span className={`shrink-0 overflow-hidden rounded-md ${isVertical(v) ? 'w-8' : 'w-20'}`}><Thumbnail video={v} label={false} /></span>
                    <span className="min-w-0 grow">
                      <span className="block truncate text-sm font-medium">{v.title}</span>
                      <span className="block text-xs text-paper/70">{label(v.status)} · {v.visibility} · readiness {n}/5</span>
                    </span>
                    <span className="flex shrink-0 gap-1.5">
                      <button type="button" onClick={() => setDialog({ mode: 'publish', slug: v.slug })} aria-label={`Publish ${v.title}`} className="rounded-lg bg-electric px-2.5 py-1 text-xs font-semibold text-ink hover:bg-electric/90">Publish</button>
                      <button type="button" onClick={() => setDialog({ mode: 'schedule', slug: v.slug })} aria-label={`Schedule ${v.title}`} className="rounded-lg px-2.5 py-1 text-xs font-semibold text-paper ring-1 ring-inset ring-white/20 hover:bg-white/10">Schedule</button>
                    </span>
                  </li>
                );
              })}
              {!candidates.length && <li className="text-sm text-paper/70">Nothing waiting in this view.</li>}
            </ul>
          </div>
        </div>
      </section>

      <section aria-label="By series" className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-card sm:grid-cols-3 lg:grid-cols-6">
        {V.series.map((s) => (
          <div key={s} className="bg-white p-4">
            <p className={`font-display text-stat font-[650] ${bySeries[s] ? 'text-navy' : 'text-faint'}`}>{bySeries[s]}</p>
            <p className="label-mono mt-2 text-faint">{s}</p>
          </div>
        ))}
      </section>

      {/* The record of everything published: date, title, link. Exports as CSV for a spreadsheet. */}
      <SectionLabel id="record-h" aside={published.length ? <span className="flex gap-3"><button type="button" onClick={() => exportPublished(published, topics)} className="font-semibold text-navy hover:underline">Export CSV</button><button type="button" onClick={() => exportPublished(published, topics, 'xlsx')} className="font-semibold text-navy hover:underline">Excel</button></span> : 'Newest first'}>
        Published · {published.length}
      </SectionLabel>
      {published.length ? (
        <ol className="relative space-y-4 border-l-2 border-navy/15 pl-6">
          {published.map((v) => (
            <li key={v.slug} className="relative rounded-2xl border border-line bg-white p-5 shadow-card">
              <span aria-hidden="true" className="absolute -left-[2.03rem] top-6 h-3 w-3 rounded-full border-2 border-paper bg-electric" />
              <p className="font-mono text-xs text-faint">{fmtDate(v.publish_date)} · {v.series} · {v.visibility}</p>
              <p className="mt-1 font-display text-card font-[650]">{v.link ? <ExtLink href={v.link}>{v.title}</ExtLink> : v.title}</p>
              <p className="mt-2 flex flex-wrap gap-1.5"><Badge>{v.format}</Badge><Badge tone="navy">{topics.get(v.topic)?.name ?? v.topic}</Badge>{(v.gaps_found ?? []).length > 0 && <Badge tone="electric">{v.gaps_found.length} gap(s) found after</Badge>}</p>
            </li>
          ))}
        </ol>
      ) : (
        <Empty title="Nothing published yet" icon="▷">
          The private phase comes first: two practice videos in weeks 1–2. The exit rule is to publish the first public video by the end of week 3. Use the release desk above to publish or schedule it.
        </Empty>
      )}

      {open && <PublishDialog video={open} records={records} writable={writable} initialMode={dialog.mode} onClose={close} onDone={done} />}
    </>
  );
}

function exportPublished(list, topics, type = 'csv') {
  const rows = [
    ['Publish date', 'Title', 'Link', 'Series', 'Format', 'Visibility', 'Topic', 'Record'],
    ...list.map((v) => [v.publish_date ?? '', v.title, v.link ?? '', v.series, v.format, v.visibility, topics.get(v.topic)?.name ?? v.topic, v.file]),
  ];
  const name = `published-archive-${new Date().toISOString().slice(0, 10)}`;
  if (type === 'xlsx') return import('../lib/xlsx.js').then(({ downloadXlsx }) => downloadXlsx(name, rows, 'Published'));
  return downloadFile(`${name}.csv`, toCsv(rows), 'text/csv');
}

// Five weeks from this Monday; plan weeks (from the planner start date) label each row, releases sit on their day.
function ReleaseCalendar({ videos, records }) {
  const clock = usePlanClock(records.plan);
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const key = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const events = new Map();
  for (const v of videos) {
    const at = v.status === 'published' ? (v.publish_date ? new Date(`${String(v.publish_date).slice(0, 10)}T12:00`) : null) : releaseOf(v);
    if (at) { const k = key(at); events.set(k, [...(events.get(k) ?? []), v]); }
  }
  const planWeek = (d) => {
    if (!clock.start) return null;
    const diff = Math.floor((d - clock.start) / 86_400_000);
    const n = Math.floor(diff / 7) + 1;
    return diff >= 0 && n <= (records.plan?.weeks.length ?? 0) ? records.plan.weeks[n - 1] : null;
  };
  const weeks = Array.from({ length: 5 }, (_, w) => Array.from({ length: 7 }, (_, d) => { const x = new Date(start); x.setDate(x.getDate() + w * 7 + d); return x; }));
  return (
    <div className="mt-5 border-t border-white/10 pt-4">
      <p className="label-mono text-paper/70">Release calendar · next 5 weeks</p>
      <ul className="sr-only">{[...events.values()].flat().map((v) => <li key={v.slug}>{v.title}: {v.status === 'published' ? `published ${fmtDate(v.publish_date)}` : `scheduled ${fmtDate(releaseOf(v))}`}</li>)}</ul>
      <div className="mt-3 grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] gap-1 text-center" aria-hidden="true">
        <span />
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i} className="font-mono text-[0.625rem] text-paper/60">{d}</span>)}
        {weeks.map((days, w) => {
          const pw = planWeek(days[0]);
          return (
            <div key={w} className="contents">
              <span className="self-center text-left font-mono text-[0.625rem] leading-tight text-paper/60">{pw ? <>C{pw.cycle}<br />W{pw.n}</> : fmtDate(days[0], { day: 'numeric', month: 'short' })}</span>
              {days.map((d) => {
                const ev = events.get(key(d)) ?? [];
                const isToday = key(d) === key(today);
                return (
                  <span key={key(d)} title={ev.map((v) => v.title).join('\n') || undefined}
                    className={`relative grid aspect-square place-items-center rounded-md text-[0.6875rem] ${d < today ? 'text-paper/35' : 'text-paper/80'} ${pw ? 'bg-white/[0.06]' : 'bg-white/[0.02]'} ${isToday ? 'ring-2 ring-electric' : ''}`}>
                    {d.getDate()}
                    {ev.length > 0 && <span className={`absolute bottom-0.5 h-1.5 w-1.5 rounded-full ${ev.every((v) => v.status === 'published') ? 'bg-[#6EE7B7]' : 'bg-electric'}`} />}
                                      </span>
                );
              })}
            </div>
          );
        })}
      </div>
      <p className="mt-2 flex gap-4 font-mono text-[0.625rem] text-paper/60"><span><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-electric align-middle" />scheduled</span><span><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#6EE7B7] align-middle" />published</span>{clock.start && <span>C/W = plan cycle and week</span>}</p>
    </div>
  );
}
