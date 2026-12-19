import { startTransition, useEffect, useState } from 'react';
import RadarScope from '../components/RadarScope.jsx';
import { LevelMeter, label, CountUp } from '../components/ui.jsx';
import { usePlanClock, currentCycle, planDays, streak } from '../lib/plan.js';
import { useProgress } from '../lib/progress.js';
import { MdInline } from '../lib/md.jsx';
import { ago, fmtDate } from '../lib/format.js';

// Main dashboard (WS-06), laid out as a command deck: the scope and live telemetry on top,
// then a grid of instruments. Every number comes from the records, the plan, the feed or the planner ticks.
const ACTIVE = ['studying', 'investigating', 'practising', 'testing', 'needs-refinement', 'ready-to-teach', 'producing'];
const fmtH = (h) => (Number.isInteger(h) ? h : h.toFixed(1).replace(/\.0$/, ''));

export default function Dashboard({ records, inbox }) {
  const topics = records.topic ?? [];
  const gaps = records.gap ?? [];
  const videos = records.video ?? [];
  const V = records.values;
  const clock = usePlanClock(records.plan);
  const { ticks } = useProgress();
  const cycle = currentCycle(clock);
  const inCycle = topics.filter((t) => t.cycle === cycle);
  const stage = records.roadmap?.cycles.find((c) => c.n === cycle);

  const active = topics.filter((t) => ACTIVE.includes(t.status));
  const next = active.length ? active : inCycle.filter((t) => t.status === 'not-started').slice(0, 5);
  const [focus, setFocus] = useState(null);
  const focused = topics.find((t) => t.slug === focus) ?? next[0];
  const started = topics.filter((t) => t.status !== 'not-started');
  const critical = gaps.filter((g) => g.status === 'open' && g.severity === 'critical');
  const untriaged = inbox.items.filter((i) => i.state === 'new');
  const flagship = (records.experiment ?? []).find((e) => e.kind === 'project');
  const steps = flagship ? (flagship.body.match(/^\|\s*\d+\s*\|.*$/gm) ?? []).map((l) => l.split('|').slice(1, -1).map((c) => c.trim())) : [];
  const done = flagship?.steps_done ?? [];
  const inProduction = videos.filter((v) => !['idea', 'published'].includes(v.status)).length;

  // Live data only: the blocks ticked in the planner, from the day the planner was set up.
  const days = planDays(records.plan, ticks);
  const todayIdx = clock.phase === 'during' ? clock.dayIndex : clock.phase === 'after' ? days.length - 1 : -1;
  const ready = clock.phase === 'during' || clock.phase === 'after';
  const run = streak(days, clock);
  const later = useAfterFirstPaint();
  const small = useSmall();

  // Every panel once; the desktop grid and the phone column below arrange them differently.
  const P = {
    radar: (
      <section aria-label="Radar scope" className="relative rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-[1rem] font-[650] tracking-tight text-paper">Radar scope</h2>
          <a href="#/curriculum" className="shrink-0 whitespace-nowrap text-xs font-semibold text-electric hover:underline">Curriculum →</a>
        </div>
        <div className="mt-2"><RadarScope topics={topics} values={V} focus={focused?.slug} onFocus={setFocus} cycle={cycle} /></div>
        <p className="mx-auto mt-3 grid max-w-md grid-cols-2 gap-x-6 gap-y-1.5 font-mono text-[0.6875rem] text-paper/70">
          <span><span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-full bg-paper align-middle" />planned this cycle</span>
          <span><span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-full bg-electric align-middle" />in progress or levelled</span>
          <span><span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-full border border-electric align-middle" />target level</span>
          <span><span aria-hidden="true" className="mr-1.5 inline-block h-1 w-1 rounded-full bg-paper/60 align-middle" />later cycles</span>
        </p>
        {focused && (
          <a href={`#/topics/${focused.slug}`} className="group mt-5 block rounded-xl border border-white/10 bg-abyss/70 p-4 transition-colors hover:border-electric/50">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="label-mono text-paper/70">{focus ? 'Locked on' : 'Next up'} · {focused.domain} {V.domain_names[focused.domain]}</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.75rem] text-paper/85 ring-1 ring-inset ring-white/15">{label(focused.status)}</span>
            </span>
            <span className="mt-1.5 block font-display text-xl font-[650]">{focused.name}</span>
            <span className="mt-1 block text-sm text-paper/70">{focused.next_action || 'Open the topic to set its next action'}</span>
            <span className="mt-3 flex items-center justify-between">
              <LevelMeter current={focused.level_current} target={focused.level_target} names={V.level_names} dark />
              <span aria-hidden="true" className="text-electric transition-transform group-hover:translate-x-1">→</span>
            </span>
          </a>
        )}
      </section>
    ),
    readouts: (
      <ul aria-label="Readouts" className="relative mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-3 xl:grid-cols-6">
        <Readout n={inCycle.length} k="Topics this cycle" href="#/topics" />
        <Readout n={started.length} k="Topics started" href="#/topics" />
        <Readout n={`${done.length}/${steps.length || 11}`} k="Flagship steps" href="#/projects" />
        <Readout n={critical.length} k="Critical gaps" href="#/gaps" warn={critical.length > 0} />
        <Readout n={untriaged.length} k="Feed to triage" href="#/radar" />
        <Readout n={inProduction} k="Videos in production" href="#/pipeline" />
      </ul>
    ),
    nextUp: (
      <Deck title={active.length ? 'In progress' : 'Start here'} action={['#/topics', 'Topic tracker']}>
        <ol className="divide-y divide-white/10">
          {next.map((t) => (
            <li key={t.slug}>
              <a href={`#/topics/${t.slug}`} className="group -mx-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg px-2 py-2.5 hover:bg-white/[0.05]">
                <span className="w-7 shrink-0 font-mono text-xs text-electric">{t.domain}</span>
                <span className="min-w-0 grow basis-52">
                  <span className="block font-semibold group-hover:text-electric">{t.name}</span>
                  <span className="line-clamp-1 block text-[0.8125rem] text-paper/70">{t.next_action}</span>
                </span>
                <LevelMeter current={t.level_current} target={t.level_target} names={V.level_names} compact dark />
              </a>
            </li>
          ))}
        </ol>
      </Deck>
    ),
    latest: (
      <Deck title="Latest intelligence" action={['#/radar', 'Triage']} fold>
        <ul className="space-y-3">
          {untriaged.slice(0, 3).map((i) => (
            <li key={i.id} className="text-sm">
              <span className="label-mono block truncate text-paper/60">{i.sourceName} · {ago(i.date)}</span>
              <a href={i.link} target="_blank" rel="noreferrer" className="mt-0.5 line-clamp-2 block font-medium leading-snug hover:text-electric">{i.title}<span className="sr-only"> (opens in a new tab)</span></a>
            </li>
          ))}
        </ul>
      </Deck>
    ),
  };

  return (
    <>
    <FirstRun records={records} clock={clock} ticks={ticks} />
    <div className="grid-paper relative overflow-hidden rounded-3xl bg-abyss p-4 text-paper shadow-lift sm:p-6 lg:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[radial-gradient(closest-side,rgb(30_58_138_/_0.40),transparent)]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-[radial-gradient(closest-side,rgb(30_58_138_/_0.30),transparent)]" />

      {/* Header: the headline and a live clock */}
      <header className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-white/10 pb-6">
        <div className="min-w-0">
          <p className="label-mono flex items-center gap-2 text-electric">
            <span aria-hidden="true" className="relative flex h-2 w-2"><span className="absolute inset-0 animate-ping rounded-full bg-electric/60" /><span className="relative h-2 w-2 rounded-full bg-electric" /></span>
            Command deck · Cycle {cycle}{stage ? ` · ${stage.theme}` : ''}
          </p>
          <h1 className="mt-3 font-display text-page font-[650] tracking-[-0.02em]">
            {topics.length} topics on the scope.<br />
            <span className="text-electric">{inCycle.length} in play this cycle.</span>
          </h1>
        </div>
        <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:flex-col sm:items-end"><LiveClock clock={clock} /><Streak run={run} clock={clock} /><a href="#/card" target="_blank" rel="noreferrer" className="label-mono text-paper/70 hover:text-electric">Share card ↗<span className="sr-only"> (opens in a new tab)</span></a></div>
      </header>

      {small ? (
        /* Phones: what to do now first, reference panels folded. */
        <div className="relative mt-5 grid grid-cols-1 gap-4">
          <Today clock={clock} />
          <FirstSteps records={records} ticks={ticks} clock={clock} />
          {P.nextUp}
          <Progress days={days} todayIdx={todayIdx} ready={ready} clock={clock} />
          {ready ? <WeekRings days={days} clock={clock} /> : <SetupPrompt title="Week blocks" />}
          {P.radar}
          {later && (
            <>
              {P.readouts}
              <GapMonitor gaps={gaps} critical={critical} />
              <Flagship steps={steps} done={done} fold />
              {ready ? <Heatmap days={days} todayIdx={todayIdx} fold /> : <SetupPrompt title="Daily blocks" />}
              {ready ? <Countdown clock={clock} roadmap={records.roadmap} fold /> : <SetupPrompt title="Cycle milestone" />}
              <DomainTelemetry topics={topics} values={V} cycle={cycle} />
              <FeedMix items={untriaged} names={V.category_names} fold />
              <Deck title="Topic pipeline" action={['#/topics', 'Board']} fold><PipelineBars topics={topics} statuses={V.status} /></Deck>
              <VideoFunnel videos={videos} statuses={V.video_status} />
              {P.latest}
              <Roadmap roadmap={records.roadmap} cycle={cycle} clock={clock} />
            </>
          )}
        </div>
      ) : (
        <>
          {/* Scope + telemetry */}
          <div className="relative mt-6 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            {P.radar}
            <div className="grid min-w-0 content-start gap-5">
              <Progress days={days} todayIdx={todayIdx} ready={ready} clock={clock} />
              <DomainTelemetry topics={topics} values={V} cycle={cycle} />
            </div>
          </div>

          <FirstSteps records={records} ticks={ticks} clock={clock} />

          {/* Below the fold: rendered right after the first paint, so the headline and scope appear first. */}
          {later ? (
            <>
              {P.readouts}
              {/* Instruments */}
              <div className="relative mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
                <Today clock={clock} className="md:col-span-2" />
                {ready ? <Countdown clock={clock} roadmap={records.roadmap} /> : <SetupPrompt title="Cycle milestone" />}
                {ready ? <WeekRings days={days} clock={clock} /> : <SetupPrompt title="Week blocks" />}
                {ready ? <Heatmap days={days} todayIdx={todayIdx} className="md:col-span-2" /> : <SetupPrompt title="Daily blocks" wide className="md:col-span-2" />}
                <Flagship steps={steps} done={done} className="md:col-span-2" />
                <div className="md:col-span-2">{P.nextUp}</div>
                <FeedMix items={untriaged} names={V.category_names} fold />
                <GapMonitor gaps={gaps} critical={critical} />
                <div className="md:col-span-2"><Deck title="Topic pipeline" action={['#/topics', 'Board']} fold><PipelineBars topics={topics} statuses={V.status} /></Deck></div>
                <VideoFunnel videos={videos} statuses={V.video_status} />
                {P.latest}
                <Roadmap roadmap={records.roadmap} cycle={cycle} clock={clock} className="md:col-span-2 xl:col-span-4" />
              </div>
            </>
          ) : <div aria-hidden="true" className="min-h-[60rem]" />}
        </>
      )}
    </div>
    </>
  );
}

// True from the frame after the first paint (lets the browser show the top of the page before the rest renders).
function useAfterFirstPaint() {
  const [ok, setOk] = useState(false);
  // A transition renders in small, interruptible slices, so the rest of the deck never blocks input.
  useEffect(() => { let t; const id = requestAnimationFrame(() => { t = setTimeout(() => startTransition(() => setOk(true)), 0); }); return () => { cancelAnimationFrame(id); clearTimeout(t); }; }, []);
  return ok;
}

// A panel on the deck. With `fold`, it starts folded on phones (under 768 px) and opens on tap.
function useSmall() {
  const q = '(max-width: 767px)';
  const [small, setSmall] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const on = () => setSmall(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  return small;
}
function Deck({ title, action, children, className = '', fold = false }) {
  const small = useSmall();
  const [open, setOpen] = useState(false);
  if (fold && small) return (
    <section className={`min-w-0 rounded-2xl border border-white/10 bg-white/[0.035] ${className}`}>
      <h2><button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-3 p-4 text-left font-display text-[1rem] font-[650] tracking-tight text-paper">
        {title}<span aria-hidden="true" className={`text-electric transition-transform ${open ? 'rotate-90' : ''}`}>▸</span>
      </button></h2>
      {open && <div className="px-4 pb-4">{action && <p className="mb-3 text-right"><a href={action[0]} className="text-xs font-semibold text-electric">{action[1]} →</a></p>}{children}</div>}
    </section>
  );
  return (
    <section className={`min-w-0 rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-[1rem] font-[650] tracking-tight text-paper">{title}</h2>
        {action && <a href={action[0]} className="group inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-electric">{action[1]}<span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span></a>}
      </div>
      {children}
    </section>
  );
}

function Readout({ n, k, href, warn }) {
  return (
    <li className="flex">
      <a href={href} className="group flex grow flex-col bg-abyss/90 px-4 py-4 transition-colors hover:bg-abyss-2">
        <span className={`font-display text-stat font-[650] tabular-nums ${warn ? 'text-[#FCA5A5]' : n === 0 ? 'text-paper/45' : 'text-paper'}`}><CountUp value={n} /></span>
        <span className="label-mono mt-2 text-[0.625rem] text-paper/60 group-hover:text-paper/80">{k}</span>
      </a>
    </li>
  );
}

function LiveClock({ clock }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const p = (n) => String(n).padStart(2, '0');
  return (
    <div className="sm:text-right">
      <p className="hidden font-mono text-stat-lg font-semibold tabular-nums tracking-tight sm:block" aria-hidden="true">
        {p(now.getHours())}:{p(now.getMinutes())}<span className="text-paper/60">:{p(now.getSeconds())}</span>
      </p>
      <p className="label-mono mt-2 text-paper/70">
        {fmtDate(now, { weekday: 'long', day: 'numeric', month: 'long' })}{clock.phase === 'during' ? ` · Week ${clock.weekN} ${clock.dayName}` : ''}
      </p>
    </div>
  );
}

// Progress from live data only: blocks ticked in the planner, never the calendar.
function Progress({ days, todayIdx, ready, clock }) {
  if (!ready) return (
    <Deck title="Progress">
      <SetupBody>Progress starts counting when the planner has a start date{clock.phase === 'before' ? ` (yours begins in ${clock.daysUntil} day${clock.daysUntil > 1 ? 's' : ''})` : ''}. It only counts the blocks you tick.</SetupBody>
    </Deck>
  );
  const W = 320, H = 100;
  const upTo = Math.max(Math.min(todayIdx, days.length - 1), 0);
  const seen = days.slice(0, upTo + 1);
  const cum = []; seen.reduce((s, d, i) => (cum[i] = s + d.hours, cum[i]), 0);
  const hours = cum.at(-1) ?? 0;
  const blocks = days.reduce((s, d) => s + d.done, 0);
  const total = days.reduce((s, d) => s + d.total, 0);
  const pct = total ? Math.round((blocks / total) * 100) : 0;
  const activeDays = seen.filter((d) => d.active).length;
  const max = Math.max(hours, 4);
  const x = (i) => (seen.length > 1 ? (i / (days.length - 1)) * W : 0);
  const y = (h) => H - (h / max) * (H - 10);
  const line = cum.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  return (
    <Deck title="Progress · live" action={['#/planner', 'Tick blocks']}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-stat-lg font-[650] tabular-nums tracking-tight">{pct}<span className="text-lg text-paper/60">%</span></p>
          <p className="mt-1.5 text-sm text-paper/70">{blocks} of {total} plan blocks ticked</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-5 text-right">
          <div className="flex flex-col-reverse"><dt className="label-mono text-[0.625rem] text-paper/60">Hours logged</dt><dd className="font-mono text-lg font-semibold text-electric">{fmtH(hours)} h</dd></div>
          <div className="flex flex-col-reverse"><dt className="label-mono text-[0.625rem] text-paper/60">Active days</dt><dd className="font-mono text-lg font-semibold">{activeDays}/{seen.length}</dd></div>
        </dl>
      </div>
      <svg viewBox={`0 -4 ${W} ${H + 18}`} className="mt-4 w-full" role="img" aria-label={`${fmtH(hours)} hours logged across ${activeDays} active days so far.`}>
        <defs><linearGradient id="pace-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FBBF24" stopOpacity="0.45" /><stop offset="1" stopColor="#FBBF24" stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={W} y1={y(max * f)} y2={y(max * f)} stroke="#F9FAFB" strokeOpacity="0.07" />)}
        {[7, 14, 21].filter((d) => d < days.length).map((d) => <line key={d} x1={(d - 0.5) / (days.length - 1) * W} x2={(d - 0.5) / (days.length - 1) * W} y1="0" y2={H} stroke="#F9FAFB" strokeOpacity="0.07" strokeDasharray="2 3" />)}
        {seen.length > 1 && <path d={`${line} L${x(upTo).toFixed(1)} ${H} L0 ${H} Z`} fill="url(#pace-fill)" />}
        {seen.length > 1 && <path d={line} fill="none" stroke="#FBBF24" strokeWidth="2" />}
        <line x1={x(upTo)} x2={x(upTo)} y1="0" y2={H} stroke="#FBBF24" strokeOpacity="0.5" />
        <circle cx={x(upTo)} cy={y(hours)} r="3.5" fill="#0A1438" stroke="#FBBF24" strokeWidth="1.5" />
        {Array.from({ length: Math.ceil(days.length / 7) }, (_, w) => (
          <text key={w} x={((w * 7 + 3) / (days.length - 1)) * W} y={H + 13} textAnchor="middle" fontSize="9" className="fill-paper/60 font-mono">W{w + 1}</text>
        ))}
      </svg>
    </Deck>
  );
}

function SetupBody({ children }) {
  return (
    <div className="flex h-full flex-col items-start gap-3">
      <p className="text-sm leading-relaxed text-paper/75">{children}</p>
      <a href="#/planner" className="rounded-lg bg-electric px-3 py-1.5 text-sm font-semibold text-ink hover:bg-electric/90">Set up the planner</a>
    </div>
  );
}
function SetupPrompt({ title, className = '' }) {
  return (
    <Deck title={title} className={className}>
      <SetupBody>Starts once the weekly planner has a start date.</SetupBody>
    </Deck>
  );
}

// The daily streak appears only once the planner is set up, and counts days with at least one ticked block.
function Streak({ run, clock }) {
  if (!run) return (
    <a href="#/planner" className="label-mono rounded-full border border-white/15 px-3 py-1.5 text-paper/70 hover:border-electric/60 hover:text-paper">
      {clock.phase === 'before' ? `Streak starts ${fmtDate(clock.start, { weekday: 'short', day: 'numeric', month: 'short' })}` : 'Set up the planner to start a streak'}
    </a>
  );
  return (
    <a href="#/planner" className="group flex items-center gap-3 rounded-full border border-white/15 bg-white/[0.04] py-1.5 pl-2 pr-4 hover:border-electric/60">
      <svg viewBox="0 0 24 24" className={`h-6 w-6 ${run.current ? 'text-electric' : 'text-paper/40'}`} aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
        <circle cx="12" cy="12" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </svg>
      <span className="font-display text-xl font-[650] leading-none tabular-nums">{run.current}</span>
      <span className="label-mono leading-tight text-paper/70">day streak<br /><span className={run.todayDone ? 'text-[#6EE7B7]' : 'text-electric'}>{run.todayDone ? 'today done' : run.started ? 'tick today' : 'tick to start'}</span> · best {run.best}</span>
    </a>
  );
}

// One row per domain: topics started, planned for this cycle, and the rest of the domain.
function DomainTelemetry({ topics, values, cycle }) {
  return (
    <Deck title="Domain telemetry" action={['#/curriculum', 'Domains']} fold>
      <ul className="space-y-2.5">
        {values.domain.map((code) => {
          const list = topics.filter((t) => t.domain === code);
          const go = list.filter((t) => t.status !== 'not-started').length;
          const now = list.filter((t) => t.cycle === cycle && t.status === 'not-started').length;
          const max = Math.max(...values.domain.map((c) => topics.filter((t) => t.domain === c).length), 1);
          return (
            <li key={code}>
              <a href={`#/curriculum/${code}`} className="group grid grid-cols-[2rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm">
                <span className="font-mono text-xs font-semibold text-electric">{code}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[0.8125rem] text-paper/85 group-hover:text-paper">{values.domain_names[code]}</span>
                  <span aria-hidden="true" className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-white/[0.06]" style={{ width: `${(list.length / max) * 100}%` }}>
                    <span className="h-full bg-electric" style={{ width: `${(go / Math.max(list.length, 1)) * 100}%` }} />
                    <span className="h-full bg-paper/45" style={{ width: `${(now / Math.max(list.length, 1)) * 100}%` }} />
                    <span className="h-full grow bg-white/10" />
                  </span>
                </span>
                <span className="text-right font-mono text-xs text-paper/70"><span className="sr-only">{values.domain_names[code]}: {go} started, {now} planned this cycle, </span>{list.length}<span className="sr-only"> topics</span></span>
              </a>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[0.6875rem] text-paper/70">
        <span><span aria-hidden="true" className="mr-1.5 inline-block h-1.5 w-3 rounded-full bg-electric align-middle" />started</span>
        <span><span aria-hidden="true" className="mr-1.5 inline-block h-1.5 w-3 rounded-full bg-paper/45 align-middle" />this cycle</span>
        <span><span aria-hidden="true" className="mr-1.5 inline-block h-1.5 w-3 rounded-full bg-white/10 align-middle" />ahead</span>
      </p>
    </Deck>
  );
}

function Today({ clock, className }) {
  if (clock.phase !== 'during') return (
    <Deck title="Today" action={['#/planner', clock.phase === 'unset' ? 'Set start date' : 'Planner']} className={className}>
      <p className="text-sm text-paper/70">
        {clock.phase === 'unset' ? 'Set the Monday your cycle starts in the weekly planner, and today\'s study, production and records blocks will appear here.'
          : clock.phase === 'before' ? `Cycle ${clock.plan.weeks[0].cycle} starts in ${clock.daysUntil} day${clock.daysUntil > 1 ? 's' : ''} (Monday ${fmtDate(clock.start)}).`
          : 'The planned weeks are done. Run the monthly review, then write the next cycle plan from the roadmap.'}
      </p>
    </Deck>
  );
  const d = clock.day;
  const light = d.day === 'Sun';
  return (
    <Deck title={`Today · Week ${clock.weekN} ${d.day}`} action={['#/planner', 'Full week']} className={className}>
      <div className={`grid gap-4 ${light ? '' : 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]'}`}>
        <div>
          <p className="label-mono text-electric">{light ? 'Light day · 1–1.5 h' : 'Study / build · 2.5 h'}</p>
          <p className="md-dark mt-1.5 text-[0.9375rem] leading-relaxed"><MdInline>{d.study}</MdInline></p>
        </div>
        {!light && (
          <div className="space-y-3 border-t border-white/10 pt-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
            <div><p className="label-mono text-electric">Produce · 1 h</p><p className="md-dark mt-1 text-sm text-paper/75"><MdInline>{d.produce}</MdInline></p></div>
            <div><p className="label-mono text-electric">Deliverable</p><p className="md-dark mt-1 text-sm text-paper/75"><MdInline>{d.deliverable}</MdInline></p></div>
          </div>
        )}
      </div>
    </Deck>
  );
}

// Days to the end of the current cycle and its milestone, as a ring.
function Countdown({ clock, roadmap, fold }) {
  const cw = roadmap?.cycle_weeks ?? 2;
  const during = clock.phase === 'during';
  const cyc = during ? clock.week.cycle : clock.plan?.weeks[0]?.cycle ?? 1;
  const stage = roadmap?.cycles.find((c) => c.n === cyc);
  const firstCycle = clock.plan?.weeks[0]?.cycle ?? 1;
  const end = (cyc - firstCycle + 1) * cw * 7;
  const startDay = end - cw * 7;
  const elapsed = during ? clock.dayIndex - startDay + 1 : 0;
  const left = during ? end - clock.dayIndex - 1 : cw * 7;
  const f = Math.min(Math.max(elapsed / (cw * 7), 0), 1);
  const R = 46, L = 2 * Math.PI * R;
  return (
    <Deck title={`Cycle ${cyc} milestone`} fold={fold}>
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 110 110" className="h-28 w-28 shrink-0" role="img" aria-label={`${left} days left in cycle ${cyc}`}>
          <circle cx="55" cy="55" r={R} fill="none" stroke="#F9FAFB" strokeOpacity="0.08" strokeWidth="8" />
          <circle cx="55" cy="55" r={R} fill="none" stroke="#FBBF24" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${f * L} ${L}`} transform="rotate(-90 55 55)" />
          <text x="55" y="56" textAnchor="middle" fontSize="28" fontWeight="650" className="fill-paper font-display">{left}</text>
          <text x="55" y="74" textAnchor="middle" fontSize="8" letterSpacing="1.5" className="fill-paper/70 font-mono">DAYS LEFT</text>
        </svg>
        <p className="min-w-0 text-sm leading-snug text-paper/80">{stage?.milestone ?? 'Cycle review'}</p>
      </div>
    </Deck>
  );
}

// This week's three daily blocks as three rings (the same rings as the mark: study inside, records outside).
function WeekRings({ days, clock }) {
  const wk = clock.phase === 'during' ? clock.weekN : 1;
  const week = days.filter((d) => d.week === wk && d.day !== 'Sun');
  const rings = [['study', 'Study / build', 24], ['produce', 'Produce', 35], ['records', 'Records', 46]];
  return (
    <Deck title={`Week ${wk} blocks`} action={['#/planner', 'Tick']}>
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 110 110" className="h-28 w-28 shrink-0" aria-hidden="true">
          {rings.map(([k, , r], i) => {
            const n = week.filter((d) => d.blocks[k]).length;
            const L = 2 * Math.PI * r;
            return (
              <g key={k}>
                <circle cx="55" cy="55" r={r} fill="none" stroke="#F9FAFB" strokeOpacity="0.08" strokeWidth="7" />
                <circle cx="55" cy="55" r={r} fill="none" stroke={i === 2 ? '#F9FAFB' : '#FBBF24'} strokeOpacity={i === 1 ? 0.75 : 1} strokeWidth="7" strokeLinecap="round"
                  strokeDasharray={`${(n / Math.max(week.length, 1)) * L} ${L}`} transform="rotate(-90 55 55)" />
              </g>
            );
          })}
          <circle cx="55" cy="55" r="4" fill="#FBBF24" />
        </svg>
        <ul className="min-w-0 space-y-1.5 text-sm">
          {rings.map(([k, name]) => (
            <li key={k} className="flex items-baseline justify-between gap-3">
              <span className="text-paper/75">{name}</span>
              <span className="font-mono text-xs font-semibold">{week.filter((d) => d.blocks[k]).length}/{week.length}</span>
            </li>
          ))}
        </ul>
      </div>
    </Deck>
  );
}

// Every plan day as a cell; brightness = share of that day's blocks ticked.
function Heatmap({ days, todayIdx, className, fold }) {
  const weeks = [...new Set(days.map((d) => d.week))];
  const DAY = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return (
    <Deck title="Daily blocks" action={['#/planner', 'Planner']} className={className} fold={fold}>
      <div className="grid grid-cols-[2.25rem_repeat(7,minmax(0,1fr))] gap-1.5" role="img" aria-label={`Daily blocks ticked across ${days.length} plan days`}>
        <span />
        {DAY.map((d, i) => <span key={i} aria-hidden="true" className="text-center font-mono text-[0.625rem] text-paper/60">{d}</span>)}
        {weeks.map((w) => (
          <Row key={w} w={w} list={days.filter((d) => d.week === w)} base={days.findIndex((d) => d.week === w)} todayIdx={todayIdx} />
        ))}
      </div>
      <p className="mt-3 flex items-center justify-end gap-1.5 font-mono text-[0.625rem] text-paper/60" aria-hidden="true">
        less {[0.06, 0.25, 0.5, 0.8].map((o) => <span key={o} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: `rgb(251 191 36 / ${o})` }} />)} more
      </p>
    </Deck>
  );
}
function Row({ w, list, base, todayIdx }) {
  return (
    <>
      <span className="self-center font-mono text-[0.6875rem] text-paper/60">W{w}</span>
      {list.map((d, i) => {
        const idx = base + i;
        const f = d.total ? d.done / d.total : 0;
        const future = todayIdx >= 0 && idx > todayIdx;
        return (
          <span key={d.day} title={`Week ${w} ${d.day}: ${d.done} of ${d.total} blocks ticked`}
            className={`aspect-[5/3] rounded-md ${idx === todayIdx ? 'ring-2 ring-electric ring-offset-2 ring-offset-abyss' : ''} ${future ? 'border border-dashed border-white/10' : ''}`}
            style={{ background: future ? 'transparent' : f ? `rgb(251 191 36 / ${0.2 + f * 0.65})` : 'rgb(249 250 251 / 0.06)' }} />
        );
      })}
    </>
  );
}

function Flagship({ steps, done, className, fold }) {
  const current = steps.find((s) => !done.includes(Number(s[0])));
  return (
    <Deck title="Flagship · AI dashboard vs engineered" action={['#/projects', 'Project']} className={className} fold={fold}>
      <ol className="grid grid-cols-11 gap-1" aria-label={`${done.length} of ${steps.length} flagship steps done`}>
        {steps.map(([n, name]) => {
          const ok = done.includes(Number(n));
          const now = current?.[0] === n;
          return (
            <li key={n} title={`Step ${n}: ${name}`} className="min-w-0">
              <span className={`block h-2.5 rounded-full ${ok ? 'bg-electric' : now ? 'bg-paper/70' : 'bg-white/10'}`} />
              <span className={`mt-1.5 block text-center font-mono text-[0.625rem] ${ok || now ? 'text-paper' : 'text-paper/60'}`}>{n}<span className="sr-only">: {name}{ok ? ', done' : now ? ', current' : ''}</span></span>
            </li>
          );
        })}
      </ol>
      {current && (
        <div className="mt-4 rounded-xl bg-white/[0.04] p-3">
          <p className="label-mono text-electric">Step {current[0]} · week {current[2]}</p>
          <p className="mt-1 font-display text-lg font-[650] leading-snug">{current[1]}</p>
          <p className="md-dark mt-1 text-[0.8125rem] leading-relaxed text-paper/70"><MdInline>{current[3]}</MdInline></p>
        </div>
      )}
    </Deck>
  );
}

function FeedMix({ items, names, fold }) {
  const counts = Object.entries(items.reduce((m, i) => { (i.categories ?? []).forEach((c) => (m[c] = (m[c] ?? 0) + 1)); return m; }, {})).sort((a, b) => b[1] - a[1]);
  const max = counts[0]?.[1] ?? 1;
  return (
    <Deck title="Feed mix" action={['#/radar', 'Feed']} fold={fold}>
      <ul className="space-y-2">
        {counts.slice(0, 6).map(([c, n]) => (
          <li key={c} className="grid grid-cols-[minmax(0,1fr)_2rem] items-center gap-2 text-[0.8125rem]">
            <span className="min-w-0">
              <span className="block truncate text-paper/80"><span className="mr-1.5 font-mono text-electric">{c}</span>{names?.[c] ?? c}</span>
              <span aria-hidden="true" className="mt-1 block h-1 rounded-full bg-electric/80" style={{ width: `${(n / max) * 100}%` }} />
            </span>
            <span className="text-right font-mono text-xs">{n}</span>
          </li>
        ))}
      </ul>
    </Deck>
  );
}

function GapMonitor({ gaps, critical }) {
  const open = gaps.filter((g) => g.status === 'open');
  const closed = gaps.filter((g) => g.status === 'closed');
  return (
    <Deck title="Gap monitor" action={['#/gaps/new', 'Log a gap']}>
      {critical.length ? (
        <ul className="space-y-2">
          {critical.slice(0, 3).map((g) => (
            <li key={g.slug} className="rounded-lg border border-[#FCA5A5]/30 bg-[#FCA5A5]/10 p-2.5 text-sm">
              <span className="label-mono text-[#FCA5A5]">{label(g.gap_type)} · blocks {g.source}</span>
              <span className="mt-0.5 block font-medium">{g.missing}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#6EE7B7]/15 text-[#6EE7B7]">✓</span>
          <p className="text-sm text-paper/75"><span className="font-semibold text-paper">Clear to publish.</span> Log a gap after every exercise and video so this stays honest.</p>
        </div>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-3">
        <div className="flex flex-col-reverse"><dt className="label-mono text-[0.625rem] text-paper/60">Open</dt><dd className="font-display text-2xl font-[650]">{open.length}</dd></div>
        <div className="flex flex-col-reverse"><dt className="label-mono text-[0.625rem] text-paper/60">Closed</dt><dd className="font-display text-2xl font-[650]">{closed.length}</dd></div>
      </dl>
    </Deck>
  );
}

// Ten statuses as columns; the bar height is the share of topics in it.
function PipelineBars({ topics, statuses }) {
  const n = statuses.map((s) => topics.filter((t) => t.status === s).length);
  const max = Math.max(...n, 1);
  return (
    <ol className="grid grid-cols-5 gap-x-2.5 gap-y-5">
      {statuses.map((s, i) => (
        <li key={s} className="min-w-0">
          <a href="#/topics" className="group block">
            <span aria-hidden="true" className="flex h-16 items-end rounded-md bg-white/[0.04] p-1">
              <span className={`w-full rounded-[4px] ${n[i] ? 'bg-electric' : ''}`} style={{ height: n[i] ? `${Math.max((n[i] / max) * 100, 8)}%` : 0 }} />
            </span>
            <span className="mt-1.5 block font-display text-lg font-[650] leading-none tabular-nums">{n[i]}</span>
            <span className="mt-0.5 block text-[0.6875rem] leading-tight text-paper/70 group-hover:text-paper">{label(s)}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

function VideoFunnel({ videos, statuses }) {
  const max = Math.max(...statuses.map((s) => videos.filter((v) => v.status === s).length), 1);
  return (
    <Deck title="Video funnel" action={['#/pipeline', 'Production']} fold>
      <ul className="space-y-1.5">
        {statuses.map((s) => {
          const n = videos.filter((v) => v.status === s).length;
          return (
            <li key={s} className="grid grid-cols-[4.75rem_minmax(0,1fr)_1.5rem] items-center gap-2 text-[0.8125rem]">
              <span className="text-paper/75">{label(s)}</span>
              <span aria-hidden="true" className="flex h-4 rounded bg-white/[0.04]">
                <span className={`h-full rounded ${s === 'published' ? 'bg-[#6EE7B7]' : 'bg-electric'}`} style={{ width: `${(n / max) * 100}%` }} />
              </span>
              <span className="text-right font-mono text-xs font-semibold">{n}</span>
            </li>
          );
        })}
      </ul>
    </Deck>
  );
}

function Roadmap({ roadmap, cycle, clock, className }) {
  if (!roadmap) return null;
  // With a planner start date, every cycle gets real dates (cycles are back to back, cycle_weeks long).
  const first = clock.plan?.weeks[0]?.cycle ?? 1;
  const span = (n) => {
    if (!clock.start) return null;
    const a = new Date(clock.start); a.setDate(a.getDate() + (n - first) * roadmap.cycle_weeks * 7);
    const b = new Date(a); b.setDate(b.getDate() + roadmap.cycle_weeks * 7 - 1);
    return `${fmtDate(a, { day: 'numeric', month: 'short' })} – ${fmtDate(b, { day: 'numeric', month: 'short' })}`;
  };
  return (
    <Deck title="Roadmap · cycles 1–10" action={['#/curriculum', 'Curriculum']} className={className} fold>
      <div className="scroll-quiet -mx-1 overflow-x-auto px-1 pb-1" tabIndex={0} aria-label="Roadmap, scrollable">
        <ol className="grid min-w-[60rem] grid-cols-10 gap-2 xl:min-w-0 xl:grid-cols-5">
          {roadmap.cycles.map((c) => {
            const now = c.n === cycle;
            const past = c.n < cycle;
            return (
              <li key={c.n} className={`relative rounded-xl border p-3 ${now ? 'border-electric bg-electric/10' : past ? 'border-white/10 bg-white/[0.06]' : 'border-white/10'}`}>
                <span className={`block h-1 rounded-full ${now ? 'bg-electric' : past ? 'bg-paper/60' : 'bg-white/10'}`} />
                <span className={`label-mono mt-2 block ${now ? 'text-electric' : 'text-paper/60'}`}>C{c.n} · wk {c.weeks}</span>
                {span(c.n) && <span className="mt-0.5 block font-mono text-[0.6875rem] text-paper/75">{span(c.n)}</span>}
                <span className="mt-1 line-clamp-3 block text-[0.75rem] leading-snug text-paper/85">{c.theme}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </Deck>
  );
}

// Getting started: each step ticks itself off from real data; the strip disappears once all are done.
function FirstSteps({ records, ticks, clock }) {
  const steps = [
    ['Set the cycle start date', clock.phase !== 'unset', '#/planner'],
    ['Tick your first block', Object.keys(ticks ?? {}).length > 0, '#/planner'],
    ['Log your first gap', (records.gap ?? []).length > 0, '#/gaps/new'],
    ['Log your first assessment', (records.assessment ?? []).length > 0, '#/assessments/new'],
    ['Keep your first Radar update', (records.update ?? []).length > 0, '#/radar'],
    ['Write your first weekly review', (records.review ?? []).some((r) => r.period === 'weekly'), '#/planner'],
    ['Publish or schedule a video', (records.video ?? []).some((v) => v.status === 'published' || v.scheduled_for), '#/archive'],
  ];
  const done = steps.filter(([, ok]) => ok).length;
  if (done === steps.length) return null;
  const next = steps.findIndex(([, ok]) => !ok);
  return (
    <section aria-labelledby="first-steps" className="relative mt-5 rounded-2xl border border-electric/40 bg-electric/[0.06] p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="first-steps" className="font-display text-lg font-[650]">Getting started</h2>
        <p className="font-mono text-xs text-paper/70">{done} of {steps.length} done</p>
      </div>
      <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-7">
        {steps.map(([t, ok, href], i) => (
          <li key={t}>
            <a href={href} className={`flex h-full items-start gap-2.5 rounded-xl p-3 text-sm transition-colors ${ok ? 'bg-white/[0.04] text-paper/60' : i === next ? 'bg-electric text-ink shadow-lift' : 'bg-white/[0.06] text-paper hover:bg-white/10'}`}>
              <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[0.6875rem] font-bold ${ok ? 'bg-[#6EE7B7] text-ink' : i === next ? 'bg-ink text-electric' : 'ring-1 ring-white/30'}`}>{ok ? '✓' : i + 1}</span>
              <span className={`leading-snug ${ok ? 'line-through decoration-white/30' : 'font-semibold'}`}>{t}<span className="sr-only">{ok ? ' (done)' : i === next ? ' (next)' : ''}</span></span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}

// P-12 first run: three steps that make the dashboard come alive, ticked off as they happen; hidden when done or dismissed.
function FirstRun({ records, clock, ticks }) {
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('clovert.guideDone') === '1'; } catch { return false; } });
  const steps = [
    ['Set the day your cycle starts', 'The planner counts weeks and days from it; everything dated follows.', '#/planner', clock.phase !== 'unset'],
    ['Tick your first block', 'Open today in the planner, start its timer, tick it when done. The streak and progress start here.', '#/planner/today', Object.values(ticks ?? {}).some((t) => Object.values(t).some(Boolean))],
    ['Log your first assessment', 'A level only changes with evidence. One assessment fills the competency matrix and the level meters.', '#/assessments/new', (records.assessment ?? []).length > 0],
  ];
  const done = steps.filter((s) => s[3]).length;
  if (hidden || done === steps.length) return null;
  const dismiss = () => { try { localStorage.setItem('clovert.guideDone', '1'); } catch { /* storage blocked */ } setHidden(true); };
  return (
    <section aria-labelledby="first-run-h" className="mb-6 rounded-2xl border border-electric bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="label-mono text-electric-600">Getting started · {done} of {steps.length}</p>
          <h2 id="first-run-h" className="mt-1 font-display text-card font-[650] text-ink">Three steps and the dashboard comes alive</h2>
        </div>
        <button type="button" onClick={dismiss} className="text-xs font-semibold text-muted hover:text-ink">Hide this guide</button>
      </div>
      <ol className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {steps.map(([title, why, href, ok], i) => (
          <li key={title} className={`rounded-xl border p-3 ${ok ? 'border-ok/30 bg-ok/5' : 'border-line'}`}>
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[0.6875rem] font-bold ${ok ? 'bg-ok text-paper' : 'bg-navy-50 text-navy'}`}>{ok ? '✓' : i + 1}</span>
              {title}<span className="sr-only">{ok ? ' (done)' : ''}</span>
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{why}</p>
            {!ok && <a href={href} className="mt-2 inline-block text-xs font-semibold text-navy hover:underline">Do it now →</a>}
          </li>
        ))}
      </ol>
    </section>
  );
}
