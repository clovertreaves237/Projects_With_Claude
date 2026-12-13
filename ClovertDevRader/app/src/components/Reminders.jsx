import { useEffect, useMemo, useRef, useState } from 'react';
import { useProgress } from '../lib/progress.js';
import { usePlanClock, planDays, streak, dateOfPlanDay } from '../lib/plan.js';

// Reminders: what needs attention now, from the plan, the records and the release schedule.
// The bell lists them; with notifications on, time-sensitive ones also arrive as browser notifications
// (only while the app is open in a tab: there is no push server).
const NOTIFY_KEY = 'clovert.notify';
const SENT_KEY = 'clovert.notified';
const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export function computeReminders(records, ticks, clock, inbox, now = new Date()) {
  const out = [];
  const day = now.toISOString().slice(0, 10);
  // Releases
  for (const v of records.video ?? []) {
    if (v.status === 'published' || !v.scheduled_for) continue;
    const at = new Date(v.scheduled_for);
    const h = (at - now) / 3_600_000;
    if (h < 0) out.push({ id: `overdue-${v.slug}`, level: 'critical', notify: true, title: 'Release time passed', body: `${v.title}: publish it or reschedule.`, href: '#/archive' });
    else if (h <= 24) out.push({ id: `soon-${v.slug}-${v.scheduled_for}`, level: 'electric', notify: true, title: `Release ${h < 1 ? 'within the hour' : `at ${hhmm(at)}${at.getDate() !== now.getDate() ? ' tomorrow' : ' today'}`}`, body: v.title, href: '#/archive' });
  }
  // Planner
  if (clock.phase === 'unset') out.push({ id: 'set-start', level: 'navy', title: 'Set your cycle start date', body: 'The streak, progress and dated weeks start once the planner has one.', href: '#/planner' });
  if (clock.phase === 'during') {
    const days = planDays(records.plan, ticks);
    const today = days[clock.dayIndex];
    const run = streak(days, clock);
    if (today && !today.active && now.getHours() >= 18) out.push({ id: `blocks-${day}`, level: 'electric', notify: true, title: run?.current ? `Keep your ${run.current}-day streak` : "Today's blocks aren't ticked", body: 'Tick at least one block in the planner today.', href: '#/planner' });
    const behind = records.plan.weeks.find((w) => {
      const end = dateOfPlanDay(clock.start, w.n, 'Sun');
      const list = days.filter((d) => d.week === w.n);
      return end < clock.today && list.reduce((s, d) => s + d.done, 0) / list.reduce((s, d) => s + d.total, 0) < 0.5;
    });
    if (behind) out.push({ id: `behind-${behind.n}`, level: 'electric', title: `Week ${behind.n} is behind`, body: 'Re-plan from the planner so the dates stay honest.', href: `#/planner/${behind.n}` });
  }
  // Weekly rhythm (Sunday)
  if (now.getDay() === 0) {
    const lastWeekly = (records.review ?? []).filter((r) => r.period === 'weekly').map((r) => new Date(String(r.date).slice(0, 10))).sort((a, b) => b - a)[0];
    if (!lastWeekly || (now - lastWeekly) / 86_400_000 > 6) out.push({ id: `review-${day}`, level: 'navy', notify: true, title: 'Write the weekly review', body: "It starts from this week's ticks, gaps and assessments.", href: '#/planner' });
    const untriaged = (inbox?.items ?? []).filter((i) => i.state === 'new').length;
    if (untriaged) out.push({ id: `triage-${day}`, level: 'navy', title: `Sunday Radar triage: ${untriaged} items`, body: 'Keep at most 5, each with one maturity label.', href: '#/radar' });
  }
  // Gaps
  const critical = (records.gap ?? []).filter((g) => g.status === 'open' && g.severity === 'critical');
  if (critical.length) out.push({ id: 'critical-gaps', level: 'critical', title: `${critical.length} critical gap${critical.length > 1 ? 's' : ''} open`, body: 'Each one blocks publishing of its own topic.', href: '#/gaps' });
  return out;
}

export default function Reminders({ records, inbox }) {
  const { ticks } = useProgress();
  const clock = usePlanClock(records.plan);
  const [open, setOpen] = useState(false);
  const [notify, setNotify] = useState(() => { try { return localStorage.getItem(NOTIFY_KEY) === 'on'; } catch { return false; } });
  const [tick, setTick] = useState(0);
  const box = useRef(null);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 60_000); return () => clearInterval(t); }, []);
  const list = useMemo(() => computeReminders(records, ticks, clock, inbox), [records, ticks, clock.startStr, clock.dayIndex, inbox, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const supported = typeof window !== 'undefined' && 'Notification' in window;

  // Send each time-sensitive reminder once.
  useEffect(() => {
    if (!notify || !supported || Notification.permission !== 'granted') return;
    let sent = {};
    try { sent = JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}'); } catch { /* ignore */ }
    for (const r of list.filter((x) => x.notify && !sent[x.id])) {
      const n = new Notification(`CLOVERT · ${r.title}`, { body: r.body, icon: './apple-touch-icon.png', tag: r.id });
      n.onclick = () => { window.focus(); window.location.hash = r.href.slice(1); };
      sent[r.id] = Date.now();
    }
    const week = Date.now() - 14 * 86_400_000;
    try { localStorage.setItem(SENT_KEY, JSON.stringify(Object.fromEntries(Object.entries(sent).filter(([, t]) => t > week)))); } catch { /* ignore */ }
  }, [list, notify, supported]);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc); window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); window.removeEventListener('keydown', onKey); };
  }, [open]);

  const toggleNotify = async () => {
    if (notify) { setNotify(false); localStorage.setItem(NOTIFY_KEY, 'off'); return; }
    const p = await Notification.requestPermission();
    const on = p === 'granted';
    setNotify(on); localStorage.setItem(NOTIFY_KEY, on ? 'on' : 'off');
  };
  const urgent = list.filter((r) => r.level !== 'navy').length;
  const dot = { critical: 'bg-critical', electric: 'bg-electric', navy: 'bg-navy' };

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Reminders: ${list.length}`}
        className="relative grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-white hover:text-ink">
        <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true"><path d="M10 2.5a5 5 0 0 0-5 5v3l-1.5 2.5h13L15 10.5v-3a5 5 0 0 0-5-5Z M8 15.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
        {list.length > 0 && <span aria-hidden="true" className={`absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full px-1 font-mono text-[0.625rem] font-bold ${urgent ? 'bg-electric text-ink' : 'bg-navy text-paper'}`}>{list.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-[22rem] max-w-[90vw] overflow-hidden rounded-2xl border border-line bg-white shadow-lift animate-rise">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="label-mono text-muted">Reminders</p>
            {supported && <button type="button" onClick={toggleNotify} aria-pressed={notify} className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${notify ? 'bg-navy text-paper ring-navy' : 'text-navy ring-line hover:ring-navy/40'}`}>{notify ? 'Notifications on' : 'Turn on notifications'}</button>}
          </div>
          {list.length ? (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {list.map((r) => (
                <li key={r.id}>
                  <a href={r.href} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3 hover:bg-paper">
                    <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot[r.level]}`} />
                    <span><span className="block text-sm font-semibold">{r.title}</span><span className="block text-xs text-muted">{r.body}</span></span>
                  </a>
                </li>
              ))}
            </ul>
          ) : <p className="px-4 py-6 text-center text-sm text-muted">All clear. Nothing needs attention right now.</p>}
          {notify && <p className="border-t border-line bg-paper px-4 py-2 text-[0.6875rem] text-faint">Notifications arrive while the app is open in a tab.</p>}
        </div>
      )}
    </div>
  );
}
