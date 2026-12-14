import { useState } from 'react';
import { PageHeader, Panel, Empty, PanelLink } from '../components/ui.jsx';
import { usePlanClock, dateOfPlanDay, mondayOf, planDays, streak } from '../lib/plan.js';
import { useProgress, setTicks } from '../lib/progress.js';
import ReviewDialog from '../components/ReviewDialog.jsx';
import { ActivityCalendar } from '../components/Charts.jsx';
import { celebrate } from '../components/Toaster.jsx';
import { useEffect, useRef } from 'react';
import { useWritable } from '../lib/api.js';
import { MdInline } from '../lib/md.jsx';
import { fmtDate } from '../lib/format.js';

// Weekly planner (WS-01 #15): the current cycle plan, day by day, with today highlighted.
// The weekly review's next actions sit alongside it.
const BLOCKS = [['study', 'Study / build', '2.5 h'], ['produce', 'Produce', '1 h'], ['records', 'Records / Radar', '0.5 h']];

// A week's state against the calendar: done, now, behind (passed with under half its blocks ticked), upcoming.
function weekStates(plan, days, clock) {
  return plan.weeks.map((w) => {
    const list = days.filter((d) => d.week === w.n);
    const done = list.reduce((s, d) => s + d.done, 0);
    const total = list.reduce((s, d) => s + d.total, 0);
    const start = clock.start ? dateOfPlanDay(clock.start, w.n, 'Mon') : null;
    const end = clock.start ? dateOfPlanDay(clock.start, w.n, 'Sun') : null;
    const state = !start ? 'unscheduled' : clock.today < start ? 'upcoming' : clock.today <= end ? 'now' : done / total >= 0.5 ? 'done' : 'behind';
    return { n: w.n, start, end, done, total, state };
  });
}
const nextMonday = (from) => { const d = mondayOf(from); d.setDate(d.getDate() + 7); return d; };

export default function Planner({ records, param, reload, videos = records.video ?? [] }) {
  const writable = useWritable();
  const [reviewing, setReviewing] = useState(false);
  const clock = usePlanClock(records.plan);
  const plan = records.plan;
  const [weekSel, setWeekSel] = useState(() => (Number(param) > 0 ? Number(param) : null));
  const { ticks, saved } = useProgress();
  const days = planDays(plan, ticks);
  const run = streak(days, clock);
  // Celebrate a streak milestone once, when ticking takes the streak up to it.
  const prev = useRef(run?.current ?? 0);
  useEffect(() => {
    const now = run?.current ?? 0;
    if (now > prev.current && [3, 7, 14, 21, 30, 50, 100].includes(now)) celebrate(`${now}-day streak. Keep it going.`);
    prev.current = now;
  }, [run?.current]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!plan) return (<><PageHeader eyebrow="Command" title="Weekly planner" /><Empty title="No cycle plan found" file="docs/cycle-1-plan.md">The planner reads the newest <code className="font-mono">docs/cycle-N-plan.md</code>. Check that its frontmatter parses, then run <code className="font-mono">npm run data</code>.</Empty></>);

  const weekN = weekSel ?? (clock.phase === 'during' ? clock.weekN : 1);
  const week = plan.weeks[weekN - 1];
  const cyc = plan.cycles.find((c) => c.cycle === week.cycle) ?? plan.cycles[0];
  const weekly = (records.review ?? []).filter((r) => r.period === 'weekly').sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  const toggle = (id, k) => setTicks((t) => ({ ...t, [id]: { ...t[id], [k]: !t[id]?.[k] } }));
  const states = weekStates(plan, days, clock);
  const behind = states.find((w) => w.state === 'behind');
  const anchor = behind ? (clock.today.getDay() >= 1 && clock.today.getDay() <= 3 ? mondayOf(clock.today) : nextMonday(clock.today)) : null;
  // Re-plan: the first missed week starts on `anchor`; ticks stay with their plan week.
  const replan = () => { const d = new Date(anchor); d.setDate(d.getDate() - (behind.n - 1) * 7); clock.setStart(fmtIso(d)); setWeekSel(behind.n); };
  const range = (w) => (w.start ? `${fmtDate(w.start, { day: 'numeric', month: 'short' })} – ${fmtDate(w.end, { day: 'numeric', month: 'short' })}` : 'Not scheduled');
  // What else is dated in the schedule: releases (scheduled or published) and the end-of-cycle milestones.
  const iso = (d) => fmtIso(d);
  const releases = new Map();
  for (const v of videos) {
    const at = v.status === 'published' ? String(v.publish_date ?? '').slice(0, 10) : String(v.scheduled_for ?? '').slice(0, 10);
    if (at) releases.set(at, [...(releases.get(at) ?? []), v]);
  }
  const lastWeekOf = Object.fromEntries(plan.cycles.map((c) => [c.cycle, Math.max(...plan.weeks.filter((w) => w.cycle === c.cycle).map((w) => w.n))]));
  const milestone = (n, day) => (day === 'Sun' && lastWeekOf[plan.weeks[n - 1].cycle] === n ? records.roadmap?.cycles.find((c) => c.n === plan.weeks[n - 1].cycle)?.milestone : null);

  return (
    <>
      <PageHeader eyebrow="Command · Section 15" title="Weekly planner"
        aside={<>{run && <StreakCard run={run} />}<StartDate clock={clock} /></>}>
        <span className="label-mono mr-2 text-navy">Cycle {cyc.cycle} goal</span><MdInline>{cyc.goal}</MdInline>
      </PageHeader>

      {behind && (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-electric bg-electric-50 px-4 py-3">
          <p className="text-sm"><span className="font-semibold">Week {behind.n} ({range(behind)}) has passed with {behind.done} of {behind.total} blocks ticked.</span> Re-plan so week {behind.n} starts <span className="font-semibold">Monday {fmtDate(anchor, { day: 'numeric', month: 'short' })}</span>; every later week, release and milestone moves with it. Ticked blocks are kept.</p>
          <button type="button" onClick={replan} className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900">Re-plan from week {behind.n}</button>
        </div>
      )}
      <div className="mb-2 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label="Plan weeks">
        {plan.weeks.map((w) => {
          const st = states[w.n - 1];
          const on = w.n === weekN;
          const tone = { now: 'bg-electric text-ink', done: 'bg-ok text-paper', behind: 'bg-critical text-paper', upcoming: on ? 'bg-white/15 text-paper' : 'bg-navy-50 text-navy', unscheduled: on ? 'bg-white/15 text-paper' : 'bg-paper text-muted' }[st.state];
          return (
            <button key={w.n} type="button" aria-pressed={on} onClick={() => setWeekSel(w.n)}
              className={`h-full min-w-0 rounded-xl px-4 py-3 text-left ring-1 ring-inset transition-colors ${on ? 'bg-navy text-paper ring-navy' : 'bg-white text-ink ring-line hover:ring-navy/30'}`}>
              <span className="flex items-center justify-between gap-2">
                <span className={`label-mono ${on ? 'text-electric' : 'text-faint'}`}>Cycle {w.cycle} · Week {w.n}</span>
                <span className={`shrink-0 whitespace-nowrap rounded-full px-1.5 text-[0.625rem] font-semibold uppercase leading-4 tracking-wide ${tone}`}>{st.state === 'unscheduled' ? 'Set date' : st.state}</span>
              </span>
              <span className={`mt-1 block font-mono text-xs ${on ? 'text-paper/80' : 'text-muted'}`}>{range(st)}{st.start && st.state !== 'upcoming' ? ` · ${st.done}/${st.total} blocks` : ''}</span>
              <span className="mt-1 line-clamp-2 block text-sm font-medium leading-snug">{w.title.replace(/\s*\(.*\)$/, '')}</span>
            </button>
          );
        })}
      </div>
      <p className="mb-6 text-right"><a href="#/curriculum" className="text-xs font-semibold text-navy hover:underline">Cycles 3–10 are on the roadmap →</a></p>

      <ol className="space-y-3">
        {week.days.map((d) => {
          const today = clock.phase === 'during' && clock.weekN === weekN && clock.dayName === d.day;
          const date = clock.start ? dateOfPlanDay(clock.start, weekN, d.day) : null;
          const past = clock.today && date && date < clock.today;
          const id = `c${week.cycle}-w${weekN}-${d.day}`;
          const light = d.day === 'Sun';
          return (
            <li key={d.day} aria-current={today ? 'date' : undefined}
              className={`relative grid grid-cols-1 gap-4 rounded-2xl border p-4 shadow-card md:grid-cols-[7rem_minmax(0,1fr)] md:p-5 ${today ? 'border-electric bg-white ring-4 ring-electric/25' : past ? 'border-line bg-paper shadow-none' : 'border-line bg-white'}`}>
              <div className="flex items-baseline gap-3 md:block">
                <p className={`font-display text-3xl font-[650] leading-none ${today ? 'text-navy' : 'text-ink'}`}>{d.day}</p>
                {date && <p className="font-mono text-xs text-faint md:mt-1">{fmtDate(date, { day: 'numeric', month: 'short' })}</p>}
                {today && <p className="label-mono text-electric-600 md:mt-2">Today</p>}
                {past && !today && <p className="label-mono text-faint md:mt-2">Past</p>}
                {d.level && d.level !== '—' && <p className="mt-0 text-xs text-muted md:mt-3"><span className="label-mono block text-faint">Target</span>{d.level}</p>}
              </div>
              <div className={`grid gap-4 ${light ? '' : 'lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)]'}`}>
                <Block on={ticks[id]?.study} toggle={() => toggle(id, 'study')} name={light ? 'Weekly review' : 'Study / build'} time={light ? '1–1.5 h' : '2.5 h'}>{d.study}</Block>
                {!light && <Block on={ticks[id]?.produce} toggle={() => toggle(id, 'produce')} name="Produce" time="1 h">{d.produce}</Block>}
                {!light && <Block on={ticks[id]?.records} toggle={() => toggle(id, 'records')} name="Deliverable" time="0.5 h">{d.deliverable}</Block>}
              </div>
              {(() => {
                const rel = date ? releases.get(iso(date)) ?? [] : [];
                const ms = milestone(weekN, d.day);
                return (rel.length > 0 || ms) && (
                  <div className="flex flex-wrap gap-2 md:col-start-2">
                    {rel.map((v) => (
                      <a key={v.slug} href="#/archive" className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${v.status === 'published' ? 'bg-ok/8 text-ok ring-ok/30' : 'bg-electric-50 text-ink ring-electric'}`}>
                        <span aria-hidden="true">▶</span>{v.status === 'published' ? 'Published' : `Release ${String(v.scheduled_for).slice(11, 16)}`}: {v.title}
                      </a>
                    ))}
                    {ms && <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-2.5 py-1 text-xs font-semibold text-paper"><span aria-hidden="true" className="text-electric">◆</span>Cycle milestone: {ms}</span>}
                  </div>
                );
              })()}
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-faint">{saved === 'file' ? 'Ticks and the start date are saved to progress/plan.json (commit it to keep your history).' : 'Ticks are saved in this browser (run npm run dev to save them to progress/plan.json).'} They track your day; evidence of learning still goes in the records. Stop when the block is done: unused time is a buffer, not a debt.</p>

      {clock.start && (
        <Panel title="Activity" className="mt-8">
          <ActivityCalendar days={days} start={clock.start} />
        </Panel>
      )}

      <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="From the last weekly review" action={<button type="button" onClick={() => setReviewing(true)} className="text-xs font-semibold text-navy hover:underline">+ Write this week's review</button>}>
          {weekly?.next_actions?.length ? (
            <>
              <p className="mb-2 text-xs text-muted">Review of {fmtDate(weekly.date)}</p>
              <ul className="space-y-1.5 text-sm">{weekly.next_actions.map((a) => <li key={a} className="flex gap-2"><span aria-hidden="true" className="text-electric-600">▸</span>{a}</li>)}</ul>
            </>
          ) : <p className="text-sm text-muted">No weekly review yet. On Sunday, <button type="button" onClick={() => setReviewing(true)} className="font-semibold text-navy underline underline-offset-2">write it here</button>: it starts from this week's ticks, gaps and assessments, and its next actions show in this panel.</p>}
        </Panel>
        <Panel title="Daily shape (Mon–Sat)">
          <ul className="space-y-3">
            {BLOCKS.map(([k, n, t], i) => (
              <li key={k} className="flex items-center gap-3 text-sm">
                <span className="h-2 rounded-full bg-navy" style={{ width: [100, 40, 20][i] }} aria-hidden="true" />
                <span className="font-medium">{n}</span><span className="font-mono text-xs text-faint">{t}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted">Sunday is light: weekly review only, no new study. Source: <code className="font-mono">{cyc.file}</code></p>
        </Panel>
      </div>
      {reviewing && <ReviewDialog records={records} period="weekly" writable={writable} onClose={() => setReviewing(false)} onDone={() => { setReviewing(false); reload?.(); }} />}
    </>
  );
}

function Block({ name, time, children, on, toggle }) {
  return (
    <div className={`rounded-xl p-3 transition-colors ${on ? 'bg-ok/5' : 'bg-paper'}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="label-mono text-navy">{name} <span className="text-faint">· {time}</span></p>
        <button type="button" onClick={toggle} aria-pressed={!!on} aria-label={`Mark ${name} ${on ? 'not done' : 'done'}`}
          className={`grid h-5 w-5 shrink-0 place-items-center rounded-md text-[0.6875rem] ring-1 ring-inset transition-colors ${on ? 'bg-ok text-paper ring-ok' : 'bg-white ring-line hover:ring-navy/40'}`}>{on ? '✓' : ''}</button>
      </div>
      <p className={`mt-1.5 text-sm leading-relaxed ${on ? 'text-muted' : 'text-ink'}`}><MdInline>{children}</MdInline></p>
    </div>
  );
}

function StartDate({ clock }) {
  const value = clock.startStr ?? '';
  return (
    <div className="rounded-2xl border border-line bg-white p-3 shadow-card">
      <label className="block">
        <span className="label-mono block text-faint">Cycle starts (Monday)</span>
        <input type="date" value={value} onChange={(e) => clock.setStart(e.target.value || null)}
          className="mt-1 rounded-lg border border-line px-2 py-1 font-mono text-sm" />
      </label>
      <p className="mt-1 max-w-56 text-[0.6875rem] text-faint">
        {!value ? 'Pick any day; it snaps to that week\'s Monday.' : clock.phase === 'before' ? `Starts in ${clock.daysUntil} d` : clock.phase === 'after' ? 'Plan finished' : `Week ${clock.weekN} · day ${clock.dayIndex + 1}`}
        {!value && <><button type="button" className="ml-1 font-semibold text-navy underline" onClick={() => clock.setStart(fmtIso(nextMonday(new Date())))}>Start next Monday</button>{new Date().getDay() >= 1 && new Date().getDay() <= 3 && <> or <button type="button" className="font-semibold text-navy underline" onClick={() => clock.setStart(fmtIso(mondayOf(new Date())))}>this week</button></>}</>}
      </p>
    </div>
  );
}
const fmtIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Daily streak: only once a start date is set; a day counts when at least one block is ticked.
function StreakCard({ run }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-3 shadow-card">
      <p className="label-mono text-faint">Daily streak</p>
      <p className="mt-1 flex items-baseline gap-2"><span className="font-display text-3xl font-[650] leading-none tabular-nums text-navy">{run.current}</span><span className="text-xs text-muted">day{run.current === 1 ? '' : 's'} · best {run.best}</span></p>
      <p className={`mt-1 text-[0.6875rem] ${run.todayDone ? 'text-ok' : 'text-electric-600'}`}>{run.todayDone ? 'Today is ticked' : run.started ? 'Tick a block today to keep it' : 'Tick your first block to start'}</p>
    </div>
  );
}
