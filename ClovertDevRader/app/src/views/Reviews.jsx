import { useState } from 'react';
import { toast } from '../components/Toaster.jsx';
import { PageHeader, Panel, Badge, Empty, Readout, SectionLabel } from '../components/ui.jsx';
import { exportReview } from '../lib/export.js';
import ReviewDialog from '../components/ReviewDialog.jsx';
import { useWritable } from '../lib/api.js';
import { fmtDate } from '../lib/format.js';

// Monthly review (#16) and quarterly development review (#17). Each review is a record; this page also
// gathers the facts for the next one from the records, so the review starts from data, not memory.
const COPY = {
  monthly: {
    eyebrow: 'Review · Section 16', title: 'Monthly review', days: 30,
    intro: 'Once a month, step back from the weekly loop: what moved, what keeps going wrong, and what changes in the next cycle plan.',
    prompts: ['Which topics reached their target level, with evidence?', 'Which gaps keep coming back, and why?', 'Is 4 hours a day sustainable alongside school? What gets cut first?', 'Rewatch the published videos: what would you now explain differently?', 'What changes in the next cycle plan?'],
  },
  quarterly: {
    eyebrow: 'Review · Section 17', title: 'Quarterly review', days: 91,
    intro: 'Every quarter, review the curriculum itself: domain priorities, resources and creators, series, and whether the architecture still fits.',
    prompts: ['Which domains move to "Now" next quarter?', 'Which resources and creators to drop, keep or add (re-verify every link)?', 'Which series taught you most, and which reached people?', 'Which levels were evidenced this quarter, per domain?', 'Does anything need an architecture revision (values, rules, sections)?'],
  },
};

export default function Reviews({ records, period, reload }) {
  const c = COPY[period];
  const writable = useWritable();
  const [open, setOpen] = useState(false);
  const setFlash = (m) => m && toast(m);
  const reviews = (records.review ?? []).filter((r) => r.period === period).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const last = reviews[0];
  const since = last ? new Date(String(last.date).slice(0, 10)) : new Date(Date.now() - c.days * 86_400_000);
  const inWindow = (d) => d && new Date(String(d).slice(0, 10)) >= since;

  // Every number is counted from the records, for the same window (since the last review of this period).
  const topics = records.topic ?? [];
  const gaps = records.gap ?? [];
  const facts = [
    [new Set((records.assessment ?? []).filter((a) => inWindow(a.date)).map((a) => a.topic)).size, 'topics assessed'],
    [(records.assessment ?? []).filter((a) => inWindow(a.date)).length, 'assessments'],
    [gaps.filter((g) => inWindow(g.date_opened)).length, 'gaps opened'],
    [gaps.filter((g) => g.status === 'closed' && inWindow(g.date_closed)).length, 'gaps closed'],
    [gaps.filter((g) => g.status === 'open').length, 'gaps open now'],
    [(records.video ?? []).filter((v) => v.status === 'published' && inWindow(v.publish_date)).length, 'videos published'],
    [(records.update ?? []).filter((u) => inWindow(u.date)).length, 'Radar updates kept'],
    [topics.filter((t) => t.level_current).length, 'topics with a level'],
  ];

  return (
    <>
      <PageHeader eyebrow={c.eyebrow} title={c.title}
        aside={<button type="button" onClick={() => setOpen(true)} className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-paper shadow-card hover:bg-navy-900"><span aria-hidden="true" className="text-electric">+ </span>Write the {period} review</button>}>{c.intro}</PageHeader>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title={`Facts since ${last ? 'the last review' : `the last ${c.days} days`} · ${fmtDate(since)}`} tone="dark" className="grid-paper">
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            {facts.map(([n, k]) => <Readout key={k} value={n} tone={n ? 'electric' : 'paper'}>{k}</Readout>)}
          </div>
          <p className="mt-6 text-xs text-paper/60">Counted from the records (assessments, gaps, videos, Radar). They update as soon as a record is saved; the review form copies them into its metrics.</p>
        </Panel>
        <Panel title="Questions to answer">
          <ol className="space-y-2.5 text-sm">
            {c.prompts.map((p, i) => <li key={p} className="flex gap-3"><span className="font-mono text-xs font-semibold text-navy">{i + 1}</span><span>{p}</span></li>)}
          </ol>
        </Panel>
      </div>

      <div className="mt-8"><SectionLabel>Past {period} reviews</SectionLabel></div>
      {reviews.length ? (
        <ol className="space-y-4">
          {reviews.map((r) => (
            <li key={r.slug} className="rounded-2xl border border-line bg-white p-6 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-display text-card font-[650]">{fmtDate(r.date, { month: 'long', year: 'numeric', day: 'numeric' })}</p>
                <span className="flex gap-1.5" role="group" aria-label={`Export the review of ${r.date}`}>
                  {[['pdf', 'PDF'], ['csv', 'CSV'], ['xlsx', 'Excel']].map(([k, t]) => (
                    <button key={k} type="button" onClick={() => exportReview({ ...r, date: String(r.date).slice(0, 10) }, k, `${period}-review-${String(r.date).slice(0, 10)}`)}
                      className="rounded-lg px-2.5 py-1 text-xs font-semibold text-navy ring-1 ring-inset ring-line hover:ring-navy/40">{t}</button>
                  ))}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
                <List name="Wins" items={r.wins} />
                <List name="Gaps found" items={r.gaps_found} />
                <List name="Level changes" items={r.level_changes} />
                <List name="Next actions" items={r.next_actions} accent />
              </div>
              {r.metrics && Object.keys(r.metrics).length > 0 && (
                <p className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-4">{Object.entries(r.metrics).map(([k, v]) => <Badge key={k} tone="navy">{k}: {String(v)}</Badge>)}</p>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <Empty title={`No ${period} reviews yet`} file={`records/reviews/${new Date().getFullYear()}-MM-${period}.md`} icon="↻">
          <button type="button" onClick={() => setOpen(true)} className="font-semibold text-navy underline underline-offset-2">Write one now</button>: it starts from the facts above, and its next actions appear in the planner.
        </Empty>
      )}
      {open && <ReviewDialog records={records} period={period} writable={writable} onClose={() => setOpen(false)} onDone={(m) => { setOpen(false); setFlash(m); reload?.(); }} />}
    </>
  );
}

function List({ name, items, accent }) {
  const list = Array.isArray(items) ? items : items ? [items] : [];
  return (
    <div>
      <p className="label-mono text-faint">{name}</p>
      {list.length
        ? <ul className="mt-2 space-y-1.5 text-sm">{list.map((x, i) => <li key={i} className="flex gap-2"><span aria-hidden="true" className={accent ? 'text-electric-600' : 'text-faint'}>▸</span><span className="min-w-0 [overflow-wrap:anywhere]">{typeof x === 'string' ? x : JSON.stringify(x)}</span></li>)}</ul>
        : <p className="mt-2 text-sm italic text-faint">None recorded</p>}
    </div>
  );
}
