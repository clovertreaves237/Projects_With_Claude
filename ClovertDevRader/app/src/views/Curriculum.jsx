import { useState } from 'react';
import { PageHeader, Panel, LevelMeter, Badge, STATUS_TONE, label, Empty, ExtLink, Stat, SectionLabel, Field, balancedCols } from '../components/ui.jsx';
import Card from '../components/Card.jsx';
import Modal from '../components/Modal.jsx';
import PrereqMap from '../components/PrereqMap.jsx';
import { usePlanClock, currentCycle } from '../lib/plan.js';

// Learning curriculum (WS-01 #2): roadmap of cycles, the 8 domains, and a page per domain with all
// 17 CU-02 elements. Priority per domain is from ARCHITECTURE.md §5.2 (PL-05).
const PRIORITY = {
  D2: ['Now', 'Drives the flagship'], D1: ['Now', 'CSS layout now, JavaScript from week 3'],
  D7: ['Alongside', 'In the daily Produce hour'], D4: ['Next', 'From week 4'],
  D3: ['After fundamentals', 'React → TypeScript → Tailwind → Next.js'], D5: ['Alongside', 'Through AI TO REALITY'],
  D8: ['Continuous', 'Sunday Radar routine'], D6: ['Later', 'Grows out of D3/D4 practice'],
};
const TONE = { Now: 'solid', Alongside: 'electric', Next: 'navy', Continuous: 'navy', 'After fundamentals': 'muted', Later: 'muted' };
const STAGES = ['beginner', 'intermediate', 'advanced'];
const LEVELS = [
  ['L1', 'Awareness', 'Define it, explain its purpose, spot it in real UIs', 'Introductions, discoveries, learning experiments', '"I\'m investigating…"'],
  ['L2', 'Practical', 'Build it independently, explain the steps, name common mistakes', 'Tutorials, demos, interface recreations', '"How to…"'],
  ['L3', 'Engineering', 'Compare alternatives, debug, test a11y/responsive/perf, cite evidence', 'Breakdowns, comparisons, AI-code evaluations, case studies', 'Technical analysis'],
  ['L4', 'Advanced', 'Analyse browser/framework behaviour and specs, defend design with evidence', 'Investigations, original experiments, architecture analysis', 'Advanced / research'],
];

export default function Curriculum({ records, param }) {
  const clock = usePlanClock(records.plan);
  const cycle = currentCycle(clock);
  const [open, setOpen] = useState(null);
  const [level, setLevel] = useState(null);
  if (param) {
    const d = (records.domain ?? []).find((x) => x.code === param);
    return d ? <DomainPage d={d} records={records} cycle={cycle} /> : <Empty title="Domain not found">There is no domain “{param}”. <a className="text-navy underline" href="#/curriculum">Back to the curriculum</a></Empty>;
  }
  const V = records.values;
  const domains = new Map((records.domain ?? []).map((d) => [d.code, d]));
  const topics = records.topic ?? [];
  const roadmap = records.roadmap?.cycles ?? [];

  return (
    <>
      <PageHeader eyebrow="Learn · Section 02" title="Curriculum"
        aside={<>
          <Stat n={topics.length} k="Topics" />
          <Stat n={roadmap.length} k="Cycles" />
          <Stat n={8} k="Domains" />
        </>}>
        Eight domains, every topic from the brief, in learning order. Fundamentals before frameworks, one framework at a time. Each level is earned through an assessment that shows the work.
      </PageHeader>

      {/* Roadmap */}
      <section aria-labelledby="roadmap-h" className="mb-10">
        <SectionLabel id="roadmap-h" aside="From docs/roadmap.md">Roadmap · {roadmap.length} cycles of 2 weeks</SectionLabel>
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {roadmap.map((c) => {
            const list = topics.filter((t) => t.cycle === c.n);
            const now = c.n === cycle;
            const done = list.length > 0 && list.every((t) => t.level_current >= t.level_target);
            return (
              <li key={c.n} className="min-w-0" aria-current={now ? 'step' : undefined}>
                <Card current={now} onOpen={() => setOpen(c.n)}
                  eyebrow={`Cycle ${c.n}`}
                  aside={now ? <Badge tone="electric">Now</Badge> : done ? <Badge tone="ok">Done</Badge> : <span className="whitespace-nowrap font-mono text-[0.6875rem] text-faint">wk {c.weeks}</span>}
                  title={c.theme} line={c.flagship}
                  meta={<span className="whitespace-nowrap font-mono text-xs text-faint">{list.length} topics</span>} />
              </li>
            );
          })}
        </ol>
      </section>

      {open && (() => {
        const c = roadmap.find((x) => x.n === open);
        const list = topics.filter((t) => t.cycle === c.n);
        const doms = [...new Set(list.map((t) => t.domain))].sort();
        return (
          <Modal side eyebrow={`Cycle ${c.n} · weeks ${c.weeks}${c.n === cycle ? ' · now' : ''}`} title={c.theme} onClose={() => setOpen(null)}
            footer={<a href={`#/topics/cycle-${c.n}`} className="ml-auto rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900">Open in the topic tracker →</a>}>
            <dl className="space-y-4">
              <Field name="Flagship work">{c.flagship}</Field>
              <Field name="Milestone">{c.milestone}</Field>
              <Field name="Domains">{doms.length ? <span className="flex flex-wrap gap-1.5">{doms.map((d) => <a key={d} href={`#/curriculum/${d}`} className="rounded-md bg-navy-50 px-2 py-0.5 text-xs font-semibold text-navy hover:underline">{d} · {V.domain_names[d]}</a>)}</span> : null}</Field>
              <Field name={`Topics (${list.length})`}>{list.length ? <ul className="space-y-1.5">{list.map((t) => <li key={t.slug} className="flex items-center justify-between gap-3"><a href={`#/topics/${t.slug}`} className="text-navy hover:underline">{t.name}</a><span className="shrink-0 font-mono text-xs text-faint">target L{t.level_target ?? '–'}</span></li>)}</ul> : null}</Field>
            </dl>
          </Modal>
        );
      })()}

      <PrereqMap records={records} cycle={cycle} />

      {/* Domains */}
      <SectionLabel aside="Priority from ARCHITECTURE §5.2">Domains</SectionLabel>
      <ul className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {V.domain.map((code) => {
          const d = domains.get(code);
          const list = topics.filter((t) => t.domain === code);
          const [prio, why] = PRIORITY[code];
          const ev = list.filter((t) => t.level_current).length;
          return (
            <li key={code} className="min-w-0">
              <a href={`#/curriculum/${code}`} className="group flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-navy/30 hover:shadow-lift">
                <span className="flex items-start justify-between gap-3">
                  <span className="font-display text-[2.75rem] font-[700] leading-none tracking-tight text-navy">{code}</span>
                  <Badge tone={TONE[prio]}>{prio}</Badge>
                </span>
                <span className="mt-3 font-display text-lg font-[650] leading-snug group-hover:text-navy">{V.domain_names[code]}</span>
                <span className="mb-5 mt-1 text-sm text-muted">{why}</span>
                <span className="mt-auto flex h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
                  {STAGES.map((s, i) => { const n = list.filter((t) => t.stage === s).length; return n ? <span key={s} style={{ flexGrow: n }} className={['bg-navy-100', 'bg-navy/60', 'bg-navy'][i]} /> : null; })}
                </span>
                <span className="mt-2 grid grid-cols-3 gap-2 text-[0.6875rem] text-muted">
                  {STAGES.map((s) => <span key={s} className="min-w-0"><span className="block font-display text-base font-[650] text-ink">{list.filter((t) => t.stage === s).length}</span><span className="block truncate whitespace-nowrap" title={s}>{s}</span></span>)}
                </span>
                <span className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                  <span className="whitespace-nowrap font-mono text-faint">{list.length} topics{ev ? ` · ${ev} levelled` : ''}</span>
                  <span className="whitespace-nowrap font-semibold text-navy">Open <span aria-hidden="true" className="inline-block transition-transform group-hover:translate-x-0.5">→</span></span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>

      {/* Level ladder: name and one line; what it proves, unlocks and how to frame it are in the detail view. */}
      <SectionLabel aside="Click a level for the details">What each level proves and unlocks</SectionLabel>
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {LEVELS.map(([l, name, proof], i) => (
          <li key={l} className="min-w-0">
            <Card onOpen={() => setLevel(i)}
              eyebrow={`Level ${i + 1} of 4`}
              aside={<span className="flex items-end gap-[3px]" aria-hidden="true">{[1, 2, 3, 4].map((n) => <span key={n} style={{ height: 4 + n * 3 }} className={`w-[7px] rounded-[2px] ${n <= i + 1 ? 'bg-navy' : 'bg-line'}`} />)}</span>}
              title={<><span className="text-navy">{l}</span> {name}</>} line={proof} />
          </li>
        ))}
      </ol>
      {level !== null && (() => {
        const [l, name, proof, unlocks, framing] = LEVELS[level];
        return (
          <Modal side eyebrow={`${l} means Level ${level + 1} of 4`} title={`Level ${level + 1}: ${name}`} onClose={() => setLevel(null)}>
            <p className="text-sm leading-relaxed text-muted">The four levels: <b className="text-ink">L1 Awareness</b> (you can explain it), <b className="text-ink">L2 Practical</b> (you can build it alone), <b className="text-ink">L3 Engineering</b> (you can compare, test and defend it), <b className="text-ink">L4 Advanced</b> (you can analyse how browsers and frameworks do it). A level counts only after an assessment with evidence.</p>
            <dl className="mt-5 space-y-4">
              <Field name="What it proves">{proof}</Field>
              <Field name="Content it unlocks">{unlocks}</Field>
              <Field name="How to frame the video">{framing}</Field>
            </dl>
          </Modal>
        );
      })()}
    </>
  );
}

function DomainPage({ d, records, cycle }) {
  const V = records.values;
  const topics = records.topic ?? [];
  const bySlug = new Map(topics.map((t) => [t.slug, t]));
  const ordered = (d.topics ?? []).map((s) => bySlug.get(s)).filter(Boolean);
  const res = (slugs) => (slugs ?? []).map((s) => (records.resource ?? []).find((r) => r.slug === s)).filter(Boolean);
  const creators = (d.creators ?? []).map((s) => (records.creator ?? []).find((c) => c.slug === s)).filter(Boolean);
  const [prio, why] = PRIORITY[d.code];
  const ev = ordered.filter((t) => t.level_current).length;

  return (
    <>
      <a href="#/curriculum" className="text-sm font-medium text-navy hover:underline">← Curriculum</a>
      <header className="grid-paper mb-8 mt-3 overflow-hidden rounded-3xl bg-abyss p-6 text-paper shadow-lift md:p-10">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-3xl">
            <p className="label-mono text-electric">Domain {d.code.slice(1)} of 8 · {prio}</p>
            <h1 className="mt-2 font-display text-page font-[650] tracking-[-0.02em]">{d.name}</h1>
            <p className="mt-3 text-paper/70">{why}. {d.duration}</p>
          </div>
          <dl className="grid grid-cols-3 gap-6">
            {[[ordered.length, 'Topics'], [new Set(ordered.map((t) => t.cycle).filter(Boolean)).size, 'Cycles'], [(d.subdomains ?? []).length, 'Brief items']].map(([n, k]) => (
              <div key={k} className="flex flex-col-reverse"><dt className="label-mono mt-1.5 text-[0.625rem] text-paper/60">{k}</dt><dd className="font-display text-stat font-[650]">{n}</dd></div>
            ))}
          </dl>
        </div>
        <ul className="mt-6 flex flex-wrap gap-1.5" aria-label="Subdomains from the brief">
          {(d.subdomains ?? []).map((s) => <li key={s}><Badge tone="dark">{s}</Badge></li>)}
        </ul>
      </header>

      {/* Learning order: one numbered sequence on a balanced grid; stage on each card */}
      <section aria-labelledby="order-h" className="mb-8">
        <SectionLabel id="order-h" aside={STAGES.map((s) => `${ordered.filter((t) => t.stage === s).length} ${s}`).join(' · ')}>Topics in learning order</SectionLabel>
        <ol className={`grid gap-4 ${balancedCols(ordered.length)}`}>
          {ordered.map((t, i) => (
            <li key={t.slug} className="min-w-0">
              <a href={`#/topics/${t.slug}`} className="group flex h-full gap-4 rounded-2xl border border-line bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-navy/30 hover:shadow-lift">
                <span aria-hidden="true" className="font-display text-2xl font-[700] leading-none tabular-nums text-navy/70 group-hover:text-navy">{String(i + 1).padStart(2, '0')}</span>
                <span className="flex min-w-0 grow flex-col">
                  <span className="label-mono truncate whitespace-nowrap text-faint">{t.stage} · cycle {t.cycle}</span>
                  <span className="mt-1 font-medium leading-snug group-hover:text-navy"><span className="sr-only">{i + 1}. </span>{t.name}</span>
                  <span className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <LevelMeter current={t.level_current} target={t.level_target} names={V.level_names} compact />
                    <Badge tone={t.cycle === cycle ? 'electric' : STATUS_TONE[t.status]}>{t.cycle === cycle ? 'This cycle' : label(t.status)}</Badge>
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ListPanel title="Expected competencies" items={d.competencies} />
        <ListPanel title="Assessment criteria" items={d.assessment_criteria} />
        <ListPanel title="Practical exercises" items={d.exercises} />
        <ListPanel title="Project ideas" items={d.projects} />
        <ListPanel title="Potential YouTube videos" items={d.video_ideas} accent />
        <ListPanel title="Knowledge gaps to watch for" items={d.gaps_to_watch} warn />
        <ListPanel title="Prerequisites" items={d.prerequisites} />
        <Panel title="Recommended educators and creators">
          {creators.length ? (
            <ul className="flex flex-wrap gap-2">{creators.map((c) => (
              <li key={c.slug}><a href={c.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-paper py-1 pl-1 pr-3 text-sm ring-1 ring-inset ring-line hover:ring-navy/40">
                <span aria-hidden="true" className={`grid h-6 w-6 place-items-center rounded-full font-display text-[0.625rem] font-[700] ${c.role === 'primary' ? 'bg-navy text-electric' : 'bg-navy-50 text-navy'}`}>{c.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('')}</span>{c.name}<span className="sr-only">(opens in a new tab)</span>
              </a></li>
            ))}</ul>
          ) : <p className="text-sm text-muted">None listed.</p>}
        </Panel>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <ResPanel title="Official documentation" list={res(d.official_docs)} />
        <ResPanel title="Books" list={res(d.books)} empty="No book needed: the official docs cover this domain." />
        <ResPanel title="Video and interactive courses" list={res(d.courses)} empty="No course needed: practise through the flagship." />
      </div>

      {d.publish_qualification && (
        <>
          <h2 className="mb-4 mt-8 font-display text-section font-[650] tracking-tight text-ink">What qualifies you to publish at each level</h2>
          <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-card sm:grid-cols-2 xl:grid-cols-4">
            {['L1', 'L2', 'L3', 'L4'].map((l, i) => (
              <div key={l} className="bg-white p-5">
                <dt className="font-display text-card font-[650]"><span className="text-navy">{l}</span> {V.level_names[i + 1]}</dt>
                <dd className="mt-2 text-sm text-muted">{d.publish_qualification[l]}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <p className="mt-4 font-mono text-xs text-faint">{d.file}</p>
    </>
  );
}

function ListPanel({ title, items, accent, warn }) {
  return (
    <Panel title={title}>
      {items?.length ? (
        <ul className="space-y-2 text-sm">{items.map((x) => (
          <li key={x} className="flex gap-2.5"><span aria-hidden="true" className={warn ? 'text-critical' : accent ? 'text-electric-600' : 'text-navy'}>{warn ? '!' : '▸'}</span><span>{x}</span></li>
        ))}</ul>
      ) : <p className="text-sm italic text-faint">Not recorded yet</p>}
    </Panel>
  );
}

function ResPanel({ title, list, empty = 'None listed.' }) {
  return (
    <Panel title={title}>
      {list.length ? (
        <ul className="space-y-3">{list.map((r) => (
          <li key={r.slug} className="text-sm">
            <ExtLink href={r.url} className="font-medium">{r.name}</ExtLink>
            <span className="mt-1 flex flex-wrap gap-1.5">
              <Badge tone={r.cost === 'free' ? 'ok' : 'electric'}>{r.cost}</Badge>{r.official && <Badge tone="navy">official</Badge>}
              {r.verified === 'unverified' && <Badge tone="critical">unverified</Badge>}
            </span>
          </li>
        ))}</ul>
      ) : <p className="text-sm text-muted">{empty}</p>}
    </Panel>
  );
}

