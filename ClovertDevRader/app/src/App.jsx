import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useState } from 'react';
// Each page is its own chunk, loaded when first visited (the first screen only downloads what it shows).
const Dashboard = lazy(() => import('./views/Dashboard.jsx'));
const Planner = lazy(() => import('./views/Planner.jsx'));
const Curriculum = lazy(() => import('./views/Curriculum.jsx'));
const Topics = lazy(() => import('./views/Topics.jsx'));
const Assessments = lazy(() => import('./views/Assessments.jsx'));
const Resources = lazy(() => import('./views/Resources.jsx'));
const Creators = lazy(() => import('./views/Creators.jsx'));
const Experiments = lazy(() => import('./views/Experiments.jsx'));
const Gaps = lazy(() => import('./views/Gaps.jsx'));
const Radar = lazy(() => import('./views/Radar.jsx'));
const Evaluations = lazy(() => import('./views/Evaluations.jsx'));
const Ideas = lazy(() => import('./views/Ideas.jsx'));
const Pipeline = lazy(() => import('./views/Pipeline.jsx'));
const Archive = lazy(() => import('./views/Archive.jsx'));
const Reviews = lazy(() => import('./views/Reviews.jsx'));
const Why = lazy(() => import('./views/Why.jsx'));
const Studio = lazy(() => import('./views/Studio.jsx'));
const Data = lazy(() => import('./views/Data.jsx'));
import { markSvg } from '../../brand/mark.mjs';
import CommandPalette, { buildIndex } from './components/CommandPalette.jsx';
const Thumbnail = lazy(() => import('./components/Thumbnail.jsx'));
import Reminders from './components/Reminders.jsx';
import Toaster from './components/Toaster.jsx';
const ProgressCard = lazy(() => import('./components/ProgressCard.jsx'));
import { flushSync } from 'react-dom';
import { SlugContext } from './lib/slugs.js';
import { initProgress } from './lib/progress.js';
import { usePlanClock, todayStatus, fmtMinutes } from './lib/plan.js';
import { useProgress, activeSession, minutesSpent, startSession, stopSession } from './lib/progress.js';
import { ago } from './lib/format.js';

// All 17 workspace sections (WS-01, ARCHITECTURE.md §7.2) plus the Thumbnail Studio (2026-12-18), grouped by the stage of the cycle they serve.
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
  { id: 'studio', group: 'Publish', label: 'Thumbnail Studio', view: Studio },
  { id: 'monthly', group: 'Review', label: 'Monthly review', view: Reviews, props: { period: 'monthly' } },
  { id: 'quarterly', group: 'Review', label: 'Quarterly review', view: Reviews, props: { period: 'quarterly' } },
  { id: 'data', group: 'Review', label: 'Backup & restore', view: Data },
];
const GROUPS = ['Command', 'Learn', 'Build', 'Radar', 'Publish', 'Review'];

function useHashRoute() {
  const read = () => {
    const raw = window.location.hash.replace(/^#\/?/, '');
    let first = false;
    try { first = !raw && !localStorage.getItem('clovert.welcomed'); } catch { /* storage unavailable */ }
    const [id = 'dashboard', ...rest] = raw.split('/');
    return { id: first ? 'why' : id || 'dashboard', param: rest.join('/') || null };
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
    Promise.all(['records', 'inbox'].map((f) => (version ? fetch(`./data/${f}.json?v=${version}`, { cache: 'no-store' }) : fetch(`./data/${f}.json`)).then((r) => { if (!r.ok) throw new Error(`${f}.json: HTTP ${r.status}`); return r.json(); })))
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
  useEffect(() => { initProgress(); }, []);
  const [menu, setMenu] = useState(false);
  const wide = useMedia('(min-width: 1024px)');
  const online = useOnline();
  useKeepPlaceOnResize();
  const current = ROUTES.find((r) => r.id === route.id) ?? ROUTES[0];
  const View = current.view;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setMenu(false);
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
    <main className="grid min-h-screen place-items-center bg-abyss"><h1 className="sr-only">Progress card</h1>{data.records ? <Suspense fallback={null}><ProgressCard records={data.records} /></Suspense> : <p className="text-paper">Loading…</p>}</main>
  );

  // #/thumb/<slug>: the thumbnail alone at export size, for `npm run thumbs` and "Open full size".
  if (route.id === 'thumb') {
    const v = data.records?.video?.find((x) => x.slug === route.param);
    return (
      <main className="grid min-h-screen place-items-center bg-abyss">
        {v ? <div data-thumb-ready className={['short', 'reel'].includes(v.format) ? 'w-[1080px]' : 'w-[1280px]'}><h1 className="sr-only">{v.title}</h1><Suspense fallback={null}><Thumbnail video={v} /></Suspense></div>
          : <h1 className="text-paper">{data.records ? `No video called ${route.param}` : 'Loading…'}</h1>}
      </main>
    );
  }

  return (
    <SlugContext.Provider value={slugs}>
      <div className="min-h-screen lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
        <a href="#main" className="sr-only z-50 focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:rounded-lg focus:bg-electric focus:px-3 focus:py-2 focus:text-ink">Skip to content</a>

        {/* Rail */}
        <aside inert={!wide && !menu ? true : undefined} aria-label="Workspace" className={`grid-paper fixed inset-y-0 left-0 z-40 flex w-[17rem] flex-col bg-abyss text-paper transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${menu ? 'translate-x-0 shadow-lift' : '-translate-x-full'}`}>
          <a href="#/dashboard" className="group block border-b border-white/10 px-5 pb-5 pt-6">
            <span className="flex items-center gap-3">
              <Mark />
              <span className="min-w-0">
                <span className="block font-display text-[1.0625rem] font-[700] leading-tight tracking-tight">Clovert Dev Radar</span>
                <span className="label-mono mt-1 block text-[0.625rem] text-electric">CLOVERT REAVES</span>
              </span>
            </span>
          </a>
          {/* Plain list, proportioned on the reference: 15 px labels, ~38 px rows, one clear active state. */}
          <nav aria-label="Workspace sections" className="scroll-quiet min-h-0 grow overflow-y-auto px-3 pb-6 pt-2">
            {GROUPS.map((g) => (
              <div key={g} className="mt-4 first:mt-2">
                <p className="label-mono px-3 pb-1.5 text-[0.625rem] text-paper/55">{g}</p>
                <ul className="space-y-0.5">
                  {ROUTES.filter((r) => r.group === g).map((r) => {
                    const on = r.id === current.id;
                    const n = counts[r.id];
                    return (
                      <li key={r.id}>
                        <a href={`#/${r.id}`} aria-current={on ? 'page' : undefined}
                          className={`relative flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-[0.9375rem] leading-[1.375rem] transition-colors ${on ? 'bg-white/[0.12] font-semibold text-paper' : 'text-paper/75 hover:bg-white/[0.06] hover:text-paper'}`}>
                          {on && <span aria-hidden="true" className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-electric" />}
                          <span className="min-w-0 truncate">{r.label}</span>
                          {n > 0 && <span className={`shrink-0 rounded-full px-1.5 font-mono text-[0.6875rem] font-semibold leading-5 ${r.id === 'gaps' ? 'bg-critical text-paper' : 'bg-electric text-ink'}`}>{n}<span className="sr-only"> {r.id === 'gaps' ? 'open critical gaps' : r.id === 'radar' ? 'untriaged items' : 'ideas'}</span></span>}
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
          <div className="topbar sticky top-0 z-20 border-b border-line/80">
            <div className="mx-auto flex h-14 max-w-[90rem] items-center gap-3 px-4 md:px-8">
              <button type="button" className="-ml-1 grid place-items-center rounded-lg p-2 text-ink lg:hidden" aria-label="Open navigation" aria-expanded={menu} onClick={() => setMenu(true)}>
                <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
              <p className="label-mono hidden shrink-0 whitespace-nowrap text-faint sm:block"><span className="hidden 2xl:inline">{current.group} <span aria-hidden="true">/</span> </span><span className="text-ink">{current.label}</span></p>
              {data.records && <JourneyGauge records={data.records} />}
              {data.records && <TodayChip records={data.records} />}
              <button type="button" onClick={openSearch} aria-keyshortcuts="Control+K"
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
            {data.error && <BootDone />}
            {data.error && (
              <div role="alert" className="rounded-2xl border border-critical/30 bg-white p-6">
                <p className="font-display text-lg font-[650] text-critical">The dashboard data didn't load.</p>
                <p className="mt-1 text-sm text-muted">Run <code className="font-mono">npm run data</code> (or restart <code className="font-mono">npm run dev</code>) from the project root, then reload. Details: {String(data.error.message ?? data.error)}</p>
              </div>
            )}
            {data.records && (
              <div key={`${current.id}/${route.param ?? ''}`}>
                <Suspense fallback={<Loading />}>
                  <View records={data.records} inbox={data.inbox} param={route.param} reload={data.reload} {...current.props} />
                  <BootDone />
                </Suspense>
              </div>
            )}
          </main>
          {data.records && <SiteFooter records={data.records} />}
        </div>
      </div>
      <TabBar current={current.id} onSearch={openSearch} />
      <Toaster />
      <SearchHost index={index} />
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
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-abyss text-paper lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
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

// Folding, unfolding or rotating a device changes the width, so text above the reader reflows and the same
// pixel offset lands somewhere else. Remember the element at the top of the screen and bring it back after a resize.
const LINES = 'main h1, main h2, main h3, main li, main p, main tr, main dt';
function useKeepPlaceOnResize() {
  useEffect(() => {
    let anchor = null; let offset = 0; let raf = 0; let width = window.innerWidth; let restoring = 0;
    const pick = () => {
      raf = 0;
      // A page that fits the screen can't scroll: keep the anchor for when it can again (e.g. folding back).
      if (document.documentElement.scrollHeight <= window.innerHeight + 1) return;
      if (window.scrollY < 40) { anchor = null; return; }
      // The reader's line: the first heading, list item or paragraph just below the sticky top bar.
      anchor = null;
      for (const el of document.querySelectorAll(LINES)) {
        const top = el.getBoundingClientRect().top;
        if (top >= 56 && top < window.innerHeight) { anchor = el; offset = top; break; }
      }
    };
    // Our own corrections must not move the anchor: the same line is kept until the reader scrolls.
    const onScroll = () => { if (!raf && Date.now() > restoring) raf = requestAnimationFrame(pick); };
    const onResize = () => {
      if (window.innerWidth === width) return; // height-only changes (mobile toolbars) need nothing
      width = window.innerWidth;
      const a = anchor; const o = offset;
      restoring = Date.now() + 300;
      // Same distance from the top, but never below the fold of a short (landscape) screen.
      if (a && document.contains(a)) requestAnimationFrame(() => window.scrollBy(0, a.getBoundingClientRect().top - Math.min(o, Math.max(56, window.innerHeight - 120))));
    };
    pick();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize); cancelAnimationFrame(raf); };
  }, []);
}

// Search owns its open state, so opening it re-renders only the search window, not the page beneath it.
// Open it from anywhere with openSearch() (top bar, tab bar) or Ctrl/⌘ K and /.
const openSearch = () => window.dispatchEvent(new Event('clovert:search'));
function SearchHost({ index }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((p) => !p); }
      else if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement?.tagName)) { e.preventDefault(); setOpen(true); }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('clovert:search', onOpen);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('clovert:search', onOpen); };
  }, []);
  return <CommandPalette open={open} onClose={() => setOpen(false)} index={index} />;
}

// The pre-rendered first band (scripts/prerender-boot.mjs, inline in index.html) stays on screen until the
// real page has rendered; then it is removed and the app shown in the same frame (layout effect: no flicker).
// Boot shell classes, listed here so Tailwind generates them: min-h-screen lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]
// grid-paper hidden bg-abyss lg:block min-w-0 h-14 border-b border-line/80 bg-paper/95 mx-auto w-full max-w-[90rem]
// px-4 pb-28 pt-8 md:px-8 lg:pb-16
function BootDone() {
  useLayoutEffect(() => {
    const boot = document.getElementById('boot');
    if (!boot) return;
    boot.remove();
    document.getElementById('root').hidden = false;
  }, []);
  return null;
}

// Journey gauge: the roadmap's weeks as a ruler, with a marker at this week (an instrument, like the radar).
function JourneyGauge({ records }) {
  const clock = usePlanClock(records.plan);
  const total = (records.roadmap?.cycles.length ?? 10) * (records.roadmap?.cycle_weeks ?? 2);
  const week = clock.phase === 'during' ? clock.weekN : clock.phase === 'after' ? (records.plan?.weeks.length ?? 0) + 1 : 0;
  return (
    <a href="#/planner" className="hidden items-center gap-3 rounded-xl px-2 py-1 hover:bg-white 2xl:flex">
      <span aria-hidden="true" className="flex h-5 items-end gap-[3px]">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`w-[2px] rounded-full ${i + 1 === week ? 'h-5 bg-electric-600' : i + 1 < week ? 'h-2.5 bg-navy' : (i % 2 ? 'h-1.5' : 'h-2.5') + ' bg-line'}`} />
        ))}
      </span>
      <span className="whitespace-nowrap font-mono text-[0.6875rem] text-faint">{week ? `WK ${week}/${total}` : 'NOT STARTED'}<span className="sr-only">{week ? `: week ${week} of ${total} on the roadmap` : ': set your start date'}</span></span>
    </a>
  );
}

// Footer: the brand, the sections by stage, and the state of the records.
const FOOTER = [
  ['Learn', [['curriculum', 'Curriculum'], ['topics', 'Topic tracker'], ['resources', 'Resource library'], ['creators', 'Creators']]],
  ['Build', [['projects', 'Projects'], ['ai-lab', 'AI experiments'], ['gaps', 'Gap register'], ['assessments', 'Competency']]],
  ['Publish', [['ideas', 'Idea bank'], ['pipeline', 'Production'], ['archive', 'Published archive'], ['radar', 'Intelligence feed']]],
];
function SiteFooter({ records }) {
  const { errors, warnings } = records.validation ?? { errors: [], warnings: [] };
  return (
    <footer className="mx-auto w-full max-w-[90rem] px-4 pb-28 md:px-8 lg:pb-10">
      <div className="grid grid-cols-1 gap-8 border-t border-line pt-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
        <div className="max-w-sm">
          <a href="#/why" className="flex items-center gap-2.5"><Mark /><span className="font-display text-lg font-[700] tracking-tight">Clovert Dev Radar</span></a>
          <p className="mt-3 font-display text-[0.9375rem] leading-snug text-muted">Understand the technology. Challenge the output. <span className="text-electric-600">Engineer the experience.</span></p>
        </div>
        {FOOTER.map(([title, links]) => (
          <nav key={title} aria-label={`${title} sections`}>
            <p className="label-mono text-faint">{title}</p>
            <ul className="mt-3 space-y-1">{links.map(([id, name]) => <li key={id}><a href={`#/${id}`} className="inline-flex py-1 text-sm text-muted hover:text-navy">{name}</a></li>)}</ul>
          </nav>
        ))}
      </div>
      <p className="mt-10 flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-line pt-5 font-mono text-[0.6875rem] text-faint">
        <span>CLOVERT REAVES · The AI-Empowered Frontend Engineer</span>
        <span>{errors.length + warnings.length === 0 ? 'All records valid' : `${errors.length} error(s), ${warnings.length} warning(s)`} · built {ago(records.built)}</span>
      </p>
    </footer>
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
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-28 rounded-2xl" />)}</div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">{[0, 1].map((i) => <div key={i} className="skeleton h-56 rounded-2xl" />)}</div>
    </div>
  );
}

// P-01: today at a glance in the top bar: the week, the day, blocks ticked and planned time left, with Resume (opens
// today's panel and starts the next unticked block's timer) or, while a timer runs, the block and a Pause button.
function TodayChip({ records }) {
  const clock = usePlanClock(records.plan);
  const { ticks, sessions } = useProgress();
  const [, tick] = useState(0);
  const running = activeSession({ sessions });
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), running ? 15_000 : 60_000); return () => clearInterval(t); }, [running]);
  const t = todayStatus(clock, ticks, sessions, minutesSpent);
  if (!t) return null;
  const NAMES = { study: clock.dayName === 'Sun' ? 'Review' : 'Study', produce: 'Produce', records: 'Deliverable' };
  if (running) {
    const m = minutesSpent([running]);
    return (
      <span className="hidden items-center gap-2 rounded-xl border border-electric bg-electric-50 px-2.5 py-1 text-xs xl:flex" role="status">
        <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-electric-600" />
        <a href="#/planner/today" className="whitespace-nowrap font-semibold text-ink hover:underline">{NAMES[running.block]} · {fmtMinutes(m)}</a>
        <button type="button" onClick={() => stopSession()} className="whitespace-nowrap rounded-md bg-navy px-2 py-0.5 font-semibold text-paper hover:bg-navy-900">Pause</button>
      </span>
    );
  }
  return (
    <span className="hidden items-center gap-2 rounded-xl border border-line bg-white px-2.5 py-1 text-xs xl:flex">
      <span className="whitespace-nowrap text-muted"><span className="font-semibold text-ink">Week {clock.weekN} · {clock.dayName}</span> · {t.done} of {t.total} blocks{t.left >= 1 ? ` · ${fmtMinutes(t.left)} left today` : t.done === t.total ? ' · done today' : ''}</span>
      {t.next && <a href="#/planner/today" onClick={() => startSession(t.tick, t.next)} className="whitespace-nowrap rounded-md bg-navy px-2 py-0.5 font-semibold text-paper hover:bg-navy-900">Resume</a>}
    </span>
  );
}
