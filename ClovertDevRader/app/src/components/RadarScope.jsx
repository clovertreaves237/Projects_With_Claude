// The Clovert Dev Radar scope (signature element).
// 8 sectors = the 8 domains; rings = levels L1–L4; the core = topics planned for this cycle.
// • Evidenced topics sit on the ring of their evidenced level (bright).
// • Current-cycle topics without evidence sit in the core, with a dashed trajectory to a hollow target marker.
// • Later-cycle topics are faint dots on their target ring: the map of what's ahead.
// The beam takes 8 s per turn; every live blip flares as it passes.
const PERIOD = 8;
const R = [0, 60, 95, 130, 165, 200]; // ring boundaries: core, L1..L4
const MID = { 1: 77.5, 2: 112.5, 3: 147.5, 4: 182.5 };
// Core rows for unevidenced current-cycle blips, by how many share a sector.
// Each row gets blips in proportion to its radius (outer rows have more room), so neighbours never overlap.
const coreRows = (n) => (n <= 3 ? [44] : n <= 6 ? [36, 54] : [28, 43, 57]);
function rowCounts(rows, n) {
  const sum = rows.reduce((a, b) => a + b, 0);
  const counts = rows.map((r) => Math.floor((n * r) / sum));
  for (let i = rows.length - 1; counts.reduce((a, b) => a + b, 0) < n; i = (i - 1 + rows.length) % rows.length) counts[i]++;
  return counts;
}
const ACTIVE = ['studying', 'investigating', 'practising', 'testing', 'needs-refinement', 'ready-to-teach', 'producing'];

const pt = (r, deg) => [r * Math.sin((deg * Math.PI) / 180), -r * Math.cos((deg * Math.PI) / 180)];
const spread = (k, i, n, pad = 4) => k * 45 + pad + ((i + 0.5) * (45 - 2 * pad)) / n;

export function placeTopics(topics, domains, cycle) {
  const out = [];
  domains.forEach((code, k) => {
    const list = topics.filter((t) => t.domain === code);
    const evid = list.filter((t) => t.level_current);
    const live = list.filter((t) => !t.level_current && (t.cycle === cycle || ACTIVE.includes(t.status)));
    const ahead = list.filter((t) => !evid.includes(t) && !live.includes(t));
    evid.forEach((t, i) => { const a = spread(k, i, evid.length); out.push({ t, kind: 'evid', angle: a, at: pt(MID[t.level_current], a), target: t.level_target > t.level_current ? pt(MID[t.level_target], a) : null }); });
    const rows = coreRows(live.length);
    const counts = rowCounts(rows, live.length);
    let i = 0;
    rows.forEach((r, row) => {
      for (let j = 0; j < counts[row]; j++, i++) {
        const t = live[i];
        const a = spread(k, j + (row % 2 ? 0.25 : 0), counts[row] + (row % 2 ? 0.5 : 0), 4);
        out.push({ t, kind: 'live', angle: a, at: pt(r, a), target: t.level_target ? pt(MID[t.level_target], a) : null });
      }
    });
    ahead.forEach((t, i) => { const a = spread(k, i, ahead.length, 3); out.push({ t, kind: 'ahead', angle: a, at: pt((MID[t.level_target] ?? MID[2]) + (i % 3 - 1) * 9, a) }); });
  });
  return out;
}

export default function RadarScope({ topics, values, focus, onFocus, cycle }) {
  const blips = placeTopics(topics, values.domain, cycle);
  const used = new Set(topics.filter((t) => t.cycle === cycle || t.level_current).map((t) => t.domain));
  const live = blips.filter((b) => b.kind !== 'ahead');

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[30rem]">
      <svg viewBox="-240 -240 480 480" className="absolute inset-0 h-full w-full overflow-visible" role="group"
        aria-label={`Radar: ${topics.length} topics across 8 domains. ${live.length} are in the current cycle or evidenced; the rest are faint dots at their target level. Rings are levels 1 to 4; the centre holds the topics planned for this cycle.`}>
        <defs>
          <radialGradient id="scope-bg">
            <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#0A1438" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle r={R[5]} fill="url(#scope-bg)" />

        {/* sectors in play this cycle are lit */}
        {values.domain.map((code, k) => {
          const [x1, y1] = pt(R[5], k * 45);
          const [x2, y2] = pt(R[5], (k + 1) * 45);
          return used.has(code) ? <path key={code} d={`M0 0 L${x1} ${y1} A${R[5]} ${R[5]} 0 0 1 ${x2} ${y2} Z`} fill="#FBBF24" fillOpacity="0.05" /> : null;
        })}
        {values.domain.map((code, k) => { const [x, y] = pt(R[5], k * 45); return <line key={code} x1="0" y1="0" x2={x} y2={y} stroke="#F9FAFB" strokeOpacity="0.09" />; })}

        {R.slice(1).map((r, i) => (
          <circle key={r} r={r} fill="none" stroke="#F9FAFB" strokeOpacity={i === 0 ? 0.22 : 0.12} strokeDasharray={i === 0 ? '2 4' : undefined} />
        ))}
        {[1, 2, 3, 4].map((l) => <text key={l} x="5" y={-R[l] - 4} className="fill-paper/60 font-mono" fontSize="9" letterSpacing="1">L{l}</text>)}

        {values.domain.map((code, k) => {
          const [x, y] = pt(222, k * 45 + 22.5);
          return (
            <text key={code} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="12" fontWeight="600" letterSpacing="1"
              className={`font-mono ${used.has(code) ? 'fill-electric' : 'fill-paper/60'}`}>
              <title>{`${code} · ${values.domain_names[code]}`}</title>{code}
            </text>
          );
        })}

        {/* the map ahead: later-cycle topics at their target level */}
        {blips.filter((b) => b.kind === 'ahead').map(({ t, at }) => (
          <a key={t.slug} href={`#/topics/${t.slug}`} onMouseEnter={() => onFocus?.(t.slug)} onFocus={() => onFocus?.(t.slug)}
            aria-label={`${t.name}: planned for cycle ${t.cycle ?? 'later'}, target level ${t.level_target}`} className="outline-none">
            <circle cx={at[0]} cy={at[1]} r="7" fill="transparent" />
            <circle cx={at[0]} cy={at[1]} r={focus === t.slug ? 4 : 1.8} fill="#F9FAFB" fillOpacity={focus === t.slug ? 0.9 : 0.32} className="transition-all duration-200" />
          </a>
        ))}

        {/* trajectories for live and evidenced topics */}
        {live.map(({ t, at, target }) => target && (
          <g key={`tr-${t.slug}`} aria-hidden="true" opacity={focus && focus !== t.slug ? 0.3 : 1}>
            <line x1={at[0]} y1={at[1]} x2={target[0]} y2={target[1]} stroke="#FBBF24" strokeOpacity="0.35" strokeDasharray="2 3" />
            <circle cx={target[0]} cy={target[1]} r="4.5" fill="none" stroke="#FBBF24" strokeOpacity="0.75" strokeWidth="1.25" />
          </g>
        ))}

        {live.map(({ t, angle, at, kind }) => {
          const active = ACTIVE.includes(t.status);
          const on = focus === t.slug;
          return (
            <a key={t.slug} href={`#/topics/${t.slug}`} onMouseEnter={() => onFocus?.(t.slug)} onFocus={() => onFocus?.(t.slug)}
              aria-label={`${t.name}: ${t.level_current ? `level ${t.level_current}, ` : ''}target level ${t.level_target}, ${t.status.replaceAll('-', ' ')}`}
              className="cursor-pointer outline-none">
              {active && <circle cx={at[0]} cy={at[1]} r="5" fill="#FBBF24" className="ping" />}
              <circle cx={at[0]} cy={at[1]} r="12" fill="transparent" />
              <circle cx={at[0]} cy={at[1]} r="3.5" className="blip" style={{ animationDelay: `${-(PERIOD - (angle / 360) * PERIOD)}s` }}
                fill={kind === 'evid' || active ? '#FBBF24' : '#F9FAFB'} />
              <circle cx={at[0]} cy={at[1]} r={on ? 9 : 0} fill="none" stroke="#F9FAFB" strokeWidth="1.25" className="transition-all duration-200" />
            </a>
          );
        })}
        <circle r="2.5" fill="#FBBF24" />
      </svg>

      <div aria-hidden="true" className="sweep-beam pointer-events-none absolute inset-[8.333%] animate-sweep rounded-full"
        style={{ background: 'conic-gradient(from 0deg, transparent 0deg 290deg, rgb(251 191 36 / 0.02) 300deg, rgb(251 191 36 / 0.22) 359deg, rgb(251 191 36 / 0.55) 360deg)' }} />
    </div>
  );
}
