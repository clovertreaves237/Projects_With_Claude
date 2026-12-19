import { useState } from 'react';

// Small history charts. Rules (dataviz skill): one hue per chart (no categorical palette for 8 domains or
// 10 feed categories: filter or small multiples instead), thin marks, recessive axes, hover tooltips,
// a text alternative for screen readers.

// ---- Activity calendar: one cell per day, shade = share of that day's plan blocks ticked ----
export function ActivityCalendar({ days, start, weeks = 20 }) {
  if (!start) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const monday = new Date(today); monday.setDate(today.getDate() - ((today.getDay() + 6) % 7) - (weeks - 1) * 7);
  const key = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const byDate = new Map(days.map((d) => { const x = new Date(start); x.setDate(x.getDate() + d.idx); return [key(x), d]; }));
  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, i) => { const x = new Date(monday); x.setDate(monday.getDate() + w * 7 + i); return x; }));
  const active = days.filter((d) => d.active).length;
  const fmt = (d) => d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <figure className="min-w-0">
      <div tabIndex={0} aria-label="Activity calendar (scrolls sideways)" className="scroll-quiet overflow-x-auto pb-1">
        <div className="flex gap-[3px]" role="img" aria-label={`Activity over the last ${weeks} weeks: ${active} active day${active === 1 ? '' : 's'}.`}>
          <div className="mr-1 grid grid-rows-7 gap-[3px] pt-5 font-mono text-[0.5625rem] leading-[14px] text-faint" aria-hidden="true">
            {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((d, i) => <span key={i} className="h-[14px]">{d}</span>)}
          </div>
          {cols.map((col, w) => (
            <div key={w} className="grid grid-rows-[1rem_repeat(7,14px)] gap-[3px]" aria-hidden="true">
              <span className="font-mono text-[0.5625rem] text-faint">{col[0].getDate() <= 7 ? col[0].toLocaleDateString(undefined, { month: 'short' }) : ''}</span>
              {col.map((d) => {
                const p = byDate.get(key(d));
                const f = p ? p.done / p.total : 0;
                const future = d > today;
                return (
                  <span key={key(d)} title={p ? `${fmt(d)}: ${p.done} of ${p.total} blocks` : `${fmt(d)}: outside the plan`}
                    className={`h-[14px] w-[14px] rounded-[3px] ${key(d) === key(today) ? 'ring-2 ring-navy ring-offset-1' : ''} ${!p || future ? 'bg-line/60' : f ? '' : 'bg-navy-100'}`}
                    style={p && !future && f ? { background: `rgb(251 191 36 / ${0.3 + f * 0.7})` } : undefined} />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>{active} active day{active === 1 ? '' : 's'} since the plan started</span>
        <span className="flex items-center gap-1" aria-hidden="true">none {[0, 0.34, 0.67, 1].map((f) => <span key={f} className={`h-3 w-3 rounded-[3px] ${f ? '' : 'bg-navy-100'}`} style={f ? { background: `rgb(251 191 36 / ${0.3 + f * 0.7})` } : undefined} />)} all blocks</span>
      </figcaption>
    </figure>
  );
}

// ---- Weekly bars: one series, with a hover tooltip ----
// `target`: an optional reference line (e.g. the 45-minute weekly feed budget), drawn dashed in electric.
export function WeeklyBars({ data, unit = 'items', label, target }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(...data.map((d) => d.n), target ?? 0, 1);
  const W = 560, H = 120, gap = 22;
  const bw = (W - gap * (data.length - 1)) / data.length;
  const ticks = [0, Math.ceil(max / 2), max];
  return (
    <figure className="relative">
      <figcaption className="mb-1 text-sm font-semibold text-ink">{label}</figcaption>
      <svg viewBox={`0 0 ${W + 28} ${H + 22}`} className="w-full" role="img" aria-label={`${label}: ${data.map((d) => `${d.label} ${d.n}`).join(', ')}`} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => <g key={t}><line x1="28" x2={W + 28} y1={H - (t / max) * (H - 8)} y2={H - (t / max) * (H - 8)} stroke="#E2E6EF" /><text x="22" y={H - (t / max) * (H - 8) + 3} textAnchor="end" fontSize="9" className="fill-faint font-mono">{t}</text></g>)}
        {data.map((d, i) => {
          const h = (d.n / max) * (H - 8);
          const x = 28 + i * (bw + gap);
          return (
            <g key={d.label} onMouseEnter={() => setHover(i)}>
              <rect x={x} y="0" width={bw} height={H} fill="transparent" />
              {d.n > 0 && <path d={`M${x} ${H} V${H - h + 4} q0 -4 4 -4 h${bw - 8} q4 0 4 4 V${H} Z`} fill={hover === i ? '#FBBF24' : '#1E3A8A'} />}
              <text x={x + bw / 2} y={H + 14} textAnchor="middle" fontSize="9" className="fill-faint font-mono">{d.label}</text>
            </g>
          );
        })}
        {target > 0 && (
          <g aria-hidden="true">
            <line x1="28" x2={W + 28} y1={H - (target / max) * (H - 8)} y2={H - (target / max) * (H - 8)} stroke="#8A6508" strokeWidth="1.25" strokeDasharray="4 3" />
            <text x={W + 26} y={H - (target / max) * (H - 8) - 4} textAnchor="end" fontSize="9" fill="#8A6508" className="font-mono">target {target}</text>
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute -translate-x-1/2 rounded-lg bg-abyss px-2.5 py-1.5 text-xs text-paper shadow-lift" style={{ left: `${((28 + hover * (bw + gap) + bw / 2) / (W + 28)) * 100}%`, top: 24 }}>
          <span className="font-semibold">{data[hover].n} {unit}</span><span className="text-paper/70"> · {data[hover].title ?? data[hover].label}</span>
        </div>
      )}
    </figure>
  );
}

// ---- Small multiples: one sparkline per group, shared y-scale ----
export function SparkGrid({ series, max, empty }) {
  const any = series.some((s) => s.points.length);
  if (!any) return <p className="rounded-xl border border-dashed border-navy/20 p-5 text-center text-sm text-muted">{empty}</p>;
  const W = 160, H = 44;
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {series.map((s) => {
        const pts = s.points;
        const t0 = pts[0]?.t ?? 0; const t1 = pts.at(-1)?.t ?? 1;
        const x = (t) => (t1 === t0 ? W : ((t - t0) / (t1 - t0)) * W);
        const y = (v) => H - (v / Math.max(max, 1)) * (H - 4);
        const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
        const last = pts.at(-1);
        return (
          <li key={s.key} className="rounded-xl border border-line bg-white p-3">
            <p className="flex items-baseline justify-between gap-2"><span className="truncate text-sm font-semibold">{s.name}</span><span className="font-mono text-xs text-muted">{last ? `${last.v} pts` : '—'}</span></p>
            <svg viewBox={`-2 -2 ${W + 4} ${H + 4}`} className="mt-1 h-11 w-full" role="img" aria-label={`${s.name}: ${pts.length ? `level points rose to ${last.v} by ${new Date(last.t).toLocaleDateString()}` : 'no assessments yet'}`}>
              <line x1="0" x2={W} y1={H} y2={H} stroke="#E2E6EF" />
              {pts.length > 1 && <path d={d} fill="none" stroke="#1E3A8A" strokeWidth="2" strokeLinejoin="round" />}
              {last && <circle cx={x(last.t)} cy={y(last.v)} r="4" fill="#FBBF24" stroke="#fff" strokeWidth="2" />}
            </svg>
          </li>
        );
      })}
    </ul>
  );
}

// ---- Readiness ring (5 checks) ----
export function ReadyRing({ n, total = 5, size = 34 }) {
  const R = 13, L = 2 * Math.PI * R;
  return (
    <svg viewBox="0 0 34 34" width={size} height={size} role="img" aria-label={`${n} of ${total} readiness checks`}>
      <circle cx="17" cy="17" r={R} fill="none" stroke="#E2E6EF" strokeWidth="4" />
      {n > 0 && <circle cx="17" cy="17" r={R} fill="none" stroke={n === total ? '#067647' : '#FBBF24'} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(n / total) * L} ${L}`} transform="rotate(-90 17 17)" />}
      <text x="17" y="21" textAnchor="middle" fontSize="10" fontWeight="700" className="fill-ink font-mono">{n}</text>
    </svg>
  );
}
