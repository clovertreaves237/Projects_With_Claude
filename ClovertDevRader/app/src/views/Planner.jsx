import { useState } from 'react';
import { PageHeader, Panel, Empty, Badge } from '../components/ui.jsx';
import Card from '../components/Card.jsx';
import Modal from '../components/Modal.jsx';
import { usePlanClock, dateOfPlanDay, mondayOf, planDays, streak, fmtMinutes, blockHours } from '../lib/plan.js';
import { useProgress, setTicks, startSession, stopSession, activeSession, minutesSpent } from '../lib/progress.js';
import ReviewDialog from '../components/ReviewDialog.jsx';
import { ActivityCalendar } from '../components/Charts.jsx';
import { celebrate } from '../components/Toaster.jsx';
import { useContext, useEffect, useRef } from 'react';
import { SlugContext } from '../lib/slugs.js';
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
const DAY_NAMES = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const STATUS = { done: ['Done', 'ok'], today: ['Today', 'electric'], partial: ['Partly done', 'electric'], missed: ['Missed', 'critical'], upcoming: ['Upcoming', 'navy'], unscheduled: ['Not dated', 'muted'] };
// A day's one-line summary: the topic it opens with ("Visual hierarchy"), else its first sentence, shortened.
const summary = (d, slugs) => {
  const raw = String(d.study ?? '');
  const lead = raw.match(/^\s*\[\[([\w-]+)\]\]/);
  if (lead) { const r = slugs?.get(lead[1]); return r?.name ?? r?.title ?? lead[1].replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()); }
  const plain = raw.replace(/\[\[([\w-]+)\]\]/g, (_, x) => slugs?.get(x)?.name ?? x).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').replace(/\s*\([^)]*\)/g, '');
  const first = plain.split(/\.\s|;\s|\.$/)[0].trim();
  if (first.length <= 110) return first || 'Plan day';
  return `${first.slice(0, 108).replace(/\s+\S*$/, '')}…`;
};
// The line under it: target level and the day's hours, e.g. "Target Hierarchy L1 · 4 h".
const dayLine = (d) => (d.day === 'Sun' ? 'Weekly review · 1–1.5 h' : `${d.level && d.level !== '—' ? `Target ${d.level.replace(/\s*\(.*\)$/, '')} · ` : ''}4 h`);
const nextMonday = (from) => { const d = mondayOf(from); d.setDate(d.getDate() + 7); return d; };

export default function Planner({ records, param, reload, videos = records.video ?? [] }) {
  const writable = useWritable();
  const [reviewing, setReviewing] = useState(false);
  const clock = usePlanClock(records.plan);
  const plan = records.plan;
  // #/planner/today (the top bar's Resume) opens today's day panel; #/planner/<n> opens week n.
  const [weekSel, setWeekSel] = useState(() => (param === 'today' && clock.phase === 'during' ? clock.weekN : Number(param) > 0 ? Number(param) : null));
  const [daySel, setDaySel] = useState(() => (param === 'today' && clock.phase === 'during' ? clock.dayName : null));
  const slugs = useContext(SlugContext);
  const { ticks, saved, sessions } = useProgress();
  const running = activeSession({ sessions });
  // Live minutes while a block's timer runs.
  const [, tickClock] = useState(0);
  useEffect(() => { if (!running) return undefined; const t = setInterval(() => tickClock((n) => n + 1), 30_000); return () => clearInterval(t); }, [running]);
  const days = planDays(plan, ticks);
  const run = streak(days, clock);
  // Celebrate a streak milestone once, when ticking takes the streak up to it.
  const prev = useRef(run?.current ?? 0);
  useEffect(() => {
    const now = run?.current ?? 0;
    if (now > prev.current && [3, 7, 14, 21, 30, 50, 100].includes(now)) celebrate(`${now}-day streak. Keep it going.`);
    prev.current = now;
  }, [run?.current]); // eslint-disable-line react-hooks/exhaustive-deps
  // Keyboard shortcuts (P-11): one listener for the page's life; the handler is refreshed every render (keyRef).
  const keyRef = useRef(null);
  const [keysOpen, setKeysOpen] = useState(false);
  useEffect(() => { const h = (e) => keyRef.current?.(e); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, []);
  if (!plan) return (<><PageHeader eyebrow="Command" title="Weekly planner" /><Empty title="No cycle plan found" file="docs/cycle-1-plan.md">The planner reads the newest <code className="font-mono">docs/cycle-N-plan.md</code>. Check that its frontmatter parses, then run <code className="font-mono">npm run data</code>.</Empty></>);

  const weekN = weekSel ?? (clock.phase === 'during' ? clock.weekN : 1);
  const week = plan.weeks[weekN - 1];
  const cyc = plan.cycles.find((c) => c.cycle === week.cycle) ?? plan.cycles[0];
  const weekly = (records.review ?? []).filter((r) => r.period === 'weekly').sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  // Ticking a block also stops its timer.
  // P-11 keyboard: ← → days, [ ] weeks, T today, 1 2 3 tick blocks, S start/pause, ? the list (listener set up above).
  keyRef.current = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
      const order = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const w = weekSel ?? (clock.phase === 'during' ? clock.weekN : 1);
      const k = e.key;
      if (k === '?') { e.preventDefault(); setKeysOpen(true); return; }
      if (k === '[' || k === ']') { e.preventDefault(); setWeekSel(Math.min(plan.weeks.length, Math.max(1, w + (k === ']' ? 1 : -1)))); return; }
      if (k.toLowerCase() === 't' && clock.phase === 'during') { e.preventDefault(); setWeekSel(clock.weekN); setDaySel(clock.dayName); return; }
      if (k === 'ArrowLeft' || k === 'ArrowRight') {
        if (!daySel) return;
        e.preventDefault();
        const i = order.indexOf(daySel) + (k === 'ArrowRight' ? 1 : -1);
        if (i < 0 && w > 1) { setWeekSel(w - 1); setDaySel('Sun'); } else if (i > 6 && w < plan.weeks.length) { setWeekSel(w + 1); setDaySel('Mon'); } else if (i >= 0 && i <= 6) setDaySel(order[i]);
        return;
      }
      if (!daySel) return;
      const wk = plan.weeks[w - 1]; const id = `c${wk.cycle}-w${w}-${daySel}`;
      const keys = daySel === 'Sun' ? ['study'] : ['study', 'produce', 'records'];
      if (['1', '2', '3'].includes(k) && keys[Number(k) - 1]) { e.preventDefault(); toggle(id, keys[Number(k) - 1]); return; }
      if (k.toLowerCase() === 's') {
        e.preventDefault();
        if (running) stopSession(); else { const next = keys.find((b) => !ticks[id]?.[b]); if (next) startSession(id, next); }
      }
  };
  const toggle = (id, k) => { if (!ticks[id]?.[k] && running?.tick === id && running.block === k) stopSession(); setTicks((t) => ({ ...t, [id]: { ...t[id], [k]: !t[id]?.[k] } })); };
  const spent = (id, k) => minutesSpent(sessions, (x) => x.tick === id && (!k || x.block === k));
  const weekSpent = (n, cycle) => minutesSpent(sessions, (x) => x.tick.startsWith(`c${cycle}-w${n}-`));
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
  // One day's state: done (every block ticked), partial, missed (past with nothing ticked), today, upcoming.
  const dayInfo = (d, n) => {
    const date = clock.start ? dateOfPlanDay(clock.start, n, d.day) : null;
    const today = clock.phase === 'during' && clock.weekN === n && clock.dayName === d.day;
    const past = !!(clock.today && date && date < clock.today);
    const id = `c${week.cycle}-w${n}-${d.day}`;
    const keys = d.day === 'Sun' ? ['study'] : ['study', 'produce', 'records'];
    const done = keys.filter((k) => ticks[id]?.[k]).length;
    const status = done === keys.length ? 'done' : today ? 'today' : past ? (done ? 'partial' : 'missed') : done ? 'partial' : date ? 'upcoming' : 'unscheduled';
    return { date, today, past, id, keys, done, total: keys.length, status, rel: date ? releases.get(iso(date)) ?? [] : [], ms: milestone(n, d.day) };
  };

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
                <span className={`label-mono min-w-0 truncate whitespace-nowrap ${on ? 'text-electric' : 'text-faint'}`}>Week {w.n} · Cycle {w.cycle}</span>
                <span className={`shrink-0 whitespace-nowrap rounded-full px-1.5 text-[0.625rem] font-semibold uppercase leading-4 tracking-wide ${tone}`}>{st.state === 'unscheduled' ? 'Set date' : st.state}</span>
              </span>
              <span className={`mt-1 block truncate whitespace-nowrap font-mono text-xs ${on ? 'text-paper/80' : 'text-muted'}`}>{range(st)}{st.start && st.state !== 'upcoming' ? ` · ${st.done}/${st.total} blocks` : ''}{weekSpent(w.n, w.cycle) >= 1 ? ` · ${fmtMinutes(weekSpent(w.n, w.cycle))}` : ''}</span>
              <span className="mt-1 line-clamp-2 block text-sm font-medium leading-snug">{w.title.replace(/\s*\(.*\)$/, '')}</span>
            </button>
          );
        })}
      </div>
      <p className="mb-6 text-right"><a href="#/curriculum" className="text-xs font-semibold text-navy hover:underline">Cycles 3–10 are on the roadmap →</a></p>

      <h2 className="sr-only">Days of week {weekN}</h2>
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {week.days.map((d) => {
          const info = dayInfo(d, weekN);
          const meta = (info.rel.length > 0 || info.ms) && <Badge tone="electric">{info.ms ? 'Milestone' : 'Release'}</Badge>;
          return (
            <li key={d.day} aria-current={info.today ? 'date' : undefined}>
              <Card current={info.today} muted={info.past} onOpen={() => setDaySel(d.day)}
                eyebrow={<>{DAY_NAMES[d.day]}{info.date && <span className="text-faint"> · {fmtDate(info.date, { day: 'numeric', month: 'short' })}</span>}</>}
                aside={<Badge tone={STATUS[info.status][1]} dot>{STATUS[info.status][0]}</Badge>}
                title={summary(d, slugs)}
                line={dayLine(d)}
                meta={<><span className="whitespace-nowrap font-mono text-xs text-muted">{info.done}/{info.total} blocks</span>{meta}</>} />
            </li>
          );
        })}
      </ol>
      {daySel && (() => {
        const d = week.days.find((x) => x.day === daySel);
        const info = dayInfo(d, weekN);
        const light = d.day === 'Sun';
        const all = info.keys.every((k) => ticks[info.id]?.[k]);
        return (
          <Modal side eyebrow={`Cycle ${week.cycle} · Week ${weekN}${info.date ? ` · ${fmtDate(info.date, { weekday: 'long', day: 'numeric', month: 'long' })}` : ''}`} title={summary(d, slugs)} onClose={() => setDaySel(null)}
            footer={<><Badge tone={STATUS[info.status][1]} dot>{STATUS[info.status][0]}</Badge>
              <button type="button" onClick={() => setTicks((t) => ({ ...t, [info.id]: Object.fromEntries(info.keys.map((k) => [k, !all])) }))}
                className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900">{all ? 'Untick the day' : 'Mark the whole day done'}</button></>}>
            {d.level && d.level !== '—' && <p className="mb-4 text-sm"><span className="label-mono mr-2 text-faint">Target</span>{d.level}</p>}
            {info.date && (() => { const day = fmtIso(info.date); const done = (records.experiment ?? []).flatMap((x) => Object.entries(x.steps_log ?? {}).filter(([, t]) => String(t).startsWith(day)).map(([n, t]) => ({ x, n, t }))); return done.length ? <ul className="mb-4 space-y-1 text-sm" aria-label="Project steps done this day">{done.map(({ x, n, t }) => <li key={`${x.slug}-${n}`} className="flex gap-2"><span aria-hidden="true" className="text-ok">✓</span><span><a href={`#/${x.kind === 'project' ? 'projects' : 'ai-lab'}`} className="font-semibold text-navy hover:underline">Step {n}</a> of “{x.question}” at {String(t).slice(11, 16)}</span></li>)}</ul> : null; })()}
            {(() => { const own = sessions.filter((x) => x.tick === info.id); if (!own.length) return null; const first = own.reduce((a, b) => (a.start < b.start ? a : b)); return <p className="mb-4 text-sm text-muted"><span className="label-mono mr-2 text-faint">Work</span>started {new Date(first.start).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · {fmtMinutes(spent(info.id))} spent · {own.length} interval{own.length === 1 ? '' : 's'}</p>; })()}
            <div className="space-y-3">
              {[['study', light ? 'Weekly review' : 'Study / build', light ? '1–1.5 h' : '2.5 h', d.study], ...(light ? [] : [['produce', 'Produce', '1 h', d.produce], ['records', 'Deliverable', '0.5 h', d.deliverable]])].map(([k, name, time, text]) => (
                <Block key={k} on={ticks[info.id]?.[k]} toggle={() => toggle(info.id, k)} name={name} time={time} spent={spent(info.id, k)} planned={blockHours(d.day, k) * 60}
                  running={running?.tick === info.id && running.block === k} onStart={() => startSession(info.id, k)} onPause={() => stopSession()}>{text}</Block>
              ))}
            </div>
            {(info.rel.length > 0 || info.ms) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {info.rel.map((v) => (
                  <a key={v.slug} href="#/archive" className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${v.status === 'published' ? 'bg-ok/8 text-ok ring-ok/30' : 'bg-electric-50 text-ink ring-electric'}`}>
                    <span aria-hidden="true">▶</span>{v.status === 'published' ? 'Published' : `Release ${String(v.scheduled_for).slice(11, 16)}`}: {v.title}
                  </a>
                ))}
                {info.ms && <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-2.5 py-1 text-xs font-semibold text-paper"><span aria-hidden="true" className="text-electric">◆</span>Cycle milestone: {info.ms}</span>}
              </div>
            )}
            <p className="mt-5 text-xs leading-relaxed text-faint">Tick a block when it is done; stop when it is done, unused time is a buffer, not a debt. Ticks feed the streak, the dashboard progress and the activity calendar.</p>
          </Modal>
        );
      })()}
      <p className="mt-3 text-xs text-faint">Start a block's timer when you begin; it pauses itself after 10 minutes without activity and stops when you tick the block, so time spent is real working time. {saved === 'file' ? 'Ticks, timers and the start date are saved to progress/plan.json (commit it to keep your history).' : 'Ticks are saved in this browser (run npm run dev to save them to progress/plan.json).'} They track your day; evidence of learning still goes in the records. Stop when the block is done: unused time is a buffer, not a debt.</p>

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
      <p className="mt-6 text-xs text-faint">Keyboard: <button type="button" onClick={() => setKeysOpen(true)} className="font-semibold text-navy hover:underline" aria-keyshortcuts="?">shortcuts (?)</button></p>
      {keysOpen && (
        <Modal title="Planner shortcuts" eyebrow="Weekly planner" onClose={() => setKeysOpen(false)}>
          <dl className="divide-y divide-line">{[['← →', 'Previous / next day (with a day open)'], ['[ ]', 'Previous / next week'], ['T', 'Open today'], ['1 2 3', 'Tick study, produce, deliverable in the open day'], ['S', 'Start the next block\'s timer, or pause the running one'], ['Esc', 'Close the day'], ['?', 'This list']].map(([k, v]) => <div key={k} className="grid grid-cols-[6rem_1fr] gap-3 py-2 text-sm"><dt className="font-mono font-semibold text-ink">{k}</dt><dd className="text-muted">{v}</dd></div>)}</dl>
        </Modal>
      )}
      {reviewing && <ReviewDialog records={records} period="weekly" writable={writable} onClose={() => setReviewing(false)} onDone={() => { setReviewing(false); reload?.(); }} />}
    </>
  );
}

function Block({ name, time, children, on, toggle, spent = 0, planned, running, onStart, onPause }) {
  return (
    <div className={`rounded-xl p-3 transition-colors ${running ? 'bg-electric-50 ring-1 ring-electric' : on ? 'bg-ok/5' : 'bg-paper'}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="label-mono text-navy">{name} <span className="text-faint">· {time}{spent >= 1 ? ` · ${fmtMinutes(spent)} spent` : ''}</span></p>
        {!on && onStart && (running
          ? <button type="button" onClick={onPause} className="ml-auto whitespace-nowrap rounded-lg bg-navy px-2.5 py-1 text-xs font-semibold text-paper hover:bg-navy-900">Pause<span className="sr-only"> {name}</span></button>
          : <button type="button" onClick={onStart} className="ml-auto whitespace-nowrap rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-navy hover:bg-navy-50">{spent >= 1 ? 'Continue' : 'Start'}<span className="sr-only"> {name}</span></button>)}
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
      <p className="mt-1 flex items-baseline gap-2"><span className="font-display text-stat font-[650] tabular-nums text-navy">{run.current}</span><span className="text-xs text-muted">day{run.current === 1 ? '' : 's'} · best {run.best}</span></p>
      <p className={`mt-1 text-[0.6875rem] ${run.todayDone ? 'text-ok' : 'text-electric-600'}`}>{run.todayDone ? 'Today is ticked' : run.started ? 'Tick a block today to keep it' : 'Tick your first block to start'}</p>
    </div>
  );
}
