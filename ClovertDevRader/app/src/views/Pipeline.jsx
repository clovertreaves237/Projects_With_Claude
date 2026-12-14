import { useState } from 'react';
import { PageHeader, Badge, Empty, label, Progress, Stat, Segmented, SectionLabel, balancedCols } from '../components/ui.jsx';
import { unlockState } from './Ideas.jsx';
import { fmtDate } from '../lib/format.js';
import { ReadyRing } from '../components/Charts.jsx';

// Production pipeline (WS-01 #13): one video record moving through statuses.
// Grid view (default) groups videos by stage on a balanced grid; the board shows every stage side by side.
const READY_KEYS = ['problem', 'concepts', 'demo', 'verified', 'limits'];

export default function Pipeline({ records }) {
  const V = records.values;
  const videos = records.video ?? [];
  const topics = new Map((records.topic ?? []).map((t) => [t.slug, t]));
  const [view, setView] = useState('grid');
  const stages = V.video_status.map((s) => [s, videos.filter((v) => v.status === s)]);

  return (
    <>
      <PageHeader eyebrow="Publish · Section 13" title="Production"
        aside={<><Stat n={videos.length} k="Videos" /><Stat n={videos.filter((v) => !['idea', 'published'].includes(v.status)).length} k="In production" /><Stat n={videos.filter((v) => v.status === 'published').length} k="Published" /></>}>
        Idea → script → record → edit → ready → published. A video is ready when its topic has reached the required level and all five readiness checks pass.
      </PageHeader>

      {!videos.length ? <Empty title="No video records yet" file="_templates/video.md">Create one from the template.</Empty> : (
        <>
          <div className="mb-6 grid grid-cols-1 gap-4 rounded-2xl border border-line bg-white p-5 shadow-card lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6" aria-label="Videos per stage">
              {stages.map(([s, list], i) => (
                <li key={s} className={`rounded-xl px-3 py-2 ${list.length ? 'bg-navy-50' : 'bg-paper'}`}>
                  <span className="font-mono text-[0.625rem] text-faint">{String(i + 1).padStart(2, '0')}</span>
                  <span className={`block font-display text-xl font-[650] leading-none ${list.length ? 'text-navy' : 'text-faint'}`}>{list.length}</span>
                  <span className="mt-1 block text-xs text-muted">{label(s)}</span>
                </li>
              ))}
            </ol>
            <Segmented labelText="View" options={[['grid', 'Grid'], ['board', 'Board']]} value={view} onChange={setView} />
          </div>

          {view === 'grid' ? (
            <div className="space-y-8">
              {stages.filter(([, list]) => list.length).map(([s, list]) => (
                <section key={s} aria-labelledby={`st-${s}`}>
                  <SectionLabel id={`st-${s}`} aside={`${list.length} video${list.length === 1 ? '' : 's'}`}>{label(s)}</SectionLabel>
                  <ul className={`grid gap-4 ${balancedCols(list.length)}`}>
                    {list.map((v) => <VideoCard key={v.slug} v={v} t={topics.get(v.topic)} />)}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <div tabIndex={0} aria-label="Production stages (scrolls sideways on small screens)" className="scroll-quiet overflow-x-auto pb-3">
              <div className="grid min-w-[72rem] grid-cols-6 gap-4">
                {stages.map(([s, list], i) => (
                  <section key={s} className="min-w-0" aria-label={`${label(s)}: ${list.length}`}>
                    <h2 className="mb-3 flex items-center gap-2">
                      <span className={`grid h-6 w-6 place-items-center rounded-full font-mono text-[0.6875rem] font-semibold ${list.length ? 'bg-navy text-electric' : 'bg-line text-muted'}`}>{i + 1}</span>
                      <span className="font-display text-base font-[650]">{label(s)}</span>
                      <span className="ml-auto font-mono text-xs text-faint">{list.length}</span>
                    </h2>
                    <ul className="space-y-3">
                      {list.map((v) => <VideoCard key={v.slug} v={v} t={topics.get(v.topic)} />)}
                      {!list.length && <li aria-hidden="true" className="h-20 rounded-2xl border border-dashed border-line" />}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}

function VideoCard({ v, t }) {
  const checks = READY_KEYS.filter((k) => v.readiness_checks?.[k]).length;
  const [tone, text] = unlockState(v, t);
  return (
    <li className="min-w-0">
      <article className="flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-card">
        <p className="label-mono text-navy">{v.series}</p>
        <h3 className="mb-3 mt-1.5 font-display text-[1.0625rem] font-[650] leading-snug">{v.title}</h3>
        <p className="flex flex-wrap gap-1.5">
          <Badge tone={v.visibility === 'public' ? 'navy' : 'muted'}>{v.visibility}</Badge>
          <Badge>{v.format}</Badge>
          <Badge tone={tone} dot>{text}</Badge>
          {v.scheduled_for && v.status !== 'published' && <Badge tone="electric">Scheduled {fmtDate(v.scheduled_for, { day: 'numeric', month: 'short' })}</Badge>}
        </p>
        <div className="mt-auto pt-4">
          <div className="flex items-center gap-3">
            <ReadyRing n={checks} />
            <span className="text-xs text-muted">{checks === 5 ? 'Ready to teach' : `${5 - checks} readiness check${5 - checks === 1 ? '' : 's'} to go`}</span>
          </div>
          <p className="mt-3 border-t border-line pt-3 text-xs text-muted">
            Topic: <a href={`#/topics/${v.topic}`} className="text-navy underline decoration-navy/40 underline-offset-2 hover:decoration-navy">{t?.name ?? v.topic}</a>
            {v.link && <> · <a href={v.link} target="_blank" rel="noreferrer" className="font-semibold text-navy underline underline-offset-2">Watch<span className="sr-only"> (opens in a new tab)</span></a></>}
          </p>
          {v.status !== 'published' && (
            <p className="mt-3 flex gap-2">
              <a href={`#/archive/publish/${v.slug}`} className="rounded-lg bg-navy px-2.5 py-1 text-xs font-semibold text-paper hover:bg-navy-900">Publish<span className="sr-only"> {v.title}</span></a>
              <a href={`#/archive/schedule/${v.slug}`} className="rounded-lg px-2.5 py-1 text-xs font-semibold text-navy ring-1 ring-inset ring-line hover:ring-navy/40">{v.scheduled_for ? 'Reschedule' : 'Schedule'}<span className="sr-only"> {v.title}</span></a>
            </p>
          )}
        </div>
      </article>
    </li>
  );
}
