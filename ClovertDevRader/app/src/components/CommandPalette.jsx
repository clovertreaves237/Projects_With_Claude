import { Fragment, memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { score, highlight } from '../lib/search.js';
import { usePersisted } from '../lib/plan.js';
import { host } from '../lib/format.js';

// Ctrl/⌘ K: search everything. Every word must match (any order); titles outrank details; typos are tolerated.
// Scopes narrow the search (Tab cycles them, or type a prefix such as "t:" for topics). Records open in the app;
// resources, creators and feed items open their source.
const SCOPES = [
  ['all', 'All', ''], ['Action', 'Actions', '>'], ['Section', 'Sections', 's:'], ['Topic', 'Topics', 't:'], ['Video', 'Videos', 'v:'],
  ['Resource', 'Resources', 'r:'], ['Creator', 'Creators', 'c:'], ['Gap', 'Gaps', 'g:'], ['Feed', 'Feed', 'f:'],
];
const ORDER = ['Action', 'Section', 'Domain', 'Topic', 'Video', 'Gap', 'Experiment', 'Resource', 'Creator', 'Update', 'Feed'];
const ICON = { Action: '⚡', Section: '▤', Domain: '◎', Topic: '◆', Video: '▶', Gap: '◫', Experiment: '⚗', Resource: '❐', Creator: '☺', Update: '✦', Feed: '≋' };
const RECENT_KEY = 'clovert.recent';

export function buildIndex(routes, records, inbox) {
  const V = records.values;
  const items = [
    { kind: 'Action', title: 'Log a gap', sub: 'Gap register', href: '#/gaps/new', boost: 2, keywords: 'new add create gap missing' },
    { kind: 'Action', title: "Open today's plan", sub: 'Weekly planner', href: '#/planner', keywords: 'today tick streak blocks' },
    { kind: 'Action', title: 'Browse video ideas', sub: 'Idea bank', href: '#/ideas', keywords: 'thumbnail shoot hook video' },
    { kind: 'Action', title: 'Triage the feed', sub: 'Intelligence feed', href: '#/radar', keywords: 'news radar inbox' },
    ...routes.map((r) => ({ kind: 'Section', title: r.label, sub: r.group, href: `#/${r.id}`, boost: 1 })),
  ];
  const add = (type, kind, fn) => (records[type] ?? []).forEach((x) => items.push({ kind, ...fn(x) }));
  add('domain', 'Domain', (d) => ({ title: `${d.code} ${d.name}`, sub: `${(d.topics ?? []).length} topics`, href: `#/curriculum/${d.code}` }));
  add('topic', 'Topic', (t) => ({
    title: t.name, sub: `${t.domain} ${V.domain_names[t.domain]} · cycle ${t.cycle ?? '–'} · ${t.status.replaceAll('-', ' ')}`, href: `#/topics/${t.slug}`,
    keywords: [t.slug, ...(t.concepts ?? []), t.next_action, t.stage].join(' '),
    detail: [['Domain', `${t.domain} ${V.domain_names[t.domain]}`], ['Cycle', t.cycle ?? '—'], ['Status', t.status.replaceAll('-', ' ')], ['Target', `L${t.level_target} ${V.level_names[t.level_target] ?? ''}`], ['Next', t.next_action]],
  }));
  add('video', 'Video', (v) => ({
    title: v.title, sub: `${v.series} · ${v.format} · ${v.status}`, href: v.status === 'idea' ? `#/ideas/${v.slug}` : v.status === 'published' ? '#/archive' : '#/pipeline',
    keywords: [v.hook, v.topic, v.thumbnail_idea?.text, v.body].join(' '),
    detail: [['Series', v.series], ['Format', `${v.format} · ${v.visibility}`], ['Hook', v.hook], ['Thumbnail', v.thumbnail_idea?.text]],
  }));
  add('gap', 'Gap', (g) => ({ title: g.missing, sub: `${g.severity} · ${g.gap_type} · ${g.status}`, href: '#/gaps', keywords: [g.source, g.why_it_matters, g.corrective_exercise].join(' '), detail: [['From', g.source], ['Why', g.why_it_matters], ['Exercise', g.corrective_exercise]] }));
  add('experiment', 'Experiment', (e) => ({ title: e.question, sub: e.kind, href: e.kind === 'ai-experiment' ? '#/ai-lab' : '#/projects', keywords: e.method }));
  add('resource', 'Resource', (r) => ({
    title: r.name, sub: r.subject, href: r.url, external: true, keywords: [r.study_what, host(r.url), ...(r.topics ?? []), r.kind, r.role].join(' '),
    detail: [['Site', host(r.url)], ['Role', r.role], ['Cost', r.cost], ['Study', r.study_what]],
  }));
  add('creator', 'Creator', (c) => ({ title: c.name, sub: c.expertise, href: c.link, external: true, keywords: [c.platform, c.why_follow].join(' '), detail: [['Expertise', c.expertise], ['Why', c.why_follow]] }));
  add('update', 'Update', (u) => ({ title: u.title, sub: u.maturity, href: '#/evaluations' }));
  (inbox?.items ?? []).filter((i) => i.state === 'new').forEach((i) => items.push({
    kind: 'Feed', title: i.title, sub: i.sourceName, href: i.link, external: true, keywords: [i.summary, ...(i.categories ?? []).map((c) => V.category_names[c])].join(' '),
    detail: [['Source', i.sourceName], ['Date', i.date], ['Summary', i.summary?.slice(0, 220)]],
  }));
  return items;
}

const kindOf = (k) => (k === 'Domain' ? 'Section' : k === 'Experiment' || k === 'Update' ? null : k);

export default function CommandPalette({ open, onClose, index }) {
  const [raw, setRaw] = useState('');
  const [scope, setScope] = useState('all');
  const [sel, setSel] = useState(0);
  const [recent, setRecent] = usePersisted(RECENT_KEY, []);
  const input = useRef(null);
  const list = useRef(null);

  // A prefix like "t:" or ">" switches scope.
  // Typing stays instant: scoring and the result list render from a deferred copy of the query.
  const typed = useDeferredValue(raw);
  const { q, sc } = useMemo(() => {
    const m = SCOPES.find(([, , p]) => p && typed.toLowerCase().startsWith(p));
    return m ? { q: typed.slice(m[2].length).trimStart(), sc: m[0] } : { q: typed, sc: scope };
  }, [typed, scope]);

  const inScope = (i) => sc === 'all' || i.kind === sc || kindOf(i.kind) === sc;
  const counts = useMemo(() => {
    if (!q.trim()) return {};
    const c = { all: 0 };
    for (const i of index) if (score(i, q) > 0) { c.all++; const k = kindOf(i.kind) ?? i.kind; c[k] = (c[k] ?? 0) + 1; }
    return c;
  }, [q, index]);

  // Results, grouped by kind. Without a query: recent items, actions, then sections.
  const groups = useMemo(() => {
    const s = q.trim();
    if (!s) {
      const pool = index.filter(inScope);
      const rec = sc === 'all' ? recent.map((h) => index.find((i) => i.href === h)).filter(Boolean).slice(0, 5) : [];
      const base = sc === 'all' ? [['Recent', rec], ['Actions', pool.filter((i) => i.kind === 'Action')], ['Sections', pool.filter((i) => i.kind === 'Section')]]
        : [[SCOPES.find(([k]) => k === sc)[1], pool.slice(0, 60)]];
      return base.filter(([, l]) => l.length);
    }
    const ranked = index.filter(inScope).map((i) => [i, score(i, s)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([i]) => i);
    if (sc !== 'all') return [[SCOPES.find(([k]) => k === sc)[1], ranked.slice(0, 60)]];
    const by = new Map();
    for (const i of ranked) { const k = i.kind; if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
    // Best group first, then the fixed order.
    const best = ranked[0]?.kind;
    return [...by.entries()].sort((a, b) => (a[0] === best ? -1 : b[0] === best ? 1 : ORDER.indexOf(a[0]) - ORDER.indexOf(b[0])))
      .map(([k, l]) => [k === 'Feed' ? 'Feed' : `${k}s`, l.slice(0, 6), l.length]);
  }, [q, sc, index, recent]);
  const flat = groups.flatMap(([, l]) => l);
  const current = flat[sel];

  useEffect(() => { if (open) { setRaw(''); setScope('all'); setSel(0); setTimeout(() => input.current?.focus(), 0); } }, [open]);
  useEffect(() => { setSel(0); }, [q, sc]);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [sel]);
  const goRef = useRef(null);
  const pick = useCallback((item) => goRef.current?.(item), []);
  const showAll = useCallback(() => setScope('all'), []);
  if (!open) return null;

  const go = (item) => {
    if (!item) return;
    setRecent((r) => [item.href, ...(r ?? []).filter((h) => h !== item.href)].slice(0, 8));
    if (item.external) window.open(item.href, '_blank', 'noreferrer'); else window.location.hash = item.href.slice(1);
    onClose();
  };
  goRef.current = go;
  const cycleScope = (dir) => {
    const i = SCOPES.findIndex(([k]) => k === sc);
    setScope(SCOPES[(i + dir + SCOPES.length) % SCOPES.length][0]);
    if (SCOPES.some(([, , p]) => p && raw.toLowerCase().startsWith(p))) setRaw(q);
  };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, flat.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(current); }
    else if (e.key === 'Tab') { e.preventDefault(); cycleScope(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') { e.preventDefault(); if (raw) setRaw(''); else onClose(); }
    else if (e.key === 'Backspace' && !raw && sc !== 'all') setScope('all');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-abyss/75 px-3 pt-[8vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Search" className="flex max-h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-white shadow-lift animate-rise">
        {/* Search field */}
        <div className="bg-abyss px-4 pb-3 pt-4 text-paper sm:px-5">
          <div className="flex items-center gap-3 rounded-2xl bg-white/[0.07] px-4 ring-1 ring-inset ring-white/10 focus-within:ring-electric/70">
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5 shrink-0 text-electric"><circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m14 14 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            {sc !== 'all' && <span className="shrink-0 rounded-md bg-electric px-2 py-0.5 font-mono text-[0.6875rem] font-bold text-ink">{SCOPES.find(([k]) => k === sc)[1]}</span>}
            <input ref={input} value={raw} onChange={(e) => setRaw(e.target.value)} onKeyDown={onKey}
              role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list" aria-activedescendant={current ? `pal-${sel}` : undefined} aria-label="Search everything"
              placeholder="Search topics, videos, resources, gaps, the feed…" className="w-full bg-transparent py-3.5 text-base text-paper outline-none placeholder:text-paper/50" />
            {raw && <button type="button" onClick={() => { setRaw(''); input.current?.focus(); }} aria-label="Clear" className="text-paper/60 hover:text-paper">✕</button>}
          </div>
          <div role="tablist" aria-label="Search scope" className="scroll-quiet -mx-1 mt-3 flex gap-1 overflow-x-auto px-1 pb-0.5">
            {SCOPES.map(([k, name, p]) => (
              <button key={k} type="button" role="tab" aria-selected={sc === k} tabIndex={-1} onClick={() => { setScope(k); setRaw(q); input.current?.focus(); }}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${sc === k ? 'bg-electric text-ink' : 'text-paper/75 hover:bg-white/10 hover:text-paper'}`}>
                {name}
                {q.trim() && counts[k === 'all' ? 'all' : k] !== undefined && <span className={`font-mono text-[0.625rem] ${sc === k ? 'text-ink/70' : 'text-paper/50'}`}>{counts[k === 'all' ? 'all' : k]}</span>}
                {!q.trim() && p && <span className={`font-mono text-[0.625rem] ${sc === k ? 'text-ink/60' : 'text-paper/40'}`}>{p}</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 min-h-0 grow md:grid-cols-[minmax(0,1fr)_17rem]">
          {/* Results */}
          <ResultList groups={groups} sel={sel} q={q} sc={sc} onPick={pick} onHover={setSel} onAll={showAll} listRef={list} />

          {/* Preview */}
          <aside aria-label="Preview" className="hidden min-h-0 overflow-y-auto border-l border-line bg-paper p-5 md:block">
            {current ? (
              <>
                <p className="label-mono flex items-center gap-2 text-navy"><span aria-hidden="true">{ICON[current.kind]}</span>{current.kind}</p>
                <p className="mt-2 font-display text-lg font-[650] leading-snug">{current.title}</p>
                {current.sub && <p className="mt-1 text-sm text-muted">{current.sub}</p>}
                {current.detail && (
                  <dl className="mt-4 space-y-3 border-t border-line pt-4">
                    {current.detail.filter(([, v]) => v).map(([k, v]) => (
                      <div key={k}><dt className="label-mono text-faint">{k}</dt><dd className="mt-0.5 line-clamp-4 text-sm leading-relaxed">{String(v)}</dd></div>
                    ))}
                  </dl>
                )}
                <p className="mt-5 text-xs text-faint">↵ {current.external ? `opens ${host(current.href) || 'the source'} in a new tab` : 'opens it here'}</p>
              </>
            ) : <p className="text-sm text-muted">Results show here as you move through the list.</p>}
          </aside>
        </div>

        <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line bg-paper px-4 py-2 font-mono text-[0.6875rem] text-faint">
          <span><kbd>↑↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>Tab</kbd> scope</span><span><kbd>Esc</kbd> {raw ? 'clear' : 'close'}</span>
          <span className="ml-auto">{flat.length} shown{q.trim() && counts.all !== undefined ? ` of ${counts.all}` : ''}</span>
        </p>
      </div>
    </div>
  );
}

function Hl({ text, q, on }) {
  return highlight(text, q).map(([s, m], i) => (m ? <mark key={i} className={`rounded-[3px] px-px ${on ? 'bg-electric text-ink' : 'bg-electric-50 text-ink'}`}>{s}</mark> : <Fragment key={i}>{s}</Fragment>));
}

// The result list only re-renders when the (deferred) results or the selection change, not on every keystroke:
// typing updates the input at once, and this heavier part follows when React has time.
const ResultList = memo(function ResultList({ groups, sel, q, sc, onPick, onHover, onAll, listRef }) {
  let n = -1;
  return (
    <ul id="palette-list" ref={listRef} role="listbox" aria-label="Results" className="min-h-0 overflow-y-auto p-2">
      {groups.some(([, l]) => l.length) ? groups.map(([g, l, total]) => (
        <Fragment key={g}>
          <li role="presentation" className="label-mono flex items-center justify-between px-3 pb-1 pt-3 text-faint first:pt-1">
            <span>{g}</span>{total > l.length && <span className="normal-case tracking-normal">{total - l.length} more · Tab to narrow</span>}
          </li>
          {l.map((r) => {
            const i = ++n;
            const on = i === sel;
            return (
              <li key={`${g}-${r.kind}-${r.href}-${i}`} id={`pal-${i}`} role="option" aria-selected={on}
                onMouseMove={() => onHover(i)} onClick={() => onPick(r)}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${on ? 'bg-navy text-paper' : 'text-ink'}`}>
                <span aria-hidden="true" className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm ${on ? 'bg-white/10 text-electric' : 'bg-navy-50 text-navy'}`}>{ICON[r.kind]}</span>
                <span className="min-w-0 grow">
                  <span className="block truncate text-sm font-medium"><Hl text={r.title} q={q} on={on} /></span>
                  {r.sub && <span className={`block truncate text-xs ${on ? 'text-paper/70' : 'text-muted'}`}><Hl text={r.sub} q={q} on={on} /></span>}
                </span>
                <span className={`label-mono hidden shrink-0 sm:block ${on ? 'text-electric' : 'text-faint'}`}>{r.kind}</span>
                {r.external && <span aria-label="opens in a new tab" className={`text-xs ${on ? 'text-paper/70' : 'text-faint'}`}>↗</span>}
              </li>
            );
          })}
        </Fragment>
      )) : (
        <li className="px-3 py-10 text-center text-sm text-muted">
          <p className="font-display text-lg font-[650] text-ink">No match for “{q}”</p>
          <p className="mt-1">Try fewer words, another scope, or check the spelling.{sc !== 'all' && <> <button type="button" className="font-semibold text-navy underline" onClick={onAll}>Search everything</button></>}</p>
        </li>
      )}
    </ul>
  );
});
