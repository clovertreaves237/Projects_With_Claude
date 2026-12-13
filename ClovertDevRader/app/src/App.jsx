import { useEffect, useMemo, useState } from 'react';
import Dashboard from './views/Dashboard.jsx';
import Planner from './views/Planner.jsx';
import Curriculum from './views/Curriculum.jsx';
import Topics from './views/Topics.jsx';
import Assessments from './views/Assessments.jsx';
import Resources from './views/Resources.jsx';
import Creators from './views/Creators.jsx';
import Experiments from './views/Experiments.jsx';
import Gaps from './views/Gaps.jsx';
import Radar from './views/Radar.jsx';
import Evaluations from './views/Evaluations.jsx';
import Ideas from './views/Ideas.jsx';
import Pipeline from './views/Pipeline.jsx';
import Archive from './views/Archive.jsx';
import Reviews from './views/Reviews.jsx';
import Why from './views/Why.jsx';
import { markSvg } from '../../brand/mark.mjs';
import CommandPalette, { buildIndex } from './components/CommandPalette.jsx';
import Thumbnail from './components/Thumbnail.jsx';
import Reminders from './components/Reminders.jsx';
import Toaster from './components/Toaster.jsx';
import ProgressCard from './components/ProgressCard.jsx';
import { flushSync } from 'react-dom';
import { SlugContext } from './lib/md.jsx';
import { initProgress } from './lib/progress.js';
import { ago } from './lib/format.js';

// All 17 workspace sections (WS-01, ARCHITECTURE.md §7.2), grouped by the stage of the cycle they serve.
export const ROUTES = [
  { id: 'dashboard', group: 'Command', label: 'Dashboard', view: Dashboard },
  { id: 'planner', group: 'Command', label: 'Weekly planner', view: Planner },
  { id: 'why', group: 'Command', label: 'Why Clovert', view: Why },
  { id: 'curriculum', group: 'Learn', label: 'Curriculum', view: Curriculum },
  { id: 'topics', group: 'Learn', label: 'Topic tracker', view: Topics },
  { id: 'assessments', group: 'Learn', label: 'Competency', view: Assessments },
  { id: 'resources', group: 'Learn', label: 'Resource library', view: Resources },
  { id: 'creators', group: 'Learn', label: 'Creators', view: Creators },
  { id: 'projects', group: 'Build', label: 'Projects', view: Experiments, props: { kind: 'project' } },
  { id: 'ai-lab', group: 'Build', label: 'AI experiments', view: Experiments, props: { kind: 'ai-experiment' } },
  { id: 'gaps', group: 'Build', label: 'Gap register', view: Gaps },
  { id: 'radar', group: 'Radar', label: 'Intelligence feed', view: Radar },
  { id: 'evaluations', group: 'Radar', label: 'Update evaluations', view: Evaluations },
  { id: 'ideas', group: 'Publish', label: 'Idea bank', view: Ideas },
  { id: 'pipeline', group: 'Publish', label: 'Production', view: Pipeline },
  { id: 'archive', group: 'Publish', label: 'Published archive', view: Archive },
  { id: 'monthly', group: 'Review', label: 'Monthly review', view: Reviews, props: { period: 'monthly' } },
  { id: 'quarterly', group: 'Review', label: 'Quarterly review', view: Reviews, props: { period: 'quarterly' } },
];
const GROUPS = ['Command', 'Learn', 'Build', 'Radar', 'Publish', 'Review'];

function useHashRoute() {
  const read = () => {
    const [id = 'dashboard', ...rest] = window.location.hash.replace(/^#\/?/, '').split('/');
    return { id: id || 'dashboard', param: rest.join('/') || null };
  };
  const [route, setRoute] = useState(read);
  useEffect(() => {
    // Page changes cross-fade with the View Transitions API where available (not with reduced motion).
    const on = () => {
      const go = () => { flushSync(() => setRoute(read())); window.scrollTo({ top: 0 }); };
      if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(go); else go();
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

function useData() {
  const [state, setState] = useState({ loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    Promise.all(['records', 'inbox'].map((f) => fetch(`./data/${f}.json?v=${version}`, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(`${f}.json: HTTP ${r.status}`); return r.json(); })))
      .then(([records, inbox]) => setState({ records, inbox }))
      .catch((error) => setState({ error }));
  }, [version]);
  // After the app writes a record, the dev server rebuilds the data; reload resolves when the new data is in.
  const reload = () => setVersion((v) => v + 1);
  return { ...state, reload };
}

export default function App() {
  const route = useHashRoute();
  const data = useData();
  const [palette, setPalette] = useState(false);
  useEffect(() => { initProgress(); }, []);
  const [menu, setMenu] = useState(false);
  const wide = useMedia('(min-width: 1024px)');
  const online = useOnline();
  const current = ROUTES.find((r) => r.id === route.id) ?? ROUTES[0];
  const View = current.view;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setMenu(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); }
      else if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName)) { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { setMenu(false); document.title = `${current.label} · Clovert Dev Radar`; }, [current]);

  const counts = useMemo(() => {
    const r = data.records;
    if (!r) return {};
    return {
      radar: data.inbox?.items.filter((i) => i.state === 'new').length,
      gaps: r.gap?.filter((g) => g.status === 'open' && g.severity === 'critical').length,
      ideas: r.video?.filter((v) => v.status === 'idea').length,
    };
  }, [data]);
  const slugs = useMemo(() => new Map(Object.entries(data.records ?? {}).filter(([, v]) => Array.isArray(v)).flatMap(([type, list]) => list.filter((x) => x?.slug).map((x) => [x.slug, { type, name: x.name, title: x.title }]))), [data.records]);
  const index = useMemo(() => (data.records ? buildIndex(ROUTES, data.records, data.inbox) : []), [data]);

  // #/card: the share card alone, at export size (npm run card).
  if (route.id === 'card') return (
    <main className="grid min-h-screen place-items-center bg-abyss"><h1 className="sr-only">Progress card</h1>{data.records ? <ProgressCard records={data.records} /> : <p className="text-paper">Loading…</p>}</main>
  );

  // #/thumb/<slug>: the thumbnail alone at export size, for `npm run thumbs` and "Open full size".
  if (route.id === 'thumb') {
    const v = data.records?.video?.find((x) => x.slug === route.param);
    return (
      <main className="grid min-h-screen place-items-center bg-abyss">
        {v ? <div data-thumb-ready className={['short', 'reel'].includes(v.format) ? 'w-[1080px]' : 'w-[1280px]'}><h1 className="sr-only">{v.title}</h1><Thumbnail video={v} /></div>
          : <h1 className="text-paper">{data.records ? `No video called ${route.param}` : 'Loading…'}</h1>}
      </main>
    );
  }

  return (
    <SlugContext.Provider value={slugs}>
      <div className="min-h-screen lg:grid lg:grid-cols-[16.5rem_1fr]">
        <a href="#main" className="sr-only z-50 focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:rounded-lg focus:bg-electric focus:px-3 focus:py-2 focus:text-ink">Skip to content</a>

        {/* Rail */}
        <aside inert={!wide && !menu ? true : undefined} aria-label="Workspace" className={`grid-paper fixed inset-y-0 left-0 z-40 flex w-[16.5rem] flex-col bg-abyss text-paper transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${menu ? 'translate-x-0 shadow-lift' : '-translate-x-full'}`}>
          <a href="#/dashboard" className="group block px-5 pb-5 pt-6">
            <span className="flex items-center gap-2.5">
              <Mark />
              <span>
                <span className="block font-display text-[1.05rem] font-[700] leading-none tracking-tight">Clovert Dev Radar</span>
                <span className="label-mono mt-1 block text-[0.625rem] text-electric">CLOVERT REAVES</span>
              </span>
            </span>
          </a>
          <nav aria-label="Workspace sections" className="scroll-quiet min-h-0 grow overflow-y-auto px-3 pb-4">
            {GROUPS.map((g) => (
              <div key={g} className="mb-2">
                <p className="label-mono px-3 pb-0.5 pt-1.5 text-[0.625rem] text-paper/60">{g}</p>
                <ul>
                  {ROUTES.filter((r) => r.group === g).map((r) => {
                    const on = r.id === current.id;
                    const n = counts[r.id];
                    return (
                      <li key={r.id}>
                        <a href={`#/${r.id}`} aria-current={on ? 'page' : undefined}
                          className={`relative flex items-center justify-between rounded-lg px-3 py-[0.3rem] text-[0.875rem] transition-colors ${on ? 'bg-white/10 font-semibold text-paper' : 'text-paper/70 hover:bg-white/5 hover:text-paper'}`}>
                          {on && <span aria-hidden="true" className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-electric" />}
                          {r.label}
                          {n > 0 && <span className={`rounded-full px-1.5 font-mono text-[0.6875rem] font-semibold leading-5 ${r.id === 'gaps' ? 'bg-critical text-paper' : 'bg-electric text-ink'}`}>{n}<span className="sr-only"> {r.id === 'gaps' ? 'open critical gaps' : r.id === 'radar' ? 'untriaged items' : 'ideas'}</span></span>}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
          <div className="border-t border-white/10 px-5 py-4 font-display [@media(max-height:860px)]:hidden text-[0.8125rem] leading-snug text-paper/60">
            Understand the technology.<br />Challenge the output.<br /><span className="text-electric">Engineer the experience.</span>
          </div>
        </aside>
        {menu && <div aria-hidden="true" className="fixed inset-0 z-30 bg-abyss/50 lg:hidden" onClick={() => setMenu(false)} />}

        <div className="min-w-0">
          {/* Top bar */}
          <div className="sticky top-0 z-20 border-b border-line/80 bg-paper/85 backdrop-blur-md">
            <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-3 px-4 md:px-8">
              <button type="button" className="-ml-1 rounded-lg p-2 text-ink lg:hidden" aria-label="Open navigation" aria-expanded={menu} onClick={() => setMenu(true)}>
                <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
              <p className="label-mono hidden text-faint sm:block">{current.group} <span aria-hidden="true" className="text-faint">/</span> <span className="text-ink">{current.label}</span></p>
              <button type="button" onClick={() => setPalette(true)} aria-keyshortcuts="Control+K"
                className="group ml-auto flex w-full min-w-0 max-w-md items-center gap-2.5 rounded-2xl border border-line bg-white py-1.5 pl-2 pr-2 text-left text-sm text-muted shadow-card transition hover:border-navy/30 hover:shadow-lift">
                <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-abyss text-electric">
                  <svg viewBox="0 0 20 20" className="h-3.5 w-3.5"><circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="m14 14 4 4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
                </span>
                <span className="grow truncate">Search topics, videos, resources…</span>
                <kbd className="hidden rounded-md border border-line bg-paper px-1.5 py-0.5 font-mono text-[0.6875rem] text-faint sm:block">Ctrl K</kbd>
              </button>
              {!online && <span role="status" className="whitespace-nowrap rounded-full bg-electric-50 px-2.5 py-1 text-xs font-semibold text-ink ring-1 ring-inset ring-electric">Offline · saved data</span>}
              <ThemeToggle />
              {data.records && <Reminders records={data.records} inbox={data.inbox} />}
              {data.records && <DataStatus records={data.records} />}
            </div>
          </div>

          <main id="main" className="mx-auto w-full max-w-[90rem] px-4 pb-28 pt-8 md:px-8 lg:pb-16">
            {data.loading && <Loading />}
            {data.error && (
              <div role="alert" className="rounded-2xl border border-critical/30 bg-white p-6">
                <p className="font-display text-lg font-[650] text-critical">The dashboard data didn't load.</p>
                <p className="mt-1 text-sm text-muted">Run <code className="font-mono">npm run data</code> (or restart <code className="font-mono">npm run dev</code>) from the project root, then reload. Details: {String(data.error.message ?? data.error)}</p>
              </div>
            )}
            {data.records && (
              <div key={`${current.id}/${route.param ?? ''}`} className="animate-rise">
                <View records={data.records} inbox={data.inbox} param={route.param} reload={data.reload} {...current.props} />
              </div>
            )}
          </main>
        </div>
      </div>
      <TabBar current={current.id} onSearch={() => setPalette(true)} />
      <Toaster />
      <CommandPalette open={palette} onClose={() => setPalette(false)} index={index} />
    </SlugContext.Provider>
  );
}

// Phones and tablets: the five places used most, one thumb away. The full menu stays in the top bar.
const TABS = [
  ['dashboard', 'Deck', 'M3 3h6v8H3zM11 3h6v4h-6zM11 9h6v8h-6zM3 13h6v4H3z'],
  ['planner', 'Planner', 'M3 5h14v12H3zM3 9h14M7 3v4M13 3v4'],
  ['ideas', 'Ideas', 'M3 4h14v10H3zM8 7l4 2.5L8 12z'],
  ['gaps', 'Gaps', 'M4 4h12v12H4zM8 4v12'],
];
function TabBar({ current, onSearch }) {
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-abyss/95 text-paper backdrop-blur lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {TABS.map(([id, name, d]) => {
          const on = current === id;
          return (
            <li key={id}>
              <a href={`#/${id}`} aria-current={on ? 'page' : undefined} className={`flex flex-col items-center gap-1 py-2.5 text-[0.6875rem] font-semibold ${on ? 'text-electric' : 'text-paper/70 hover:text-paper'}`}>
                <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" /></svg>
                {name}
                <span aria-hidden="true" className={`h-0.5 w-4 rounded-full ${on ? 'bg-electric' : 'bg-transparent'}`} />
              </a>
            </li>
          );
        })}
        <li>
          <button type="button" onClick={onSearch} className="flex w-full flex-col items-center gap-1 py-2.5 text-[0.6875rem] font-semibold text-paper/70 hover:text-paper">
            <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true"><circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="m13.5 13.5 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
            Search
            <span aria-hidden="true" className="h-0.5 w-4" />
          </button>
        </li>
      </ul>
    </nav>
  );
}

// Light (default) or dark. Saved in this browser; index.html applies it before the first paint.
function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const flip = () => {
    const next = !dark;
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('clovert.theme', next ? 'dark' : 'light'); } catch { /* ignore */ }
    setDark(next);
  };
  return (
    <button type="button" onClick={flip} aria-pressed={dark} aria-label="Dark mode" title={dark ? 'Switch to light' : 'Switch to dark'}
      className="grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-white hover:text-ink">
      {dark
        ? <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true"><circle cx="10" cy="10" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        : <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true"><path d="M16 12.5A6.5 6.5 0 0 1 7.5 4a6.5 6.5 0 1 0 8.5 8.5Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>}
    </button>
  );
}

// Online / offline (the built app keeps working offline from its cache, see public/sw.js).
function useOnline() {
  const [on, setOn] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  useEffect(() => {
    const up = () => setOn(true); const down = () => setOn(false);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  return on;
}

// Tracks a media query (used to make the closed off-canvas menu inert on small screens).
function useMedia(query) {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return match;
}

// The brand mark (brand/mark.mjs): three value rings forming the C, the radar sweep, and the blip that ships.
const MARK = markSvg({ id: 'rail' });
function Mark() {
  return <span aria-hidden="true" className="block h-9 w-9 shrink-0 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: MARK }} />;
}

// Record health at a glance; opens the validator's messages.
function DataStatus({ records }) {
  const [open, setOpen] = useState(false);
  const { errors, warnings } = records.validation ?? { errors: [], warnings: [] };
  const tone = errors.length ? 'text-critical' : warnings.length ? 'text-electric-600' : 'text-ok';
  const text = errors.length ? `${errors.length} error${errors.length > 1 ? 's' : ''}` : warnings.length ? `${warnings.length} warning${warnings.length > 1 ? 's' : ''}` : 'Records valid';
  return (
    <div className="relative hidden md:block">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex items-center gap-2 whitespace-nowrap rounded-xl px-2 py-1.5 text-xs text-muted hover:bg-white">
        <span aria-hidden="true" className={`h-2 w-2 rounded-full bg-current ${tone}`} />
        <span className={`font-medium ${tone}`}>{text}</span>
        <span className="text-faint">· built {ago(records.built)}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-[28rem] max-w-[90vw] rounded-2xl border border-line bg-white p-4 shadow-lift animate-rise">
          <p className="text-sm font-semibold">Validator</p>
          {errors.length + warnings.length === 0
            ? <p className="mt-1 text-sm text-muted">Every record passes the rules in ARCHITECTURE.md §4.4.</p>
            : <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto font-mono text-[0.6875rem]">
                {errors.map((e) => <li key={e} className="text-critical">{e}</li>)}
                {warnings.map((w) => <li key={w} className="text-muted">{w}</li>)}
              </ul>}
          <p className="mt-3 text-xs text-faint">Data is rebuilt each time <code className="font-mono">npm run dev</code> starts, or with <code className="font-mono">npm run data</code>.</p>
        </div>
      )}
    </div>
  );
}

// Skeleton of a page while the data loads: the band, a row of numbers, two cards.
function Loading() {
  return (
    <div role="status" aria-label="Loading records" className="space-y-6">
      <div className="grid-paper h-44 rounded-3xl bg-abyss p-8"><div className="h-3 w-40 rounded bg-white/10" /><div className="mt-5 h-9 w-72 rounded-lg bg-white/10" /><div className="mt-4 h-3 w-96 max-w-full rounded bg-white/10" /></div>
      <div className="grid gap-5 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-28 rounded-2xl" />)}</div>
      <div className="grid gap-5 md:grid-cols-2">{[0, 1].map((i) => <div key={i} className="skeleton h-56 rounded-2xl" />)}</div>
    </div>
  );
}
