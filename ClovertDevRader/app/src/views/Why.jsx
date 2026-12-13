import { markSvg } from '../../../brand/mark.mjs';

// Why Clovert: the values behind the system, and where each one lives in the workspace.
// Content follows docs/ARCHITECTURE.md (§2 cycle, §2.1 axes, §2.2 level → publishing unlock, §6 Radar).
const MARK = markSvg({ id: 'why' });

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

export default function Why() {
  return (
    <div className="space-y-16 md:space-y-20">
      {/* Hero */}
      <section className="grid-paper relative overflow-hidden rounded-3xl bg-abyss px-6 py-12 text-paper shadow-lift md:px-12 md:py-16">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-28 h-96 w-96 rounded-full bg-navy/60 blur-3xl" />
        <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_auto]">
          <div className="max-w-3xl">
            <p className="label-mono text-electric">Why Clovert</p>
            <h1 className="mt-4 font-display text-[2.5rem] font-[650] leading-[1.02] tracking-[-0.03em] sm:text-[3.75rem]">
              Not another tutorial channel. <span className="text-electric">An engineer you can check.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-[1.0625rem] leading-relaxed text-paper/75">
              CLOVERT REAVES is a frontend engineer learning in public, with AI as a collaborator and evidence as the standard.
              Clovert Dev Radar is the system behind it: every topic, source, experiment and video is a record you can open and check.
            </p>
            <p className="mt-8 font-display text-lg leading-snug text-paper/80">
              Understand the technology. Challenge the output. <span className="text-electric">Engineer the experience.</span>
            </p>
          </div>
          <span aria-hidden="true" className="mx-auto block h-48 w-48 drop-shadow-[0_20px_50px_rgb(251_191_36_/_0.18)] sm:h-60 sm:w-60 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: MARK }} />
        </div>
      </section>

      {/* Values */}
      <section aria-labelledby="values">
        <Eyebrow id="values" kicker="The three rings">Three values, one standard</Eyebrow>
        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {VALUES.map((v, i) => (
            <article key={v.n} className="flex flex-col rounded-2xl border border-line bg-white p-6 shadow-card">
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-electric-600">{v.n}</span>
                <Rings active={i} />
              </div>
              <p className="label-mono mt-5 text-faint">{v.ring}</p>
              <h3 className="mt-1.5 font-display text-2xl font-[650] leading-tight tracking-tight">{v.title}</h3>
              <span aria-hidden="true" className="mt-4 block h-[3px] w-10 rounded-full bg-electric" />
              <p className="mt-4 font-display text-[1.0625rem] font-[600] text-navy">{v.lead}</p>
              <p className="mt-2 grow text-[0.9375rem] leading-relaxed text-muted">{v.text}</p>
              <p className="mt-5 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-4">
                {v.links.map(([href, t]) => <a key={href} href={href} className="text-sm font-semibold text-navy hover:underline">{t} →</a>)}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Comparison */}
      <section aria-labelledby="compare">
        <Eyebrow id="compare" kicker="The difference">What changes when evidence is the standard</Eyebrow>
        <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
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
        <h2 id="loop" className="mt-3 max-w-2xl font-display text-[2rem] font-[650] leading-tight tracking-tight sm:text-[2.5rem]">One cycle, repeated every two weeks.</h2>
        <ol className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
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

      {/* Level → content */}
      <section aria-labelledby="unlock">
        <Eyebrow id="unlock" kicker="Levels unlock content">Each level earns a kind of video</Eyebrow>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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

      {/* Closing */}
      <section className="rounded-3xl border border-line bg-white px-6 py-14 text-center shadow-card md:px-12">
        <p className="label-mono text-navy">It's about the why, not the hype</p>
        <p className="mx-auto mt-4 max-w-3xl font-display text-[1.875rem] font-[650] leading-tight tracking-tight sm:text-[2.5rem]">
          Every claim can be opened, checked and traced back to the work behind it.
        </p>
        <p className="mt-8 flex flex-wrap justify-center gap-3">
          <a href="#/dashboard" className="rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-paper shadow-card hover:bg-navy-900">Open the command deck</a>
          <a href="#/planner" className="rounded-xl px-5 py-2.5 text-sm font-semibold text-navy ring-1 ring-inset ring-navy/25 hover:bg-navy-50">See this week's plan</a>
        </p>
      </section>
    </div>
  );
}

function Eyebrow({ id, kicker, children }) {
  return (
    <div className="max-w-3xl">
      <p className="label-mono flex items-center gap-2 text-navy"><span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-electric" />{kicker}</p>
      <h2 id={id} className="mt-2 font-display text-[2rem] font-[650] leading-tight tracking-[-0.025em] sm:text-[2.5rem]">{children}</h2>
    </div>
  );
}

// The mark's three rings, with this value's ring highlighted.
function Rings({ active }) {
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden="true">
      {[7, 12.5, 18].map((r, i) => (
        <circle key={r} cx="20" cy="20" r={r} fill="none" strokeWidth="3" stroke={i === active ? '#1E3A8A' : '#DCE4F6'} />
      ))}
      <circle cx="20" cy="20" r="2.5" fill="#FBBF24" />
    </svg>
  );
}
