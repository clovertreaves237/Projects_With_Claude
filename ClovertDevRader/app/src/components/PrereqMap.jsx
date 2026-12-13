import { useMemo, useState } from 'react';

// Prerequisite map: every topic in its cycle column, linked to what it builds on.
// Hover or focus a topic to light up everything it needs (before) and everything it unlocks (after).
// Levels fill in as assessments raise them. Domains are told apart by shades of brand navy.
const W = 188, H = 46, GAP_Y = 10, GAP_X = 72, TOP = 54, PAD = 16;
const SHADE = { D1: '#1E3A8A', D2: '#2B4FB0', D3: '#3B63CC', D4: '#5479D9', D5: '#7091E3', D6: '#8FA9EA', D7: '#AFC2F1', D8: '#CBD8F7' };

export default function PrereqMap({ records, cycle: current }) {
  const V = records.values;
  const topics = records.topic ?? [];
  const [focus, setFocus] = useState(null);
  const [domain, setDomain] = useState('all');

  const layout = useMemo(() => {
    const cycles = [...new Set(topics.map((t) => t.cycle ?? 99))].sort((a, b) => a - b);
    const pos = new Map();
    cycles.forEach((c, col) => {
      topics.filter((t) => (t.cycle ?? 99) === c)
        .sort((a, b) => a.domain.localeCompare(b.domain) || (a.sequence ?? 99) - (b.sequence ?? 99))
        .forEach((t, row) => pos.set(t.slug, { x: PAD + col * (W + GAP_X), y: TOP + row * (H + GAP_Y), col }));
    });
    const rows = Math.max(...cycles.map((c) => topics.filter((t) => (t.cycle ?? 99) === c).length));
    const edges = topics.flatMap((t) => (t.prerequisites ?? []).filter((p) => pos.has(p)).map((p) => [p, t.slug]));
    return { cycles, pos, edges, width: PAD * 2 + cycles.length * W + (cycles.length - 1) * GAP_X, height: TOP + rows * (H + GAP_Y) + PAD };
  }, [topics]);

  // Everything upstream (needs) and downstream (unlocks) of the focused topic.
  const chain = useMemo(() => {
    if (!focus) return null;
    const up = new Set(); const down = new Set();
    const by = new Map(topics.map((t) => [t.slug, t]));
    const walkUp = (s) => (by.get(s)?.prerequisites ?? []).forEach((p) => { if (!up.has(p)) { up.add(p); walkUp(p); } });
    const walkDown = (s) => topics.filter((t) => (t.prerequisites ?? []).includes(s)).forEach((t) => { if (!down.has(t.slug)) { down.add(t.slug); walkDown(t.slug); } });
    walkUp(focus); walkDown(focus);
    return { up, down };
  }, [focus, topics]);

  const lit = (slug) => (chain ? slug === focus || chain.up.has(slug) || chain.down.has(slug) : domain === 'all' || topics.find((t) => t.slug === slug)?.domain === domain);
  const focused = topics.find((t) => t.slug === focus);

  return (
    <section aria-labelledby="map-h" className="mb-10">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="map-h" className="font-display text-[1.125rem] font-[650] tracking-tight text-ink">Prerequisite map</h2>
          <p className="mt-0.5 text-sm text-muted">{focused ? <>Showing what <span className="font-semibold text-ink">{focused.name}</span> needs ({chain.up.size}) and unlocks ({chain.down.size}).</> : 'Hover or focus a topic to see what it needs and what it unlocks.'}</p>
        </div>
        <div role="group" aria-label="Domain" className="flex flex-wrap gap-1">
          {['all', ...V.domain].map((d) => (
            <button key={d} type="button" aria-pressed={domain === d} onClick={() => setDomain(d)} title={d === 'all' ? 'All domains' : V.domain_names[d]}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[0.6875rem] font-semibold ring-1 ring-inset ${domain === d ? 'bg-navy text-paper ring-navy' : 'bg-white text-muted ring-line hover:text-ink'}`}>
              {d !== 'all' && <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: SHADE[d] }} />}{d === 'all' ? 'All' : d}
            </button>
          ))}
        </div>
      </div>

      <div tabIndex={0} aria-label="Prerequisite map (scrolls sideways)" className="scroll-quiet overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
        <div className="relative" style={{ width: layout.width, height: layout.height }}>
          {/* cycle columns */}
          {layout.cycles.map((c, col) => (
            <div key={c} aria-hidden="true" className={`absolute top-0 rounded-b-xl ${c === current ? 'bg-electric-50' : col % 2 ? 'bg-paper' : ''}`}
              style={{ left: PAD + col * (W + GAP_X) - 10, width: W + 20, height: layout.height }}>
              <p className={`label-mono px-2.5 pt-4 ${c === current ? 'text-electric-600' : 'text-faint'}`}>{c === 99 ? 'Later' : `Cycle ${c}`}{c === current ? ' · now' : ''}</p>
            </div>
          ))}

          {/* links */}
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0" width={layout.width} height={layout.height}>
            {layout.edges.map(([from, to]) => {
              const a = layout.pos.get(from); const b = layout.pos.get(to);
              const same = a.col === b.col;
              const x1 = same ? a.x : a.x + W; const y1 = a.y + H / 2; const x2 = b.x; const y2 = b.y + H / 2;
              const d = same ? `M${x1} ${y1} C${x1 - 36} ${y1} ${x2 - 36} ${y2} ${x2} ${y2}` : `M${x1} ${y1} C${x1 + GAP_X / 2} ${y1} ${x2 - GAP_X / 2} ${y2} ${x2} ${y2}`;
              // Upstream links end at the focused topic or another prerequisite; downstream links start from it or a later topic.
              const on = chain && ((chain.up.has(from) && (chain.up.has(to) || to === focus)) || ((from === focus || chain.down.has(from)) && chain.down.has(to)));
              return <path key={`${from}>${to}`} d={d} fill="none" stroke={on ? '#FBBF24' : '#1E3A8A'} strokeOpacity={on ? 1 : chain ? 0.05 : 0.14} strokeWidth={on ? 2 : 1.2} />;
            })}
          </svg>

          {/* topics */}
          {topics.map((t) => {
            const p = layout.pos.get(t.slug);
            if (!p) return null;
            const on = lit(t.slug);
            const me = t.slug === focus;
            return (
              <a key={t.slug} href={`#/topics/${t.slug}`} onMouseEnter={() => setFocus(t.slug)} onMouseLeave={() => setFocus(null)} onFocus={() => setFocus(t.slug)} onBlur={() => setFocus(null)}
                className={`absolute flex items-center gap-2 overflow-hidden rounded-lg border bg-white pl-0 pr-2 text-left transition-[opacity,transform,box-shadow] duration-200 ${me ? 'z-10 scale-[1.04] border-electric shadow-lift ring-2 ring-electric' : 'border-line shadow-card hover:border-navy/40'} ${on ? 'opacity-100' : 'opacity-25'}`}
                style={{ left: p.x, top: p.y, width: W, height: H }}>
                <span aria-hidden="true" className="h-full w-1.5 shrink-0" style={{ background: SHADE[t.domain] }} />
                <span className="min-w-0 grow">
                  <span className="block truncate text-[0.8125rem] font-semibold leading-tight text-ink">{t.name}</span>
                  <span className="block font-mono text-[0.625rem] text-faint">{t.domain}{chain?.up.has(t.slug) ? ' · needed' : chain?.down.has(t.slug) ? ' · unlocks' : ''}<span className="sr-only">, cycle {t.cycle ?? 'later'}{t.level_current ? `, level ${t.level_current}` : ''}, target level {t.level_target}, needs {(t.prerequisites ?? []).length} topic(s)</span></span>
                </span>
                <span aria-hidden="true" className="flex items-end gap-[2px]">
                  {[1, 2, 3, 4].map((n) => <span key={n} style={{ height: 3 + n * 2 }} className={`w-1 rounded-[1px] ${t.level_current >= n ? 'bg-electric' : t.level_target >= n ? 'bg-navy/25' : 'bg-line'}`} />)}
                </span>
              </a>
            );
          })}
        </div>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <span><span aria-hidden="true" className="mr-1.5 inline-block h-2 w-4 rounded-full bg-electric align-middle" />level reached</span>
        <span><span aria-hidden="true" className="mr-1.5 inline-block h-2 w-4 rounded-full bg-navy/25 align-middle" />up to the target</span>
        <span><span aria-hidden="true" className="mr-1.5 inline-block h-0.5 w-4 bg-electric align-middle" />chain of the focused topic</span>
      </p>
    </section>
  );
}
