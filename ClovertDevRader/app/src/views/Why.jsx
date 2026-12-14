import { useEffect, useState } from 'react';
import { CountUp } from '../components/ui.jsx';

// Why Clovert: the academy's front page. Its signature interaction is the CLOVERT mark itself: the three rings
// are the three values; exploring each one lights its ring (keyboard, touch and mouse alike). Every number
// on this page is counted from the records: nothing is invented.
// Content follows docs/ARCHITECTURE.md (§2 cycle, §2.1 axes, §2.2 level → publishing unlock, §6 Radar).
const VALUES = [
  {
    n: '01', ring: 'Inner ring', title: 'Understand the technology', lead: 'Fundamentals before frameworks',
    text: 'HTML, CSS and JavaScript come first, then one framework at a time. Every topic is studied from primary sources: specs, MDN, web.dev and the people who build the platform.',
    links: [['#/curriculum', 'Curriculum'], ['#/resources', 'Resource library']],
  },
  {
    n: '02', ring: 'Middle ring', title: 'Challenge the output', lead: 'AI is a collaborator, not an authority',
    text: 'Generated code and generated news are both drafts. Each is questioned, measured and verified before it is trusted, and each update carries one maturity label from an official source.',
    links: [['#/ai-lab', 'AI experiments'], ['#/radar', 'Intelligence feed']],
  },
  {
    n: '03', ring: 'Outer ring', title: 'Engineer the experience', lead: 'Interfaces people can use',
    text: 'Accessible, responsive, fast and honest about limits. The flagship project turns an AI-generated dashboard into an engineered one, step by measured step.',
    links: [['#/projects', 'Flagship project'], ['#/gaps', 'Gap register']],
  },
];

const COMPARE = [
  ['Skill claims', 'Confidence, or a finished course', 'A level counts when an assessment shows the work: a commit, a recording, a measurement'],
  ['AI-written code', 'Copied, shipped, hoped for the best', 'Compared, tested for accessibility and performance, and its limits written down'],
  ['Industry news', 'Hype from whoever posts first', 'Official sources, triaged weekly, each item labelled from "announced" to "widely supported"'],
  ['Order of learning', 'Whatever framework is trending', 'Fundamentals first, then one framework at a time, cycle by cycle'],
  ['Mistakes', 'Quietly edited out', 'Logged as gaps. A critical gap holds back its own topic until it is closed'],
  ['Publishing', 'Teach first, learn later', 'Teaching is unlocked by level; earlier videos are framed honestly as investigations'],
];

const LOOP = [
  ['Study & investigate', 'Primary sources, the Radar, and one question per topic.', '#/topics', 'Topic tracker'],
  ['Build & experiment', 'Exercises, the flagship, and AI experiments with recorded prompts.', '#/projects', 'Projects'],
  ['Verify', 'Assessments against the rubric; the readiness gate before teaching.', '#/assessments', 'Competency'],
  ['Publish & refine', 'Videos by series, then review, log gaps and raise the next target.', '#/pipeline', 'Production'],
];

const UNLOCK = [
  ['L1', 'Awareness', 'Explain what it is and the problem it solves', 'Discoveries and learning experiments', '"I\'m investigating…"'],
  ['L2', 'Practical', 'Build it independently and name the common mistakes', 'Tutorials, demos, interface recreations', '"How to…"'],
  ['L3', 'Engineering', 'Compare alternatives, debug, test, explain trade-offs', 'Breakdowns, comparisons, AI-code evaluations', 'Technical analysis'],
  ['L4', 'Advanced', 'Analyse browser behaviour and specs, defend designs', 'Investigations and architecture analysis', 'Advanced research'],
];

const WELCOME_KEY = 'clovert.welcomed';

export default function Why({ records, inbox }) {
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState(() => new Set([0]));
  const explore = (i) => { setActive(i); setSeen((x) => new Set(x).add(i)); };
  const all = seen.size === VALUES.length;
  useEffect(() => { try { localStorage.setItem(WELCOME_KEY, '1'); } catch { /* ignore */ } }, []);

  const resources = records.resource ?? [];
  const inside = [
    [records.domain?.length ?? 0, 'domains', 'from foundations to industry intelligence', '#/curriculum'],
    [records.topic?.length ?? 0, 'topics', 'each with an exercise and a target level', '#/topics'],
    [records.roadmap?.cycles.length ?? 0, 'two-week cycles', 'a roadmap from CSS layout to Next.js', '#/planner'],
    [resources.filter((r) => r.verified !== 'unverified').length, 'checked resources', `${resources.filter((r) => r.official).length} of them official documentation`, '#/resources'],
    [records.video?.length ?? 0, 'video briefs', 'hook, shot list and thumbnail for each', '#/ideas'],
    [Object.keys(inbox?.sources ?? {}).length + (inbox?.manual?.length ?? 0), 'Radar sources', 'official feeds, triaged every Sunday', '#/radar'],
  ];
  const v = VALUES[active];

  return (
    <div className="space-y-16 md:space-y-24">
      {/* Hero: the method, explored through the mark */}
      <section aria-labelledby="why-h" className="grid-paper relative overflow-hidden rounded-3xl bg-abyss px-6 py-10 text-paper shadow-lift md:px-12 md:py-14">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(closest-side,rgb(30_58_138_/_0.6),transparent)]" />
        <div className="relative flex items-center justify-between gap-3">
          <p className="label-mono text-electric">The Clovert method</p>
          <p className="rounded-full bg-white/[0.08] px-3 py-1 font-mono text-xs text-paper/85 ring-1 ring-inset ring-white/15" aria-live="polite">
            <span className="text-electric">✦</span> {seen.size}/{VALUES.length} values explored
          </p>
        </div>
        <div className="relative mt-8 grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <h1 id="why-h" className="font-display text-[clamp(2.25rem,8.5vw,5rem)] font-[700] leading-[0.95] tracking-[-0.04em]">
              {VALUES.map((x, i) => (
                <span key={x.n} className={`block transition-colors duration-300 ${i === active ? 'text-electric' : seen.has(i) ? 'text-paper' : 'text-paper/45'}`}>{x.title.split(' ')[0]}.</span>
              ))}
            </h1>
            <p className="mt-6 max-w-xl text-[1.0625rem] leading-relaxed text-paper/75">
              CLOVERT REAVES is a frontend engineer learning in public, with AI as a collaborator and evidence as the standard. Clovert Dev Radar is the system behind it: every topic, source, experiment and video is a record you can open and check.
            </p>
            <div role="tablist" aria-label="The three values" className="mt-8 grid gap-2 sm:grid-cols-3">
              {VALUES.map((x, i) => (
                <button key={x.n} type="button" role="tab" id={`value-tab-${i}`} aria-selected={i === active} aria-controls="value-panel"
                  onClick={() => explore(i)} onMouseEnter={() => explore(i)} onFocus={() => explore(i)}
                  className={`rounded-2xl px-4 py-3 text-left ring-1 ring-inset transition-colors ${i === active ? 'bg-electric text-ink ring-electric' : 'bg-white/[0.05] text-paper ring-white/15 hover:bg-white/10'}`}>
                  <span className={`font-mono text-xs ${i === active ? 'opacity-75' : 'text-electric'}`}>{x.n} · {x.ring}</span>
                  <span className="mt-1 block font-display text-[1.0625rem] font-[650] leading-tight">{x.title}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="min-w-0">
            <MethodMark active={active} seen={seen} onPick={explore} />
          </div>
        </div>
        <div id="value-panel" role="tabpanel" aria-labelledby={`value-tab-${active}`} key={active} className="relative mt-8 grid gap-4 rounded-2xl bg-white/[0.05] p-5 ring-1 ring-inset ring-white/10 animate-rise md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:p-6">
          <div>
            <p className="font-display text-xl font-[650] text-electric">{v.lead}</p>
            <p className="mt-2 max-w-3xl leading-relaxed text-paper/80">{v.text}</p>
          </div>
          <p className="flex flex-wrap gap-2">{v.links.map(([href, t]) => <a key={href} href={href} className="rounded-xl px-3.5 py-2 text-sm font-semibold text-paper ring-1 ring-inset ring-white/25 hover:bg-white/10">{t} →</a>)}</p>
        </div>
        <p className={`relative mt-6 flex flex-wrap items-center gap-3 transition-opacity duration-500 ${all ? 'opacity-100' : 'opacity-0'}`} aria-hidden={!all}>
          <a href="#/planner" tabIndex={all ? 0 : -1} className="rounded-xl bg-electric px-5 py-3 text-sm font-semibold text-ink shadow-lift hover:bg-[#FCD34D]">Start your first cycle →</a>
          <span className="text-sm text-paper/70">You've seen the method. The planner turns it into today's work.</span>
        </p>
      </section>

      {/* What's inside: counted from the records */}
      <section aria-labelledby="inside-h">
        <Eyebrow id="inside-h" kicker="What's inside">An academy you can audit</Eyebrow>
        <ul className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-3xl border border-line bg-line shadow-card sm:grid-cols-2 lg:grid-cols-3">
          {inside.map(([n, k, d, href]) => (
            <li key={k} className="flex">
              <a href={href} className="group flex grow flex-col bg-white p-6 transition-colors hover:bg-navy-50 md:p-8">
                <span className="font-display text-[clamp(2.75rem,7vw,4rem)] font-[700] leading-none tracking-[-0.04em] text-navy"><CountUp value={n} /></span>
                <span className="mt-3 font-display text-lg font-[650]">{k}</span>
                <span className="mt-1 text-sm text-muted">{d}</span>
                <span aria-hidden="true" className="mt-4 text-sm font-semibold text-navy opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">Open →</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* Comparison */}
      <section aria-labelledby="compare">
        <Eyebrow id="compare" kicker="The difference">What changes when evidence is the standard</Eyebrow>
        <div className="mt-8 overflow-hidden rounded-3xl border border-line bg-white shadow-card">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">A typical tutorial channel compared with CLOVERT REAVES</caption>
            <thead>
              <tr>
                <th scope="col" className="label-mono w-[22%] bg-paper px-4 py-3 text-muted md:px-6"><span className="sr-only">Area</span></th>
                <th scope="col" className="label-mono bg-paper px-4 py-3 text-muted md:px-6">Typical tutorial channel</th>
                <th scope="col" className="label-mono bg-navy px-4 py-3 text-electric md:px-6">CLOVERT REAVES</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([area, them, us]) => (
                <tr key={area} className="border-t border-line align-top">
                  <th scope="row" className="px-4 py-4 font-display text-[0.9375rem] font-[650] md:px-6">{area}</th>
                  <td className="px-4 py-4 text-muted md:px-6">{them}</td>
                  <td className="bg-navy-50 px-4 py-4 font-medium text-ink md:px-6">{us}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* The loop */}
      <section aria-labelledby="loop" className="grid-paper rounded-3xl bg-abyss px-6 py-12 text-paper md:px-12">
        <p className="label-mono text-electric">Inside the system</p>
        <h2 id="loop" className="mt-3 max-w-2xl font-display text-[clamp(1.625rem,5.5vw,2.5rem)] font-[650] leading-tight tracking-tight">One cycle, repeated every two weeks.</h2>
        <ol className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {LOOP.map(([t, d, href, link], i) => (
            <li key={t} className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-5">
              <p className="flex items-center gap-3 font-display text-3xl font-[650] text-electric">0{i + 1}<span aria-hidden="true" className="h-px grow bg-electric/40" /></p>
              <h3 className="mt-4 font-display text-xl font-[650]">{t}</h3>
              <p className="mt-2 grow text-sm leading-relaxed text-paper/75">{d}</p>
              <a href={href} className="mt-4 text-sm font-semibold text-electric hover:underline">{link} →</a>
            </li>
          ))}
        </ol>
      </section>

      {/* The journey: the real roadmap */}
      <section aria-labelledby="journey-h">
        <Eyebrow id="journey-h" kicker="The journey">Ten cycles, one direction</Eyebrow>
        <ol className="scroll-quiet mt-8 grid grid-flow-col auto-cols-[minmax(11rem,1fr)] gap-3 overflow-x-auto pb-2" tabIndex={0} aria-label="Roadmap, scrolls sideways">
          {(records.roadmap?.cycles ?? []).map((c, i, arr) => (
            <li key={c.n} className="relative rounded-2xl border border-line bg-white p-4 shadow-card">
              <span aria-hidden="true" className="block h-1 rounded-full bg-navy" style={{ opacity: 0.25 + (0.75 * (i + 1)) / arr.length }} />
              <p className="label-mono mt-3 text-faint">Cycle {c.n} · weeks {c.weeks}</p>
              <p className="mt-1 font-display text-[0.9375rem] font-[650] leading-snug">{c.theme}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Level → content */}
      <section aria-labelledby="unlock">
        <Eyebrow id="unlock" kicker="Levels unlock content">Each level earns a kind of video</Eyebrow>
        <ol className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {UNLOCK.map(([l, name, show, content, frame], i) => (
            <li key={l} className="relative overflow-hidden rounded-2xl border border-line bg-white p-5 shadow-card">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-navy" style={{ opacity: 0.4 + i * 0.2 }} />
              <p className="flex items-baseline justify-between"><span className="font-display text-3xl font-[650] text-navy">{l}</span><span className="label-mono text-faint">{name}</span></p>
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="label-mono text-faint">Shown by</dt><dd className="mt-1 leading-relaxed">{show}</dd></div>
                <div><dt className="label-mono text-faint">Unlocks</dt><dd className="mt-1 leading-relaxed">{content}</dd></div>
                <div><dt className="label-mono text-faint">Framing</dt><dd className="mt-1 font-medium text-navy">{frame}</dd></div>
              </dl>
            </li>
          ))}
        </ol>
      </section>

      {/* Getting started */}
      <section aria-labelledby="start-h" className="rounded-3xl border border-line bg-white px-6 py-12 shadow-card md:px-12">
        <p className="label-mono text-navy">Getting started</p>
        <h2 id="start-h" className="mt-3 max-w-3xl font-display text-[clamp(1.75rem,6vw,3rem)] font-[700] leading-[1.02] tracking-[-0.03em]">Three steps to your first evidence.</h2>
        <ol className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            ['Set your start date', 'The planner lays out every day of the first two weeks.', '#/planner', 'Open the planner'],
            ['Do today\'s block', 'Study, build, then tick it: the streak and progress start counting.', '#/dashboard', 'Open the command deck'],
            ['Show the work', 'Log an assessment with its evidence, or a gap when something is missing.', '#/assessments', 'Open competency'],
          ].map(([t, d, href, link], i) => (
            <li key={t} className="flex flex-col rounded-2xl bg-paper p-5">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-navy font-mono text-sm font-bold text-electric">{i + 1}</span>
              <h3 className="mt-4 font-display text-lg font-[650]">{t}</h3>
              <p className="mt-1 grow text-sm leading-relaxed text-muted">{d}</p>
              <a href={href} className="mt-4 text-sm font-semibold text-navy hover:underline">{link} →</a>
            </li>
          ))}
        </ol>
        <p className="mt-10 border-t border-line pt-6 font-display text-[clamp(1.25rem,4vw,1.75rem)] font-[650] leading-snug">
          Understand the technology. Challenge the output. <span className="text-electric-600">Engineer the experience.</span>
        </p>
      </section>
    </div>
  );
}

function Eyebrow({ id, kicker, children }) {
  return (
    <div className="max-w-3xl">
      <p className="label-mono flex items-center gap-2 text-navy"><span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-electric" />{kicker}</p>
      <h2 id={id} className="mt-2 font-display text-[clamp(1.75rem,6vw,3rem)] font-[700] leading-[1.02] tracking-[-0.03em]">{children}</h2>
    </div>
  );
}

// The CLOVERT mark, drawn ring by ring (same geometry as brand/mark.mjs). Each ring is one value: the explored
// ones are lit, the active one is yellow. Rings are buttons for pointer users; the tabs above serve keyboards.
const C = 60;
const pt = (r, deg) => [C + r * Math.cos((deg * Math.PI) / 180), C - r * Math.sin((deg * Math.PI) / 180)];
const arc = (r, open) => { const [x1, y1] = pt(r, open); const [x2, y2] = pt(r, -open); return `M${x1} ${y1} A${r} ${r} 0 1 0 ${x2} ${y2}`; };
const RINGS = [[14, 62, 7], [27, 48, 8], [40.5, 40, 9.5]];
function MethodMark({ active, seen, onPick }) {
  const [bx, by] = pt(41, 11);
  return (
    <svg viewBox="0 0 120 120" className="mx-auto block w-full max-w-[22rem] overflow-visible" role="img" aria-label={`The CLOVERT mark. Ring ${active + 1} of 3 is highlighted.`}>
      <defs>
        <radialGradient id="method-sweep" cx={C} cy={C} r="52" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FBBF24" stopOpacity="0" /><stop offset="0.8" stopColor="#FBBF24" stopOpacity="0.35" /><stop offset="1" stopColor="#FBBF24" stopOpacity="0" />
        </radialGradient>
      </defs>
      {[54].map((r) => <circle key={r} cx={C} cy={C} r={r} fill="none" stroke="#F9FAFB" strokeOpacity="0.08" strokeWidth="0.5" strokeDasharray="1 2" />)}
      <path d={`M${C} ${C} L${pt(52, -4).join(' ')} A52 52 0 0 0 ${pt(52, 30).join(' ')} Z`} fill="url(#method-sweep)" />
      {RINGS.map(([r, open, w], i) => (
        <g key={r} onClick={() => onPick(i)} onMouseEnter={() => onPick(i)} className="cursor-pointer">
          <path d={arc(r, open)} fill="none" stroke="transparent" strokeWidth={w + 8} strokeLinecap="round" />
          <path d={arc(r, open)} fill="none" strokeWidth={w} strokeLinecap="round"
            stroke={i === active ? '#FBBF24' : '#F9FAFB'} strokeOpacity={i === active ? 1 : seen.has(i) ? 0.85 : 0.3}
            style={{ transition: 'stroke 300ms, stroke-opacity 300ms' }} />
        </g>
      ))}
      <circle cx={C} cy={C} r="4.5" fill="#FBBF24" />
      <circle cx={bx} cy={by} r="6" fill="#FBBF24" opacity={seen.size === 3 ? 1 : 0.35} style={{ transition: 'opacity 500ms' }} />
    </svg>
  );
}
