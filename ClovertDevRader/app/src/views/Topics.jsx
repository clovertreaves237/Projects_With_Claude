import { useState } from 'react';
import { toast } from '../components/Toaster.jsx';
import { PageHeader, Panel, Badge, LevelMeter, Empty, STATUS_TONE, label, ExtLink, Field, Progress, CountTabs, Stat, SectionLabel, Segmented, balancedCols, Difficulty, DifficultyLegend, DIFFICULTY } from '../components/ui.jsx';
import Card from '../components/Card.jsx';
import { usePlanClock, currentCycle } from '../lib/plan.js';
import { Md } from '../lib/md.jsx';
import { fmtDate } from '../lib/format.js';
import AssessmentDialog, { TopicEditDialog } from '../components/AssessmentDialog.jsx';
import { useWritable } from '../lib/api.js';

// Subject & topic tracker (WS-01 #3): a board by status, plus a full page per topic.
export const READINESS = [
  ['problem', 'Explain the problem'],
  ['concepts', 'Explain the concepts accurately'],
  ['demo', 'Demonstrate it'],
  ['verified', 'Verify the result'],
  ['limits', 'Name the limitations'],
];

export default function Topics({ records, param, reload }) {
  const all = records.topic ?? [];
  const V = records.values;
  const clock = usePlanClock(records.plan);
  const now = currentCycle(clock);
  const cycleParam = param?.match(/^cycle-(\d+)$/);
  const [cyc, setCyc] = useState(cycleParam ? Number(cycleParam[1]) : now);
  const [dom, setDom] = useState('all');
  const [view, setView] = useState('grid');
  if (param && !cycleParam) {
    const t = all.find((x) => x.slug === param);
    return t ? <TopicDetail t={t} records={records} reload={reload} /> : <Empty title="Topic not found">There's no topic called “{param}”. <a className="text-navy underline" href="#/topics">Back to the tracker</a></Empty>;
  }
  const cycles = [...new Set(all.map((t) => t.cycle).filter(Boolean))].sort((a, b) => a - b);
  const topics = all.filter((t) => (cyc === 'all' || t.cycle === cyc) && (dom === 'all' || t.domain === dom));
  const theme = records.roadmap?.cycles.find((c) => c.n === cyc)?.theme;
  const groups = groupTopics(topics, records, cyc);

  return (
    <>
      <PageHeader eyebrow="Learn · Section 03" title="Topic tracker"
        aside={<><Stat n={topics.length} k="Showing" />{topics.some((t) => t.level_current) && <Stat n={topics.filter((t) => t.level_current).length} k="Levelled" />}<Stat n={topics.filter((t) => t.status !== 'not-started').length} k="Started" /></>}>
        Every topic, in the order you will study it. Change a topic's <code className="font-mono text-sm">status</code> in its Markdown file and it moves on the next rebuild.
      </PageHeader>

      <div className="mb-6 flex flex-wrap items-start gap-x-8 gap-y-4">
        <CountTabs labelText="Cycle" note={now ? `· cycle ${now} is now` : null} options={['all', ...cycles]} value={cyc} onChange={setCyc}
          render={(c) => (c === 'all' ? 'All' : c === now ? <>{c}<span aria-hidden="true" className="ml-0.5 text-electric">•</span><span className="sr-only"> (now)</span></> : c)}
          counts={Object.fromEntries([['all', all.length], ...cycles.map((c) => [c, all.filter((t) => t.cycle === c).length])])} />
        <CountTabs labelText="Domain" options={['all', ...V.domain]} value={dom} onChange={setDom}
          render={(d) => (d === 'all' ? 'All' : <span title={V.domain_names[d]}>{d}</span>)}
          counts={Object.fromEntries([['all', all.filter((t) => cyc === 'all' || t.cycle === cyc).length], ...V.domain.map((d) => [d, all.filter((t) => t.domain === d && (cyc === 'all' || t.cycle === cyc)).length])])} />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 rounded-2xl border border-line bg-white p-5 shadow-card lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="min-w-0">
          <p className="text-sm">{cyc === 'all' ? <span className="font-semibold">All cycles</span> : <><span className="label-mono mr-2 text-navy">Cycle {cyc}</span><span className="font-semibold">{theme}</span></>}</p>
          <StatusBar topics={topics} statuses={V.status} />
          <div className="mt-4 border-t border-line pt-3"><DifficultyLegend /></div>
        </div>
        <Segmented labelText="View" options={[['grid', 'Grid'], ['board', 'Board']]} value={view} onChange={setView} />
      </div>

      {!topics.length ? <Empty title="No topics match">Nothing matches this cycle and domain. <button type="button" onClick={() => { setCyc('all'); setDom('all'); }} className="font-semibold text-navy underline underline-offset-2">Show every topic</button>. Topics are files in <code className="font-mono">records/topics/</code>, one folder per domain.</Empty>
        : view === 'grid' ? (
          <div className="space-y-8">
            {groups.map((g) => (
              <section key={g.key} aria-labelledby={`g-${g.key}`}>
                <SectionLabel id={`g-${g.key}`} aside={`${g.items.length} topic${g.items.length === 1 ? '' : 's'}`}>{g.title}</SectionLabel>
                <ul className={`grid gap-4 ${balancedCols(g.items.length)}`}>
                  {g.items.map((t) => <TopicCard key={t.slug} t={t} V={V} n={all.indexOf(t) + 1} />)}
                </ul>
              </section>
            ))}
          </div>
        ) : <Board topics={topics} V={V} all={all} />}
    </>
  );
}

// Group by plan week when the cycle has a day-by-day plan (topics linked as [[slug]] in it), else by domain.
function groupTopics(topics, records, cyc) {
  const weeks = (records.plan?.weeks ?? []).filter((w) => cyc !== 'all' && w.cycle === cyc);
  if (weeks.length) {
    const firstWeek = new Map();
    for (const w of weeks) for (const d of w.days) for (const m of `${d.study} ${d.produce}`.matchAll(/\[\[([^\]|]+)/g)) if (!firstWeek.has(m[1])) firstWeek.set(m[1], w);
    const out = weeks.map((w) => ({ key: `w${w.n}`, title: `Week ${w.n} · ${w.title.replace(/\s*\(.*\)$/, '')}`, items: topics.filter((t) => firstWeek.get(t.slug) === w) }));
    const rest = topics.filter((t) => !firstWeek.has(t.slug));
    if (rest.length) out.push({ key: 'alongside', title: 'Alongside the plan', items: rest });
    return out.filter((g) => g.items.length);
  }
  return records.values.domain.map((d) => ({ key: d, title: `${d} · ${records.values.domain_names[d]}`, items: topics.filter((t) => t.domain === d) })).filter((g) => g.items.length);
}

function StatusBar({ topics, statuses }) {
  const present = statuses.map((s) => [s, topics.filter((t) => t.status === s).length]).filter(([, n]) => n);
  return (
    <div className="mt-3">
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-line" role="img" aria-label={present.map(([s, n]) => `${n} ${label(s)}`).join(', ')}>
        {present.map(([s, n]) => <span key={s} style={{ flexGrow: n }} className={STATUS_BAR[STATUS_TONE[s]]} />)}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
        {present.map(([s, n]) => <span key={s} className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${STATUS_BAR[STATUS_TONE[s]]}`} />{label(s)} <span className="font-mono">{n}</span></span>)}
      </p>
    </div>
  );
}
const STATUS_BAR = { muted: 'bg-navy-100', navy: 'bg-navy', electric: 'bg-electric', ok: 'bg-ok', critical: 'bg-critical' };

function Board({ topics, V, all }) {
  const columns = V.status.filter((s) => topics.some((t) => t.status === s));
  if (columns.length < 2) return (
    <Empty title="The board needs topics in more than one stage" icon="▥">All {topics.length} topics here are <span className="font-semibold">{label(columns[0])}</span>. The board becomes useful once you start moving them; until then the grid view is easier to scan.</Empty>
  );
  return (
    <div tabIndex={0} aria-label="Board by status (scrolls sideways)" className="scroll-quiet overflow-x-auto pb-3">
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(15rem, 1fr))` }}>
      {columns.map((s) => {
        const list = topics.filter((t) => t.status === s);
        return (
          <section key={s} className="min-w-0" aria-label={`${label(s)}: ${list.length}`}>
            <h2 className="mb-3 flex items-center justify-between"><Badge tone={STATUS_TONE[s]} dot>{label(s)}</Badge><span className="font-mono text-xs text-faint">{list.length}</span></h2>
            <ul className="space-y-3">{list.map((t) => <TopicCard key={t.slug} t={t} V={V} n={all.indexOf(t) + 1} />)}</ul>
          </section>
        );
      })}
    </div>
    </div>
  );
}

// A topic at a glance: title, cycle and difficulty (plus its status once it has started).
// Level, next action, readiness and resources are on the topic's own page, which the card opens.
function TopicCard({ t, V, n }) {
  return (
    <li className="min-w-0">
      <Card href={`#/topics/${t.slug}`}
        eyebrow={<>{t.cycle ? `Cycle ${t.cycle}` : 'Not planned'} · <span title={V.domain_names[t.domain]}>{t.domain}</span></>}
        aside={t.status !== 'not-started' ? <Badge tone={STATUS_TONE[t.status]}>{label(t.status)}</Badge> : null}
        title={t.name}
        meta={<Difficulty stage={t.stage} />} />
    </li>
  );
}

function TopicDetail({ t, records, reload }) {
  const writable = useWritable();
  const [dialog, setDialog] = useState(null);
  const setFlash = (m) => m && toast(m);
  const done = (m) => { setDialog(null); setFlash(m); reload?.(); setTimeout(() => setFlash(null), 6000); };
  const V = records.values;
  const find = (type, slug) => (records[type] ?? []).find((x) => x.slug === slug);
  const resources = (t.resources ?? []).map((s) => find('resource', s) ?? { slug: s, missing: true });
  const videos = (t.video_ideas ?? []).map((s) => find('video', s)).filter(Boolean);
  const gaps = (records.gap ?? []).filter((g) => g.source === t.slug || (t.gaps ?? []).includes(g.slug));
  const assessments = (records.assessment ?? []).filter((a) => a.topic === t.slug).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const prereqs = (t.prerequisites ?? []).map((s) => find('topic', s) ?? { slug: s, name: s });
  const exp = find('experiment', t.experiment);
  const ready = READINESS.filter(([k]) => t.readiness?.[k]).length;
  const blocked = gaps.some((g) => g.status === 'open' && g.severity === 'critical');

  return (
    <>
      <a href="#/topics" className="text-sm font-medium text-navy hover:underline">← Topic tracker</a>
      <header className="page-band grid-paper relative mb-8 mt-3 grid grid-cols-1 gap-6 overflow-hidden rounded-3xl bg-abyss px-6 py-7 text-paper shadow-lift md:px-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div>
          <p className="label-mono flex items-center gap-2 text-navy"><span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-electric" />{t.domain} · {V.domain_names[t.domain]}{t.stage ? ` · ${t.stage}` : ''}{t.cycle ? ` · cycle ${t.cycle}` : ''}</p>
          <h1 className="mt-2 font-display text-page font-[650] tracking-[-0.02em]">{t.name}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Badge tone={STATUS_TONE[t.status]} dot>{label(t.status)}</Badge>
            <LevelMeter current={t.level_current} target={t.level_target} names={V.level_names} dark />
            {DIFFICULTY[t.stage] && <span className="rounded-full bg-white px-2.5 py-0.5" title={DIFFICULTY[t.stage].hint}><Difficulty stage={t.stage} /></span>}
            {blocked && <Badge tone="critical">Publishing blocked by a critical gap</Badge>}
          </div>
        </div>
        <div className="rounded-2xl bg-white/[0.06] p-5 ring-1 ring-inset ring-white/10 lg:w-80">
          <p className="label-mono text-electric">Next action</p>
          <p className="mt-2 font-display text-lg font-[600] leading-snug">{t.next_action || 'No next action set'}</p>
          <p className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => setDialog('assess')} className="rounded-lg bg-electric px-3 py-1.5 text-xs font-semibold text-ink hover:bg-electric/90">Log assessment</button>
            <button type="button" onClick={() => setDialog('edit')} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-paper ring-1 ring-inset ring-white/25 hover:bg-white/10">Update status</button>
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Panel title="Practise" className="lg:col-span-2">
          <dl className="space-y-5">
            <Field name="Exercise">{t.exercise}</Field>
            {t.concepts?.length > 0 && (
              <Field name="Concepts to understand">
                <ul className="mt-1 flex flex-wrap gap-1.5">{t.concepts.map((c) => <li key={c}><Badge tone="navy">{c}</Badge></li>)}</ul>
              </Field>
            )}
            {prereqs.length > 0 && <Field name="Prerequisites"><span className="flex flex-wrap gap-2">{prereqs.map((p) => <a key={p.slug} href={`#/topics/${p.slug}`} className="text-navy underline underline-offset-2">{p.name}</a>)}</span></Field>}
            {exp && <Field name="Experiment"><a href="#/projects" className="text-navy underline underline-offset-2">{exp.question}</a></Field>}
          </dl>
        </Panel>

        <Panel title={`Publishing readiness · ${ready}/5`}>
          <Progress value={ready} max={5} tone={ready === 5 ? 'ok' : 'electric'} labelText="Readiness checks" />
          <ul className="mt-4 space-y-2.5 text-sm">
            {READINESS.map(([k, text]) => {
              const on = t.readiness?.[k];
              return (
                <li key={k} className="flex items-center gap-2.5">
                  <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-md text-[0.6875rem] ${on ? 'bg-ok text-paper' : 'ring-1 ring-inset ring-line'}`}>{on ? '✓' : ''}</span>
                  <span className={on ? '' : 'text-muted'}>{text}</span><span className="sr-only">{on ? 'done' : 'not done'}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-muted">A learning-in-public video can go out earlier if it's clearly framed as an investigation.</p>
        </Panel>

        <Panel title={`Resources · ${resources.length}`} className="lg:col-span-2">
          <ul className="divide-y divide-line">
            {resources.map((r) => r.missing ? <li key={r.slug} className="py-3 text-sm text-critical">Missing resource record: {r.slug}</li> : (
              <li key={r.slug} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={r.role === 'primary' ? 'electric' : 'muted'}>{r.role}</Badge>
                  <ExtLink href={r.url} className="font-medium">{r.name}</ExtLink>
                </div>
                <p className="mt-1 text-sm text-muted">{r.study_what}</p>
                <p className="mt-1.5 flex flex-wrap gap-1.5">
                  {r.official && <Badge tone="navy">official</Badge>}
                  <Badge tone={r.cost === 'free' ? 'ok' : 'electric'}>{r.cost}</Badge>
                  <Badge tone={r.verified === 'unverified' ? 'critical' : 'muted'}>{r.verified === 'unverified' ? 'unverified' : `checked ${fmtDate(r.verified)}`}</Badge>
                </p>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="space-y-5">
          <Panel title="Assessments" action={<button type="button" onClick={() => setDialog('assess')} className="text-xs font-semibold text-navy hover:underline">+ Log assessment</button>}>
            {assessments.length ? (
              <ul className="space-y-2 text-sm">{assessments.map((a) => (
                <li key={a.slug}><span className="font-semibold">L{a.level_claimed}</span> · {fmtDate(a.date)} · {a.evidence?.length ?? 0} evidence item(s)</li>
              ))}</ul>
            ) : <p className="text-sm text-muted">Levels are recorded through assessments. Add one, with its evidence, once you can show the work.</p>}
          </Panel>
          <Panel title="Gaps" action={<a href={`#/gaps/new/${t.slug}`} className="text-xs font-semibold text-navy hover:underline">+ Log a gap</a>}>
            {gaps.length ? (
              <ul className="space-y-2 text-sm">{gaps.map((g) => (
                <li key={g.slug}><Badge tone={g.severity === 'critical' && g.status === 'open' ? 'critical' : 'muted'}>{g.severity} · {g.status}</Badge> <span className="ml-1">{g.missing}</span></li>
              ))}</ul>
            ) : <p className="text-sm text-muted">None logged for this topic. Log one after each exercise and video.</p>}
          </Panel>
        </div>

        <Panel title="Video opportunities" className="lg:col-span-3">
          {videos.length ? (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">{videos.map((v) => {
              const unlocked = (t.level_current ?? 0) >= v.level_required;
              return (
                <li key={v.slug} className="rounded-xl border border-line bg-paper p-4">
                  <p className="label-mono text-navy">{v.series}</p>
                  <p className="mt-1 font-display text-lg font-[600] leading-snug">{v.title}</p>
                  <p className="mt-2 flex flex-wrap gap-1.5">
                    <Badge>{v.visibility}</Badge><Badge>{v.format}</Badge>
                    <Badge tone={unlocked ? 'ok' : 'muted'}>{unlocked ? 'Level reached' : `Needs L${v.level_required}`}</Badge>
                  </p>
                </li>
              );
            })}</ul>
          ) : <p className="text-sm text-muted">None yet.</p>}
        </Panel>

        {t.body?.trim() && (
          <Panel title="Notes" className="lg:col-span-3"><Md>{t.body}</Md></Panel>
        )}
      </div>
      <p className="mt-4 font-mono text-xs text-faint">{t.file}</p>
      {dialog === 'assess' && <AssessmentDialog records={records} topic={t.slug} writable={writable} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === 'edit' && <TopicEditDialog topic={t} records={records} writable={writable} onClose={() => setDialog(null)} onDone={done} />}
    </>
  );
}
