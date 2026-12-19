import { useMemo, useState } from 'react';
import Modal from './Modal.jsx';
import { createReview } from '../lib/api.js';
import { exportReview } from '../lib/export.js';
import { useProgress } from '../lib/progress.js';
import { planDays, usePlanClock, dateOfPlanDay } from '../lib/plan.js';

// Write a weekly, monthly or quarterly review, pre-filled from what actually happened in the window:
// blocks ticked in the planner, gaps opened and closed, assessments (level changes), releases, Radar updates.
const DAYS = { weekly: 7, monthly: 30, quarterly: 91 };
export const PROMPTS = {
  weekly: ['What went well this week?', 'Which gaps did the exercises and videos expose?', 'What is the one thing to do differently next week?'],
  monthly: ['Which topics reached their target level, with evidence?', 'Which gaps keep coming back, and why?', 'Is 4 hours a day sustainable alongside school? What gets cut first?', 'Rewatch the published videos: what would you now explain differently?', 'What changes in the next cycle plan?'],
  quarterly: ['Which domains move to "Now" next quarter?', 'Which resources and creators to drop, keep or add (re-verify every link)?', 'Which series taught you most, and which reached people?', 'Which levels were evidenced this quarter, per domain?', 'Does anything need an architecture revision (values, rules, sections)?'],
};
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const field = 'mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-card focus:border-navy/40 focus:outline-none';

export function reviewFacts(records, ticks, clock, period) {
  const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - DAYS[period] + 1);
  const inWin = (d) => d && new Date(String(d).slice(0, 10)) >= since;
  const days = planDays(records.plan, ticks).filter((d) => clock.start && dateOfPlanDay(clock.start, d.week, d.day) >= since && dateOfPlanDay(clock.start, d.week, d.day) <= new Date());
  const topics = new Map((records.topic ?? []).map((t) => [t.slug, t]));
  const assessments = (records.assessment ?? []).filter((a) => inWin(a.date));
  const gapsOpened = (records.gap ?? []).filter((g) => inWin(g.date_opened));
  const gapsClosed = (records.gap ?? []).filter((g) => g.status === 'closed' && inWin(g.date_closed));
  const published = (records.video ?? []).filter((v) => v.status === 'published' && inWin(v.publish_date));
  const updates = (records.update ?? []).filter((u) => inWin(u.date));
  return {
    since,
    metrics: {
      blocks_ticked: days.reduce((s, d) => s + d.done, 0),
      hours_logged: Math.round(days.reduce((s, d) => s + d.hours, 0) * 10) / 10,
      active_days: days.filter((d) => d.active).length,
      assessments: assessments.length,
      gaps_opened: gapsOpened.length,
      gaps_closed: gapsClosed.length,
      videos_published: published.length,
      radar_kept: updates.length,
    },
    wins: [...published.map((v) => `Published: ${v.title}`), ...gapsClosed.map((g) => `Closed gap: ${g.missing}`)],
    gaps_found: gapsOpened.map((g) => `${g.missing} (${g.severity}, ${g.gap_type})`),
    level_changes: assessments.map((a) => `${topics.get(a.topic)?.name ?? a.topic} → L${a.level_claimed}`),
  };
}

export default function ReviewDialog({ records, period: initial = 'weekly', writable, onClose, onDone }) {
  const { ticks } = useProgress();
  const clock = usePlanClock(records.plan);
  const [period, setPeriod] = useState(initial);
  const facts = useMemo(() => reviewFacts(records, ticks, clock, period), [records, ticks, clock.startStr, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const [date, setDate] = useState(iso(new Date()));
  const [wins, setWins] = useState(facts.wins.join('\n'));
  const [gaps, setGaps] = useState(facts.gaps_found.join('\n'));
  const [levels, setLevels] = useState(facts.level_changes.join('\n'));
  const [next, setNext] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const switchTo = (p) => { setPeriod(p); const f = reviewFacts(records, ticks, clock, p); setWins(f.wins.join('\n')); setGaps(f.gaps_found.join('\n')); setLevels(f.level_changes.join('\n')); };
  const [fileName, setFileName] = useState('');
  const draft = () => ({ period, date, wins: lines(wins), gaps_found: lines(gaps), level_changes: lines(levels), next_actions: lines(next), metrics: facts.metrics, body: notes });

  const submit = async (e) => {
    e.preventDefault();
    const payload = draft();
    if (!payload.wins.length && !payload.next_actions.length && !notes.trim()) return setError('Write at least one win or one next action.');
    if (!writable) return setError('Static build: create records/reviews/<date>-<period>.md from the template, or run npm run dev to save from here.');
    setBusy(true); setError(null);
    try { const r = await createReview(payload); onDone(`Review saved to records/reviews/${r.slug}.md`); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal eyebrow="Review" title={`Write the ${period} review`} onClose={onClose} wide
      footer={<>
        {/* Export the review as it stands (no need to save first), under a file name you choose. */}
        <div className="flex min-w-0 flex-wrap items-end gap-2">
          <label className="text-xs font-medium text-muted">File name
            <input value={fileName} onChange={(e) => setFileName(e.target.value)} placeholder={`${period}-review-${date}`} className="mt-1 block w-48 rounded-lg border border-line bg-white px-2 py-1.5 text-sm text-ink" />
          </label>
          <span className="flex gap-1.5" role="group" aria-label="Export">
            {[['pdf', 'PDF'], ['csv', 'CSV'], ['xlsx', 'Excel']].map(([k, t]) => (
              <button key={k} type="button" onClick={() => exportReview(draft(), k, fileName)} title={k === 'xlsx' ? 'An Excel workbook (.xlsx)' : k === 'pdf' ? 'Opens the print dialog: choose "Save as PDF"' : undefined}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-navy ring-1 ring-inset ring-line hover:ring-navy/40">{t}</button>
            ))}
          </span>
        </div>
        <span className="flex gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted hover:text-ink">Cancel</button>
          <button type="submit" form="review-form" disabled={busy} className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900 disabled:opacity-60">{busy ? 'Saving…' : 'Save in the app'}</button>
        </span>
      </>}>
      <form id="review-form" onSubmit={submit} className="space-y-5" noValidate>
        <div className="flex flex-wrap items-end gap-4">
          <div role="radiogroup" aria-label="Period" className="inline-flex rounded-xl bg-paper p-1 ring-1 ring-inset ring-line">
            {['weekly', 'monthly', 'quarterly'].map((p) => (
              <button key={p} type="button" role="radio" aria-checked={period === p} onClick={() => switchTo(p)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold capitalize ${period === p ? 'bg-navy text-paper' : 'text-muted hover:text-ink'}`}>{p}</button>
            ))}
          </div>
          <label className="text-sm font-medium">Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-line ring-1 ring-line sm:grid-cols-4">
          {Object.entries(facts.metrics).map(([k, v]) => (
            <div key={k} className="flex flex-col-reverse bg-white p-3"><dt className="label-mono mt-1 text-[0.625rem] text-faint">{k.replace(/_/g, ' ')}</dt><dd className={`font-display text-stat font-[650] ${v ? 'text-navy' : 'text-faint'}`}>{v}</dd></div>
          ))}
        </dl>

        <div className="rounded-xl bg-paper p-3 text-sm">
          <p className="label-mono text-faint">Questions to answer</p>
          <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-muted">{PROMPTS[period].map((p) => <li key={p}>{p}</li>)}</ol>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Wins <span className="font-normal text-muted">· one per line</span><textarea value={wins} onChange={(e) => setWins(e.target.value)} rows={4} className={field} /></label>
          <label className="block text-sm font-medium">Next actions <span className="font-normal text-muted">· one per line; they show in the planner</span><textarea value={next} onChange={(e) => setNext(e.target.value)} rows={4} className={field} /></label>
          <label className="block text-sm font-medium">Gaps found<textarea value={gaps} onChange={(e) => setGaps(e.target.value)} rows={3} className={field} /></label>
          <label className="block text-sm font-medium">Level changes<textarea value={levels} onChange={(e) => setLevels(e.target.value)} rows={3} className={field} /></label>
        </div>
        <label className="block text-sm font-medium">Notes<textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Answers to the questions above" className={field} /></label>
        {error && <p role="alert" className="rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</p>}
      </form>
    </Modal>
  );
}
