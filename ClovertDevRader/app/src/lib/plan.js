import { useCallback, useEffect, useState } from 'react';
import { useProgress, setStart as saveStart } from './progress.js';

// Where "today" falls in the cycle plan. The start date comes from the plan's `start_date`
// frontmatter, or is set in the planner and saved to progress/plan.json (lib/progress.js).
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s) => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export const mondayOf = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

export function usePersisted(key, initial) {
  const [v, setV] = useState(() => { try { const s = localStorage.getItem(key); return s === null ? initial : JSON.parse(s); } catch { return initial; } });
  const set = useCallback((next) => setV((prev) => {
    const value = typeof next === 'function' ? next(prev) : next;
    try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
    return value;
  }), [key]);
  return [v, set];
}

export function usePlanClock(plan) {
  const { start: stored } = useProgress();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(t); }, []);
  const startStr = stored ?? (plan?.start_date ? String(plan.start_date).slice(0, 10) : null);

  const setStart = (value) => saveStart(value ? iso(mondayOf(parse(value))) : null);
  if (!plan || !startStr) return { plan, start: null, setStart, phase: 'unset' };

  const start = parse(startStr);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today - start) / 86_400_000);
  const totalDays = plan.weeks.length * 7;
  const base = { plan, start, startStr, setStart, today };
  if (diff < 0) return { ...base, phase: 'before', daysUntil: -diff };
  if (diff >= totalDays) return { ...base, phase: 'after', daysSince: diff - totalDays + 1 };
  const weekN = Math.floor(diff / 7) + 1;
  const dayName = DAYS[diff % 7];
  const week = plan.weeks[weekN - 1];
  return { ...base, phase: 'during', weekN, dayName, week, day: week.days.find((d) => d.day === dayName), dayIndex: diff, totalDays };
}

export const dateOfPlanDay = (start, weekN, dayName) => { const d = new Date(start); d.setDate(d.getDate() + (weekN - 1) * 7 + DAYS.indexOf(dayName)); return d; };

// ---- Live progress: built only from the blocks ticked in the planner. ----
export const TICKS_KEY = 'clovert.ticks';
export const BLOCK_HOURS = { study: 2.5, produce: 1, records: 0.5 };
export const SUNDAY_HOURS = 1.25;
export const tickId = (cycle, weekN, day) => `c${cycle}-w${weekN}-${day}`;
const blocksOf = (day) => (day === 'Sun' ? ['study'] : ['study', 'produce', 'records']);

// Every plan day, with its ticked blocks and hours. `idx` counts days from the cycle start.
export function planDays(plan, ticks) {
  return (plan?.weeks ?? []).flatMap((w) => w.days.map((d) => {
    const t = ticks?.[tickId(w.cycle, w.n, d.day)] ?? {};
    const keys = blocksOf(d.day);
    const done = keys.filter((k) => t[k]);
    const hours = d.day === 'Sun' ? (t.study ? SUNDAY_HOURS : 0) : done.reduce((s, k) => s + BLOCK_HOURS[k], 0);
    return { week: w.n, cycle: w.cycle, day: d.day, blocks: t, total: keys.length, done: done.length, hours, active: done.length > 0 };
  })).map((d, idx) => ({ ...d, idx }));
}

// Daily streak: consecutive plan days with at least one block ticked, ending today
// (or yesterday, while today is still open). It only exists once the planner has a start date.
export function streak(days, clock) {
  if (!clock || clock.phase === 'unset' || clock.phase === 'before') return null;
  const today = clock.phase === 'during' ? clock.dayIndex : days.length;
  let current = 0;
  let i = today < days.length && days[today]?.active ? today : today - 1;
  for (; i >= 0 && days[i]?.active; i--) current++;
  let best = 0; let run = 0;
  for (const d of days.slice(0, Math.min(today + 1, days.length))) { run = d.active ? run + 1 : 0; best = Math.max(best, run); }
  return { current, best, todayDone: !!days[today]?.active, started: days.some((d) => d.active) };
}

// The cycle you are in now: from the planner's clock, else the first planned cycle.
export function currentCycle(clock) {
  if (clock?.phase === 'during') return clock.week?.cycle ?? 1;
  if (clock?.phase === 'after') return (clock.plan?.weeks.at(-1)?.cycle ?? 1) + 1;
  return clock?.plan?.weeks[0]?.cycle ?? 1;
}

// ---- P-01: today at a glance (top-bar chip) and time formatting ----
export const fmtMinutes = (m) => { const t = Math.round(m); return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h${t % 60 ? ` ${String(t % 60).padStart(2, '0')}` : ''}`; };
export const blockHours = (day, block) => (day === 'Sun' ? SUNDAY_HOURS : BLOCK_HOURS[block]);
// Today's blocks, what is ticked, time spent, and the planned time left (unticked blocks, minus time already spent on them).
export function todayStatus(clock, ticks, sessions, minutesSpent) {
  if (clock?.phase !== 'during') return null;
  const tick = tickId(clock.week.cycle, clock.weekN, clock.dayName);
  const keys = clock.dayName === 'Sun' ? ['study'] : ['study', 'produce', 'records'];
  const done = keys.filter((k) => ticks[tick]?.[k]);
  const spentOn = (k) => minutesSpent(sessions, (x) => x.tick === tick && x.block === k);
  const left = keys.filter((k) => !ticks[tick]?.[k]).reduce((m, k) => m + Math.max(0, blockHours(clock.dayName, k) * 60 - spentOn(k)), 0);
  return { tick, keys, done: done.length, total: keys.length, spent: minutesSpent(sessions, (x) => x.tick === tick), left, next: keys.find((k) => !ticks[tick]?.[k]) ?? null };
}
