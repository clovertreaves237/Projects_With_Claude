import { useState } from 'react';
import { toast } from '../components/Toaster.jsx';
import { PageHeader, Panel, Empty, LevelMeter, ExtLink, CountTabs, Stat, SectionLabel } from '../components/ui.jsx';
import AssessmentDialog from '../components/AssessmentDialog.jsx';
import { SparkGrid } from '../components/Charts.jsx';
import { useWritable } from '../lib/api.js';
import { usePlanClock, currentCycle } from '../lib/plan.js';
import { fmtDate } from '../lib/format.js';

// Four-level competency assessment (WS-01 #4). Levels are granted by evidence, never by confidence (BR-02).
const RUBRIC = {
  'explained-without-script': 'Explained without a script',
  'implemented-independently': 'Built it independently',
  'modified-example': 'Modified an example',
  debugged: 'Debugged it',
  'compared-alternatives': 'Compared alternatives',
  'explained-trade-offs': 'Explained trade-offs',
  'verified-result': 'Verified the result',
  'recognised-limitations': 'Named the limitations',
};

export default function Assessments({ records, param, reload }) {
  const writable = useWritable();
  const [dialog, setDialog] = useState(() => (param?.startsWith('new') ? { topic: param.split('/')[1] ?? '' } : null));
  const setFlash = (m) => m && toast(m);
  const close = () => { setDialog(null); if (param) window.history.replaceState(null, '', '#/assessments'); };
  const V = records.values;
  const allTopics = records.topic ?? [];
  const clock = usePlanClock(records.plan);
  const [cyc, setCyc] = useState(currentCycle(clock));
  const cycles = [...new Set(allTopics.map((t) => t.cycle).filter(Boolean))].sort((a, b) => a - b);
  const topics = allTopics.filter((t) => cyc === 'all' || t.cycle === cyc);
  const all = (records.assessment ?? []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const items = V.rubric_item;
  const proven = (slug, item) => all.filter((a) => a.topic === slug).flatMap((a) => a.evidence ?? []).filter((e) => e.rubric_item === item);
  const totalCells = topics.length * items.length;
  const filled = topics.reduce((n, t) => n + items.filter((i) => proven(t.slug, i).length).length, 0);

  return (
    <>
      <PageHeader eyebrow="Learn · Section 04" title="Competency"
        aside={<><Stat n={topics.length} k="Topics shown" />{filled > 0 && <Stat n={`${filled}/${totalCells}`} k="Evidence cells" />}<Stat n={all.length} k="Assessments" />
          <span className="flex flex-wrap gap-2 self-center">
            <button type="button" onClick={() => setDialog({ topic: '' })} className="whitespace-nowrap rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-paper shadow-card hover:bg-navy-900"><span aria-hidden="true" className="text-electric">+ </span>Log an assessment</button>
            <button type="button" onClick={() => document.getElementById('log-h')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold text-paper ring-1 ring-inset ring-white/25 hover:bg-white/10">Assessment log · {all.length} <span aria-hidden="true">↓</span></button>
          </span></>}>
        Every claimed level needs an assessment record with proof: a commit, a CodePen, a recording or a note. The matrix fills in as evidence arrives. Confidence alone never counts.
      </PageHeader>

      <div className="mb-4"><CountTabs labelText="Cycle" options={['all', ...cycles]} value={cyc} onChange={setCyc} render={(c) => (c === 'all' ? 'All' : c)} counts={Object.fromEntries([['all', allTopics.length], ...cycles.map((c) => [c, allTopics.filter((t) => t.cycle === c).length])])} /></div>
      <section aria-label="Evidence matrix" className="relative overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="scroll-quiet overflow-x-auto">
          <table className="w-full min-w-[56rem] border-collapse text-sm">
            <caption className="sr-only">Evidence per topic and rubric item. A filled cell means at least one assessment includes that kind of evidence.</caption>
            <thead>
              <tr className="border-b border-line bg-paper">
                <th scope="col" className="label-mono sticky left-0 z-10 bg-paper p-3 text-left text-faint">Topic</th>
                <th scope="col" className="label-mono p-3 text-left text-faint">Level</th>
                {items.map((i) => <th key={i} scope="col" className="w-[7.5%] p-2 text-center align-bottom text-[0.6875rem] font-medium leading-tight text-muted">{RUBRIC[i] ?? i}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {topics.map((t) => (
                <tr key={t.slug} className="hover:bg-paper/70">
                  <th scope="row" className="sticky left-0 z-10 bg-white p-3 text-left font-medium">
                    <a href={`#/topics/${t.slug}`} className="hover:text-navy hover:underline">{t.name}</a>
                    <span className="block font-mono text-[0.6875rem] font-normal text-faint">{t.domain}</span>
                  </th>
                  <td className="p-3"><LevelMeter current={t.level_current} target={t.level_target} names={V.level_names} compact /></td>
                  {items.map((i) => {
                    const ev = proven(t.slug, i);
                    return (
                      <td key={i} className="p-2 text-center">
                        {ev.length
                          ? <span className="inline-grid h-7 w-7 place-items-center rounded-lg bg-navy font-mono text-[0.6875rem] font-semibold text-electric" title={`${RUBRIC[i]}: ${ev.length} item(s)`}>{ev.length}</span>
                          : <span className="inline-block h-7 w-7 rounded-lg border border-dashed border-line" title={`${RUBRIC[i]}: open`}><span className="sr-only">open</span></span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="history-h" className="mt-6">
        <SectionLabel id="history-h" aside="Sum of each topic's highest assessed level">Level points over time, per domain</SectionLabel>
        <SparkGrid series={levelHistory(allTopics, all.slice().reverse(), V)} max={Math.max(1, ...V.domain.map((d) => allTopics.filter((t) => t.domain === d).length * 4))}
          empty="Your level history draws itself here after the first assessment." />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="log-h" className="scroll-mt-20">
          <SectionLabel id="log-h" aside={all.length ? `${all.length} logged · newest first` : null}>Assessment log</SectionLabel>
          {all.length ? (
            <ul className="space-y-3">
              {all.map((a) => {
                const t = allTopics.find((x) => x.slug === a.topic);
                return (
                  <li key={a.slug} className="rounded-2xl border border-line bg-white p-5 shadow-card">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="min-w-0 font-display text-card font-[650] [overflow-wrap:anywhere]"><a href={`#/topics/${a.topic}`} className="hover:text-navy">{t?.name ?? a.topic}</a> <span className="text-navy">→ L{a.level_claimed} {V.level_names[a.level_claimed]}</span></p>
                      <p className="font-mono text-xs text-faint">{fmtDate(a.date)}</p>
                    </div>
                    <ul className="mt-3 space-y-1.5 text-sm">
                      {(a.evidence ?? []).map((e, i) => (
                        <li key={i} className="flex flex-wrap gap-x-2">
                          <span className="font-medium">{RUBRIC[e.rubric_item] ?? e.rubric_item}</span>
                          {e.proof_link && <ExtLink href={e.proof_link}>proof</ExtLink>}
                          {e.note && <span className="text-muted">· {e.note}</span>}
                        </li>
                      ))}
                    </ul>
                    {a.assessor_note && <p className="mt-3 border-l-2 border-electric pl-3 text-sm text-muted">{a.assessor_note}</p>}
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty title="No assessments yet" icon="◎">
              <p>An assessment is a level claim with proof: pick a topic, tick what you can show, add a link or a note. The first ones are due on Sunday of week 1.</p>
              <button type="button" onClick={() => setDialog({ topic: '' })} className="mt-4 rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-paper shadow-card hover:bg-navy-900"><span aria-hidden="true" className="text-electric">+ </span>Log your first assessment</button>
              <p className="mt-3 text-xs text-faint">Each one is saved as <code className="font-mono">records/assessments/&lt;topic&gt;-l&lt;level&gt;-&lt;date&gt;.md</code>, appears here and on its topic page, and updates the counts above.</p>
            </Empty>
          )}
        </section>

        <Panel title="How to claim a level">
          <ol className="space-y-3 text-sm">
            {['Do the work: exercise, build, recording.', 'Log an assessment for the topic and the level you claim.', 'Tick each rubric point you can show, with a proof link or note.', 'Keep "raise the topic level" on: the level updates with the evidence behind it.'].map((s, i) => (
              <li key={s} className="flex gap-3"><span className="font-mono text-xs font-semibold text-navy">{i + 1}</span><span className="text-muted">{s}</span></li>
            ))}
          </ol>
        </Panel>
      </div>
      {dialog && <AssessmentDialog records={records} topic={dialog.topic} writable={writable} onClose={close} onDone={(m) => { close(); setFlash(m); reload?.(); setTimeout(() => setFlash(null), 6000); }} />}
    </>
  );
}

// For each domain: after each assessment date, the sum of every topic's highest claimed level so far.
function levelHistory(topics, assessments, V) {
  const domainOf = new Map(topics.map((t) => [t.slug, t.domain]));
  return V.domain.map((d) => {
    const best = new Map();
    const points = [];
    for (const x of assessments.filter((y) => domainOf.get(y.topic) === d)) {
      best.set(x.topic, Math.max(best.get(x.topic) ?? 0, Number(x.level_claimed)));
      const t = new Date(String(x.date).slice(0, 10)).getTime();
      const v = [...best.values()].reduce((s, n) => s + n, 0);
      if (points.at(-1)?.t === t) points.at(-1).v = v; else points.push({ t, v });
    }
    return { key: d, name: `${d} ${V.domain_names[d]}`, points };
  });
}
