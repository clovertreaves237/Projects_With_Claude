// Shared UI primitives. Tokens live in index.css.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { label } from '../lib/format.js';
import { markSvg } from '../../../brand/mark.mjs';
import RadarMark from './RadarMark.jsx';
export { label, RadarMark };

// Every page opens with the same dark brand band: mark + eyebrow, title, one sentence, the page's numbers.
// Components inside the band (Stat, buttons) switch to their on-dark look through this context and .page-band CSS.
export const OnDark = createContext(false);
const MARK = markSvg({ id: 'band' });
export const MarkIcon = ({ className = 'h-5 w-5' }) => <span aria-hidden="true" className={`block shrink-0 [&>svg]:h-full [&>svg]:w-full ${className}`} dangerouslySetInnerHTML={{ __html: MARK }} />;

// Layout (same on every page): eyebrow, title, one short paragraph, then the page's numbers and actions
// in one row underneath; the animated radar mark sits on the right from 640 px up (radar={false} hides it).
export function PageHeader({ eyebrow, title, children, aside, radar = true }) {
  return (
    <header className="page-band grid-paper relative mb-8 overflow-hidden rounded-3xl bg-abyss px-6 py-7 text-paper shadow-lift md:px-8 md:py-8">
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgb(30_58_138_/_0.50),transparent)]" />
      <div className="relative flex items-center justify-between gap-8">
        <div className="min-w-0 max-w-3xl">
          {eyebrow && <p className="label-mono flex flex-wrap items-center gap-x-2.5 gap-y-2 text-electric"><MarkIcon className={`h-5 w-5 ${radar ? 'sm:hidden' : ''}`} />{eyebrow}</p>}
          <h1 className="mt-3 font-display text-page font-[650] tracking-[-0.02em]">{title}</h1>
          {children && <p className="measure mt-3 text-body text-paper/75">{children}</p>}
          {aside && <OnDark.Provider value={true}><div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-4">{aside}</div></OnDark.Provider>}
        </div>
        {radar && <RadarMark className="hidden sm:block" />}
      </div>
    </header>
  );
}

// A small instrument readout: mono label over a display numeral.
export function Readout({ value, children, tone = 'ink', className = '' }) {
  const color = { ink: 'text-ink', navy: 'text-navy', critical: 'text-critical', ok: 'text-ok', paper: 'text-paper', electric: 'text-electric' }[tone];
  return (
    <div className={className}>
      <p className={`whitespace-nowrap font-display text-stat font-[650] tabular-nums tracking-tight ${color}`}>{value}</p>
      <p className="label-mono mt-1.5 text-faint">{children}</p>
    </div>
  );
}

export function Panel({ title, action, children, className = '', tone = 'white', id }) {
  const tones = { white: 'bg-white border-line', paper: 'bg-paper border-line', dark: 'bg-abyss border-abyss-2 text-paper' };
  return (
    <section id={id} className={`min-w-0 rounded-2xl border p-5 shadow-card ${tones[tone]} ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className={`font-display text-card font-[650] tracking-tight ${tone === 'dark' ? 'text-paper' : 'text-ink'}`}>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export const PanelLink = ({ href, children }) => (
  <a href={href} className="group inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-navy-900">
    {children}<span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
  </a>
);

const TONES = {
  navy: 'bg-navy-50 text-navy ring-navy/15',
  solid: 'bg-navy text-paper ring-navy',
  electric: 'bg-electric-50 text-ink ring-electric/70',
  critical: 'bg-critical/8 text-critical ring-critical/25',
  ok: 'bg-ok/8 text-ok ring-ok/25',
  muted: 'bg-white text-muted ring-line',
  dark: 'bg-white/10 text-paper/85 ring-white/15',
};
export function Badge({ tone = 'muted', children, title, dot = false }) {
  return (
    <span title={title} className={`inline-flex max-w-full min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[0.75rem] font-medium leading-5 ring-1 ring-inset ${TONES[tone]}`}>
      {dot && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />}
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
}

// Level 1–4 as four stepped bars, echoing the radar rings. The current level comes from assessments; the target is outlined.
export function LevelMeter({ current, target, names, compact = false, dark = false }) {
  const text = current ? `L${current} ${names?.[current] ?? ''}` : null;
  // Display only (not a control): filled bars = level reached through assessments, outlined = the target.
  return (
    <div className="flex cursor-default select-none items-center gap-2.5" role="img"
      title={`Level meter (display only). Filled: level reached through assessments${current ? ` (L${current})` : ' (none yet)'}. Outlined: target L${target ?? '–'}. Log an assessment to fill it.`}
      aria-label={`${current ? `Level ${current} ${names?.[current] ?? ''}, ` : 'No level yet, '}target level ${target ?? 'not set'}`}>
      <div className="flex items-end gap-[3px]" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} style={{ height: 4 + n * 3 }}
            className={`w-[7px] rounded-[2px] ${current >= n ? (dark ? 'bg-electric' : 'bg-navy') : target >= n ? (dark ? 'border border-electric/70' : 'border border-navy/45 bg-navy-50') : dark ? 'bg-white/10' : 'bg-line'}`} />
        ))}
      </div>
      {!compact && <span className={`font-mono text-[0.6875rem] ${dark ? 'text-paper/70' : 'text-muted'}`}>{text ? <>{text} <span aria-hidden="true">→</span> L{target ?? '–'}</> : <>Target L{target ?? '–'} {names?.[target] ?? ''}</>}</span>}
    </div>
  );
}

// Difficulty of studying a topic, read from its `stage` (no new data): beginner = Easy, intermediate = Moderate,
// advanced = Hard. Three bars, filled up to the difficulty, always with the word, so it never relies on the bars alone.
export const DIFFICULTY = {
  beginner: { n: 1, name: 'Easy', hint: 'Quick to pick up; a good first study block.' },
  intermediate: { n: 2, name: 'Moderate', hint: 'Needs practice: plan an exercise and a second pass.' },
  advanced: { n: 3, name: 'Hard', hint: 'Tough but worth it: give it its own day and expect a gap or two.' },
};
export function Difficulty({ stage, compact = false }) {
  const d = DIFFICULTY[stage];
  if (!d) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap" title={`${d.name}: ${d.hint}`}>
      <span className="flex items-end gap-[2px]" aria-hidden="true">
        {[1, 2, 3].map((i) => <span key={i} style={{ height: 3 + i * 3 }} className={`w-[5px] rounded-[1.5px] ${i <= d.n ? (d.n === 3 ? 'bg-navy-900' : d.n === 2 ? 'bg-navy' : 'bg-navy/60') : 'bg-line'}`} />)}
      </span>
      <span className={`text-xs font-medium ${compact ? 'sr-only' : 'text-muted'}`}>{d.name}<span className="sr-only"> difficulty</span></span>
    </span>
  );
}
export function DifficultyLegend() {
  return (
    <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
      <span className="label-mono text-faint">Difficulty</span>
      {Object.values(DIFFICULTY).map((d, i) => (
        <span key={d.name} className="inline-flex items-center gap-2 whitespace-nowrap"><Difficulty stage={Object.keys(DIFFICULTY)[i]} /><span className="text-faint">{['quick to pick up', 'needs practice', 'tough but worth it'][i]}</span></span>
      ))}
    </p>
  );
}

// A compact selector with a count under each option (cycles, domains): one bordered group, never wraps;
// it scrolls sideways on narrow screens instead. P-14: below 400 px a long one (more than four options) becomes a menu.
// Plain text of a label that may be JSX (<span title="Frontend Foundations">D1</span> → "D1 · Frontend Foundations").
const plain = (n) => (n === null || n === undefined || typeof n === 'boolean' ? '' : typeof n !== 'object' ? String(n) : Array.isArray(n) ? n.map(plain).join('') : `${plain(n.props?.children)}${n.props?.title ? ` · ${n.props.title}` : ''}`);
export function CountTabs({ options, value, onChange, labelText, render = (o) => o, counts, note }) {
  const long = options.length > 4;
  return (
    <div className="min-w-0">
      <p className="label-mono mb-1.5 text-faint">{labelText}{note && <span className="ml-2 normal-case tracking-normal text-faint">{note}</span>}</p>
      {long && (
        <label className="block min-[400px]:hidden"><span className="sr-only">{labelText}</span>
          <select value={String(value)} onChange={(e) => { const o = options.find((x) => String(x) === e.target.value); onChange(o ?? e.target.value); }}
            className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink shadow-card">
            {options.map((o) => <option key={o} value={String(o)}>{plain(render(o))}{counts ? ` · ${counts[o] ?? 0}` : ''}</option>)}
          </select>
        </label>
      )}
      <div className={`scroll-quiet max-w-full overflow-x-auto pb-1 ${long ? 'hidden min-[400px]:block' : ''}`}>
        <div role="group" aria-label={labelText} className="inline-flex divide-x divide-line overflow-hidden rounded-xl bg-white shadow-card ring-1 ring-inset ring-line">
          {options.map((o) => {
            const on = value === o;
            return (
              <button key={o} type="button" aria-pressed={on} onClick={() => onChange(o)}
                className={`flex min-w-[3.25rem] flex-col items-center whitespace-nowrap px-3 py-1.5 transition-colors ${on ? 'bg-navy text-paper' : 'text-ink hover:bg-navy-50'}`}>
                <span className="text-[0.8125rem] font-semibold leading-5">{render(o)}</span>
                {counts && <span className={`font-mono text-[0.625rem] leading-4 ${on ? 'text-electric' : 'text-faint'}`}>{counts[o] ?? 0}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export const STATUS_TONE = {
  'not-started': 'muted', studying: 'navy', investigating: 'navy', practising: 'navy', testing: 'navy',
  'ready-to-teach': 'electric', producing: 'electric', published: 'ok', reviewing: 'navy', 'needs-refinement': 'critical',
};

// Empty states give direction: what to create, and where.
export function Empty({ title, children, file, icon = '◌' }) {
  return (
    <div className="rounded-2xl border border-dashed border-navy/20 bg-white/60 p-6 text-center">
      <p aria-hidden="true" className="font-display text-3xl text-navy/30">{icon}</p>
      {title && <p className="mt-2 font-display text-card font-[650] text-ink">{title}</p>}
      <div className="mx-auto mt-1 max-w-xl text-sm leading-relaxed text-muted">{children}</div>
      {file && <p className="mt-3 inline-block rounded-md bg-navy-50 px-2 py-1 font-mono text-xs text-navy-900">{file}</p>}
    </div>
  );
}

// Filter chips. A chip's text never wraps. `row` keeps all chips on one line that scrolls sideways
// (for long sets such as cycles) instead of wrapping into a ragged second row.
export function Chips({ options, value, onChange, labelText, render = (o) => label(o), counts, row = false }) {
  return (
    <div role="group" aria-label={labelText} className={row ? 'scroll-quiet -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5' : 'flex flex-wrap gap-1.5'}>
      {options.map((o) => {
        const on = value === o;
        return (
          <button key={o} type="button" aria-pressed={on} onClick={() => onChange(o)}
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[0.8125rem] font-medium ring-1 ring-inset transition-colors ${on ? 'bg-navy text-paper ring-navy' : 'bg-white text-muted ring-line hover:text-ink hover:ring-navy/30'}`}>
            {render(o)}{counts && <span className={`ml-1.5 font-mono text-[0.6875rem] ${on ? 'text-electric' : 'text-faint'}`}>{counts[o] ?? 0}</span>}
          </button>
        );
      })}
    </div>
  );
}

// Page-level search box: every word must match, in any order (lib/search.js). Shows a live count and a clear button.
export function Search({ value, onChange, placeholder, labelText = 'Search', count }) {
  return (
    <div className="relative min-w-56 grow">
      <label>
        <span className="sr-only">{labelText}</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/60"><circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m14 14 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        <input type="search" value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && value && (e.stopPropagation(), onChange(''))} placeholder={placeholder}
          className="w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-24 text-sm shadow-card placeholder:text-faint focus:border-navy/40 focus:outline-none focus-visible:outline-3 focus-visible:outline-electric [&::-webkit-search-cancel-button]:hidden" />
      </label>
      <span className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
        {value && count !== undefined && <span className="font-mono text-[0.6875rem] text-faint" aria-live="polite">{count} match{count === 1 ? '' : 'es'}</span>}
        {value && <button type="button" onClick={() => onChange('')} aria-label="Clear search" className="grid h-6 w-6 place-items-center rounded-md text-xs text-muted hover:bg-paper hover:text-ink">✕</button>}
      </span>
    </div>
  );
}

export function Select({ value, onChange, children, labelText }) {
  return (
    <label className="min-w-0 max-w-full text-sm">
      <span className="sr-only">{labelText}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full max-w-72 truncate rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-card">{children}</select>
    </label>
  );
}

// Labelled field block used in detail cards: shows "Not recorded yet" when empty so gaps in a record are visible.
export function Field({ name, children, className = '' }) {
  const empty = children === null || children === undefined || children === '' || (Array.isArray(children) && !children.length);
  return (
    <div className={className}>
      <dt className="label-mono text-faint">{name}</dt>
      <dd className={`mt-1 text-sm leading-relaxed ${empty ? 'italic text-faint' : 'text-ink'}`}>{empty ? 'Not recorded yet' : children}</dd>
    </div>
  );
}

export function Progress({ value, max, tone = 'navy', labelText }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={labelText} className="h-1.5 w-full overflow-hidden rounded-full bg-line">
      <div className={`h-full rounded-full transition-[width] duration-700 ${tone === 'electric' ? 'bg-electric' : tone === 'ok' ? 'bg-ok' : 'bg-navy'}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export const ExtLink = ({ href, children, className = '' }) => (
  <a href={href} target="_blank" rel="noreferrer" className={`inline-flex max-w-full items-center gap-1 text-navy underline decoration-navy/30 underline-offset-[3px] hover:decoration-electric hover:decoration-2 ${className}`}>
    <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span><svg aria-hidden="true" viewBox="0 0 12 12" className="h-2.5 w-2.5 shrink-0"><path d="M4 2h6v6M10 2 3 9" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
    <span className="sr-only">(opens in a new tab)</span>
  </a>
);

// Header statistic: one numeral and its label. Used in every page header for consistency.
// Numbers count up once when they first appear (skipped with reduced motion). Non-numbers render as is.
export function CountUp({ value, ms = 700 }) {
  const n = typeof value === 'number' ? value : null;
  const [shown, setShown] = useState(() => (n === null || n === 0 || typeof window === 'undefined' || !document.documentElement.classList.contains('motion-ready') || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? value : 0));
  const done = useRef(false);
  useEffect(() => {
    if (n === null || done.current || shown === value) { setShown(value); return undefined; }
    done.current = true;
    const t0 = performance.now();
    let raf;
    const step = (t) => { const f = Math.min((t - t0) / ms, 1); setShown(Math.round(n * (1 - (1 - f) ** 3))); if (f < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>{shown}</>;
}

export function Stat({ n, k, tone = 'ink' }) {
  const dark = useContext(OnDark);
  const zero = n === 0 || n === '0';
  const color = dark
    ? { ink: zero ? 'text-paper/45' : 'text-paper', critical: 'text-[#FCA5A5]', navy: 'text-electric' }[tone]
    : { ink: zero ? 'text-faint' : 'text-ink', critical: 'text-critical', navy: 'text-navy' }[tone];
  return (
    <div className="min-w-14">
      <p className={`whitespace-nowrap font-display text-stat font-[650] tabular-nums ${color}`}><CountUp value={n} /></p>
      <p className={`label-mono mt-1.5 whitespace-nowrap text-[0.625rem] ${dark ? 'text-paper/65' : 'text-faint'}`}>{k}</p>
    </div>
  );
}

// Section heading inside a page: same size, colour and spacing everywhere.
export function SectionLabel({ children, aside, id }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 id={id} className="font-display text-section font-[650] tracking-tight text-ink">{children}</h2>
      {aside && <span className="shrink-0 whitespace-nowrap text-xs text-faint">{aside}</span>}
    </div>
  );
}

// View switcher (segmented control).
export function Segmented({ options, value, onChange, labelText }) {
  return (
    <div role="group" aria-label={labelText} className="inline-flex rounded-xl bg-white p-1 shadow-card ring-1 ring-inset ring-line">
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[0.8125rem] font-medium transition-colors ${value === v ? 'bg-navy text-paper' : 'text-muted hover:text-ink'}`}>{text}</button>
      ))}
    </div>
  );
}

// Grid classes for n cards that avoid a lonely last card where possible (2, 3 or 4 columns at xl).
export function balancedCols(n) {
  if (n <= 1) return 'sm:grid-cols-2 xl:grid-cols-3';
  if (n === 2) return 'sm:grid-cols-2';
  if (n === 4) return 'sm:grid-cols-2 xl:grid-cols-4';
  const score = (c) => { const r = n % c; return (r === 0 ? 0 : c - r) * 10 + (c === 3 ? 0 : 1); };
  const best = [3, 4].sort((a, b) => score(a) - score(b))[0];
  return best === 4 ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-2 xl:grid-cols-3';
}
