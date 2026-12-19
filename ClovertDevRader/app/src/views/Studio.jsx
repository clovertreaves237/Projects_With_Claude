// Thumbnail Studio (brief of 2026-12-18): Brief → Concepts → Generate → Edit → Evaluate → Export, plus a project library.
// Decisions: (A) thumbnails are rendered locally from the brand template, not AI-generated; concepts are rule-based;
// projects are files in studio/<slug>/ under `npm run dev` (this browser's storage in the static build); no keys,
// no paid services, no new dependencies. See docs/THUMBNAIL_STUDIO.md.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader, Stat, Badge, Empty, SectionLabel, Segmented } from '../components/ui.jsx';
import Modal from '../components/Modal.jsx';
import { toast } from '../components/Toaster.jsx';
import { useWritable, updateVideo } from '../lib/api.js';
import { fmtDate } from '../lib/format.js';
import { safeName } from '../lib/export.js';
import SPEC from '../../../schema/platforms.json';
import { generateConcepts, ideaBankConcept, STYLES } from '../studio/concepts.js';
import { buildDoc, drawDoc, loadFonts, ensureFonts, loadImage, loadDocImages, uid, clone, resizeDoc, blankDoc, fitDoc } from '../studio/render.js';
import { evaluate, findOutput, storable, CATEGORIES, STATUS_NAME } from '../studio/evaluate.js';
import { encode, saveBlob, zip, blobToDataUrl, verifyImage, MIME } from '../studio/exporter.js';
import { makeStore, slugify } from '../studio/store.js';
import { Labelled, Toggle, Slider, inputCls, btn, readImageFile, Tabs } from '../studio/controls.jsx';
import Editor from '../studio/Editor.jsx';
import FrameGrabber from '../studio/FrameGrabber.jsx';
import { captureKit, applyKit, kitId } from '../studio/kits.js';
import { reframe } from '../studio/reframe.js';
import { altText } from '../studio/alttext.js';
import '../studio/fonts.js'; // the Studio's extra typefaces (loaded with this page only)

const OUTPUTS = SPEC.platforms.flatMap((p) => p.outputs.map((o) => ({ ...o, platform: p })));
const outName = (id) => { const f = findOutput(id); return f ? `${f.platform.name} · ${f.output.name}` : id; };
const STAGES = [['brief', 'Brief'], ['concepts', 'Concepts'], ['generate', 'Generate'], ['edit', 'Edit'], ['evaluate', 'Evaluate'], ['export', 'Export']];
const DIRECTIONS = [
  ['calm', 'Calm and technical', ['minimal', 'cinematic', 'editorial', 'curiosity']],
  ['bold', 'Bold and high-contrast', ['cinematic', 'curiosity', 'editorial', 'minimal']],
  ['editorial', 'Editorial (light)', ['editorial', 'minimal', 'cinematic', 'curiosity']],
  ['curious', 'Curiosity-led', ['curiosity', 'cinematic', 'minimal', 'editorial']],
];

function useMedia(q) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const mq = window.matchMedia(q); const on = () => setM(mq.matches); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on); }, [q]);
  return m;
}

// ---------- page ----------
export default function Studio({ records, param }) {
  const writable = useWritable();
  const store = useMemo(() => (writable === null ? null : makeStore(writable)), [writable]);
  useEffect(() => { loadFonts(); }, []);
  if (!store) return <p className="text-sm text-muted">Opening the Studio…</p>;
  if (!param) return <Library store={store} records={records} />;
  if (param === 'new' || param.startsWith('new/')) return <Workspace key={param} store={store} records={records} fresh={newProject(records, param.split('/')[1])} />;
  return <Loader key={param} store={store} records={records} slug={param} />;
}

function newProject(records, videoSlug) {
  const v = videoSlug && records.video?.find((x) => x.slug === videoSlug);
  const vertical = v && ['short', 'reel'].includes(v.format);
  return {
    slug: null, title: v?.title ?? '', video: v?.slug ?? null,
    brief: { title: v?.title ?? '', topic: v?.topic ?? '', teach: v?.hook ?? '', audience: '', category: v?.series ?? '', direction: 'calm',
      platforms: vertical ? ['instagram-reel', 'tiktok-cover'] : ['youtube-video'], mode: 'adaptive' },
    assets: {}, photo: null, screen: null, reference: null,
    conceptSeed: 0, concepts: [], conceptId: null, styles: ['minimal', 'cinematic', 'editorial', 'curiosity'],
    variations: [], selected: null, evaluations: {}, exportPrefs: {}, exports: [],
  };
}

function Loader({ store, records, slug }) {
  const [p, setP] = useState(null); const [err, setErr] = useState(null);
  useEffect(() => { store.load(slug).then(setP).catch((e) => setErr(e.message)); }, [store, slug]);
  if (err) return <Empty title="Project not found">{err}. <a className="font-semibold text-navy hover:underline" href="#/studio">Back to the library</a></Empty>;
  if (!p) return <p className="text-sm text-muted">Loading the project…</p>;
  return <Workspace store={store} records={records} fresh={p} />;
}

// ---------- library ----------
function Library({ store, records }) {
  const [list, setList] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [video, setVideo] = useState('');
  const [view, setView] = useState('projects');
  const load = () => store.list().then(setList).catch((e) => { toast(e.message, 'error'); setList([]); });
  useEffect(() => { load(); }, [store]); // eslint-disable-line react-hooks/exhaustive-deps
  const ideas = (records.video ?? []).filter((v) => v.visibility === 'public');
  const total = (k) => (list ?? []).reduce((s, p) => s + (p[k] ?? 0), 0);
  // P-18: a .clovert-thumb.json file (from Export → Project file) becomes a project again, images included.
  const importProject = async (file) => {
    try {
      const j = JSON.parse(await file.text());
      if (j?.format !== 'clovert-thumbnail-project' || !j.project?.variations) throw new Error('That is not a Thumbnail Studio project file.');
      const p = j.project;
      const taken = new Set((list ?? []).map((x) => x.slug));
      let slug = slugify(p.title || p.brief?.title || 'imported'); const base = slug;
      for (let n = 2; taken.has(slug) || await store.exists(slug); n++) slug = `${base}-${n}`;
      const assets = Object.fromEntries(Object.entries(p.assets ?? {}).filter(([, a]) => a?.src?.startsWith('data:image/')).map(([id, a]) => [id, a]));
      const missing = Object.keys(p.assets ?? {}).length - Object.keys(assets).length;
      const now = new Date().toISOString();
      await store.save({ ...p, slug, assets, created: now, modified: now, coverRev: null, demo: false, imported: { from: file.name, at: now } });
      toast(`Imported as "${slug}"${missing ? ` (${missing} image${missing === 1 ? '' : 's'} not in the file)` : ''}.`);
      location.hash = `#/studio/${slug}`;
    } catch (e) { toast(`Import failed: ${e.message}`, 'error'); }
  };
  const dup = async (slug) => { try { const s = await store.duplicate(slug); toast(`Duplicated as ${s}`); load(); } catch (e) { toast(e.message, 'error'); } };
  const del = async (slug) => { try { await store.remove(slug); store.clearHistory(slug); toast('Project deleted'); setConfirm(null); load(); } catch (e) { toast(e.message, 'error'); } };

  return (
    <>
      <PageHeader eyebrow="Publish · Thumbnail Studio" title="Thumbnail Studio"
        aside={<>
          <Stat n={list?.length ?? 0} k="Projects" />
          <Stat n={total('variations')} k="Designs" />
          <Stat n={total('exports')} k="Exports" />
          <a href="#/studio/new" className="rounded-xl bg-electric px-4 py-2 text-sm font-semibold text-ink hover:bg-paper">New project</a>
          <label className="cursor-pointer rounded-xl border border-paper/30 px-4 py-2 text-sm font-semibold text-paper hover:bg-white/10">Import a project file…<input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importProject(f); }} /></label>
        </>}>
        From a video idea to a finished, checked, downloadable thumbnail: brief, concepts, design, edit, evaluate, export. Everything runs in your browser.
      </PageHeader>

      <section aria-labelledby="how-h" className="mb-8 rounded-2xl border border-line bg-white p-5 shadow-card">
        <h2 id="how-h" className="font-display text-card font-[650] text-ink">How this Studio works</h2>
        <ul className="measure mt-3 space-y-1.5 text-sm text-muted">
          <li><b className="text-ink">Concepts</b> are written by rules from your brief and the topic record. There is no AI and no API key.</li>
          <li><b className="text-ink">Designs</b> are rendered in your browser from the brand template's layouts. They are not AI-generated images; your own photos and screenshots can go in.</li>
          <li><b className="text-ink">Evaluation</b> measures size, contrast, spacing, crops and file size; wording checks are rule-based estimates and are labelled so.</li>
          <li><b className="text-ink">Saved</b> {store.kind === 'files' ? <>as files in <code className="font-mono">studio/&lt;project&gt;/</code> (dev server).</> : <>in this browser only (static build, no server). Run <code className="font-mono">npm run dev</code> to save projects as files.</>}</li>
        </ul>
      </section>

      <SectionLabel aside={list ? `${list.length} project${list.length === 1 ? '' : 's'}` : ''}>Projects</SectionLabel>
      <div className="mb-6 flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-white p-4 shadow-card">
        <Labelled label="Start from a video idea" className="min-w-0 grow sm:max-w-md">
          {(id) => <select id={id} className={inputCls} value={video} onChange={(e) => setVideo(e.target.value)}><option value="">Choose a public idea…</option>{ideas.map((v) => <option key={v.slug} value={v.slug}>{v.title}</option>)}</select>}
        </Labelled>
        <a href={video ? `#/studio/new/${video}` : '#/studio/new'} className={btn.quiet}>{video ? 'Start from this idea' : 'Start blank brief'}</a>
      </div>

      <BatchPanel store={store} records={records} list={list} onDone={load} />
      {list?.length > 0 && <div className="mb-4"><Segmented labelText="View" value={view} onChange={setView} options={[['projects', 'Projects'], ['series', 'By series']]} /></div>}
      {view === 'series' && list?.length ? <SeriesGrid list={list} /> : list === null ? <p className="text-sm text-muted">Loading projects…</p> : list.length ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => {
            const src = p.coverSrc ?? (p.cover ? `./api/studio/${p.slug}/assets/${p.cover}` : null);
            return (
              <li key={p.slug} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                <a href={`#/studio/${p.slug}`} className="group block aspect-video overflow-hidden bg-abyss">
                  {src ? <img src={src} alt="" className="h-full w-full object-contain transition-transform group-hover:scale-[1.02]" /> : <span className="grid h-full place-items-center text-xs text-paper/60">No design yet</span>}
                  <span className="sr-only">Open {p.title}</span>
                </a>
                <div className="flex grow flex-col p-4">
                  <h3 className="line-clamp-2 font-display text-card font-[650] text-ink"><a href={`#/studio/${p.slug}`} className="hover:underline">{p.title}</a></h3>
                  {p.video_title && p.video_title.trim().toLowerCase() !== String(p.title).trim().toLowerCase() && <p className="mt-1 line-clamp-1 text-sm text-muted">{p.video_title}</p>}
                  <p className="mt-2 flex flex-wrap gap-1.5">{(p.platforms ?? []).slice(0, 3).map((o) => <Badge key={o}>{outName(o).split(' · ')[0]}</Badge>)}{p.demo && <Badge tone="electric">demo</Badge>}</p>
                  <p className="mt-3 flex flex-wrap gap-x-2 font-mono text-[0.6875rem] text-faint">
                    <span className="whitespace-nowrap">{p.variations} design{p.variations === 1 ? '' : 's'}</span><span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">{p.exports} export{p.exports === 1 ? '' : 's'}</span><span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">edited {fmtDate(p.modified, { day: 'numeric', month: 'short' })}</span>
                  </p>
                  <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                    <a href={`#/studio/${p.slug}`} className={btn.small}>Open</a>
                    <button type="button" className={btn.small} onClick={() => dup(p.slug)}>Duplicate</button>
                    {confirm === p.slug
                      ? <><button type="button" className={btn.danger} onClick={() => del(p.slug)}>Delete for good</button><button type="button" className={btn.small} onClick={() => setConfirm(null)}>Keep</button></>
                      : <button type="button" className={btn.danger} onClick={() => setConfirm(p.slug)}>Delete…</button>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <Empty title="No thumbnail projects yet">Start with <a href="#/studio/new" className="font-semibold text-navy hover:underline">a new project</a> or from one of your video ideas above. Projects are saved {store.kind === 'files' ? 'in studio/' : 'in this browser'}.</Empty>}
    </>
  );
}

// S-2: every series' thumbnails side by side, to see at a glance whether they belong together.
function SeriesGrid({ list }) {
  const groups = [...new Set(list.map((p) => p.category || 'No series'))].sort();
  return (
    <div className="space-y-8">
      {groups.map((g) => {
        const items = list.filter((p) => (p.category || 'No series') === g);
        return (
          <section key={g} aria-label={g}>
            <SectionLabel aside={`${items.length} project${items.length === 1 ? '' : 's'}`}>{g}</SectionLabel>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
              {items.map((p) => { const src = p.coverSrc ?? (p.cover ? `./api/studio/${p.slug}/assets/${p.cover}` : null); return (
                <li key={p.slug}><a href={`#/studio/${p.slug}`} className="block overflow-hidden rounded-xl border border-line bg-white shadow-card hover:ring-2 hover:ring-electric">
                  <span className="block aspect-video bg-abyss">{src ? <img src={src} alt="" className="h-full w-full object-contain" /> : null}</span>
                  <span className="block truncate px-2 py-1.5 text-xs font-semibold text-ink">{p.title}</span>
                </a></li>); })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}


// S-10: first designs for every idea in a series, in one go.
function BatchPanel({ store, records, list, onDone }) {
  const series = records.values.series;
  const [s, setS] = useState(series[0]);
  const [kits, setKits] = useState([]);
  const [kitId, setKitId] = useState('');
  const [styleId, setStyleId] = useState('minimal');
  const [busy, setBusy] = useState(null);
  const [result, setResult] = useState(null);
  useEffect(() => { store.listKits().then(setKits).catch(() => setKits([])); }, [store]);
  const ideas = (records.video ?? []).filter((v) => v.series === s && v.visibility === 'public');
  const have = new Set((list ?? []).map((p) => p.video).filter(Boolean));
  const todo = ideas.filter((v) => !have.has(v.slug));
  const run = async () => {
    setBusy('Starting…'); setResult(null);
    try {
      const { batchSeries } = await import('../studio/batch.js');
      const r = await batchSeries({ records, series: s, kit: kits.find((k) => k.id === kitId) ?? null, styleId, store, existing: list ?? [], onProgress: setBusy });
      setResult(r); toast(`${r.made.length} project${r.made.length === 1 ? '' : 's'} created for ${s}.`); onDone();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(null); }
  };
  return (
    <details className="mb-6 rounded-2xl border border-line bg-white p-4 shadow-card">
      <summary className="cursor-pointer font-display text-card font-[650] text-ink">Batch: first designs for a whole series</summary>
      <p className="mt-2 text-sm text-muted">One project per public idea in the series that has no project yet. Each starts from the idea bank's own thumbnail when it has one, uses one style or a series kit, and gets the outputs that suit its format (YouTube for long videos, Reels and TikTok for shorts). Nothing is exported.</p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <Labelled label="Series">{(id) => <select id={id} className={inputCls} value={s} onChange={(e) => setS(e.target.value)}>{series.map((x) => { const n = (records.video ?? []).filter((v) => v.series === x && v.visibility === 'public').length; return <option key={x} value={x}>{x} ({n} public)</option>; })}</select>}</Labelled>
        <Labelled label="Look">{(id) => <select id={id} className={inputCls} value={kitId ? `kit:${kitId}` : styleId} onChange={(e) => { if (e.target.value.startsWith('kit:')) { setKitId(e.target.value.slice(4)); } else { setKitId(''); setStyleId(e.target.value); } }}>
          <optgroup label="Styles">{STYLES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
          {kits.length > 0 && <optgroup label="Series kits">{kits.map((k) => <option key={k.id} value={`kit:${k.id}`}>{k.name}</option>)}</optgroup>}
        </select>}</Labelled>
        <button type="button" className={btn.primary} disabled={!!busy || !todo.length} onClick={run}>{busy ?? (todo.length ? `Create ${todo.length} project${todo.length === 1 ? '' : 's'}` : 'All ideas have projects')}</button>
      </div>
      <p className="mt-2 text-xs text-faint" aria-live="polite">{ideas.length} public idea{ideas.length === 1 ? '' : 's'} in {s}; {ideas.length - todo.length} already ha{ideas.length - todo.length === 1 ? 's' : 've'} a project.</p>
      {result?.made.length > 0 && <ul className="mt-3 space-y-1 text-sm">{result.made.map((m) => <li key={m.slug}><a href={`#/studio/${m.slug}`} className="font-semibold text-navy hover:underline">{m.title}</a> <span className="text-xs text-faint">{m.designs} design{m.designs === 1 ? '' : 's'}</span></li>)}</ul>}
    </details>
  );
}

// ---------- workspace ----------
function Workspace({ store, records, fresh }) {
  const [project, setProject] = useState(fresh);
  const ref = useRef(project); ref.current = project;
  const [stage, setStage] = useState(fresh.variations?.length ? 'generate' : fresh.concepts?.length ? 'concepts' : 'brief');
  const [sel, setSel] = useState([]);
  const [focus, setFocus] = useState(false);
  const [score, setScore] = useState(null);
  const [status, setStatus] = useState(fresh.slug ? 'saved' : 'new');
  const [images, setImages] = useState({});
  const [live, setLive] = useState({});
  const [preview, setPreview] = useState(false);
  const hist = useRef({});
  // P-18: undo history survives closing the tab (kept in this browser).
  useEffect(() => { if (!fresh.slug) return; store.loadHistory(fresh.slug).then((h) => { if (Object.keys(h).length) { for (const [id, x] of Object.entries(h)) { const cur = hist.current[id]; if (!cur || (!cur.past.length && !cur.future.length)) hist.current[id] = x; } force((n) => n + 1); } }); }, [store, fresh.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  const [, force] = useState(0);
  const wide = useMedia('(min-width: 1280px)');
  const topic = records.topic?.find((t) => t.slug === project.brief.topic) ?? null;
  const video = project.video ? records.video?.find((v) => v.slug === project.video) : null;
  const variation = project.variations.find((v) => v.id === project.selected) ?? project.variations[0] ?? null;
  const out = variation ? findOutput(variation.output)?.output : null;

  // Every image the project uses, loaded once: { [assetId]: HTMLImageElement }.
  useEffect(() => {
    let off = false;
    Promise.all(Object.entries(project.assets ?? {}).map(async ([id, a]) => [id, await loadImage(a.src)])).then(async (pairs) => {
      const base = await loadDocImages({ layers: [] });
      if (!off) setImages({ ...base, ...Object.fromEntries(pairs) });
    });
    return () => { off = true; };
  }, [project.assets]);

  const change = (fn) => { setProject((p) => { const n = typeof fn === 'function' ? fn(p) : { ...p, ...fn }; return n; }); if (ref.current.slug) setStatus('dirty'); };

  // ---- saving: debounced, once the project has a name ----
  const saving = useRef(false);
  const save = async (p = ref.current) => {
    if (!p.slug || saving.current) return;
    saving.current = true; setStatus('saving');
    try {
      let next = p;
      const v = p.variations.find((x) => x.id === p.selected) ?? p.variations[0];
      if (v && p.coverRev !== `${v.id}:${v.rev}`) {
        const c = drawDoc(document.createElement('canvas'), v.doc, images, { scale: 480 / v.doc.w });
        next = { ...p, coverRev: `${v.id}:${v.rev}`, assets: { ...p.assets, cover: { src: c.toDataURL('image/jpeg', 0.82), name: 'cover.jpg', type: 'jpg', w: c.width, h: c.height } } };
      }
      const saved = await store.save(next);
      store.saveHistory(next.slug, hist.current);
      // Keep edits made while saving; take back only what the store changed (asset URLs, dates).
      // Only the file location changes; anything learnt meanwhile (faces found during the save) is kept.
      setProject((cur) => ({ ...cur, assets: { ...cur.assets, ...Object.fromEntries(Object.entries(saved.assets ?? {}).filter(([id]) => cur.assets?.[id]?.src?.startsWith('data:') || id === 'cover').map(([id, a]) => [id, { ...(cur.assets[id] ?? a), src: a.src, file: a.file }])) }, created: saved.created, modified: saved.modified, coverRev: next.coverRev }));
      setStatus(ref.current === p ? 'saved' : 'dirty');
    } catch (e) { setStatus('error'); toast(`Not saved: ${e.message}`, 'error'); }
    finally {
      saving.current = false;
      // A change that arrived while saving is saved next (the debounce may have fired during this save).
      if (ref.current !== p && ref.current.slug) setTimeout(() => save(), 600);
    }
  };
  useEffect(() => {
    if (status !== 'dirty') return undefined;
    const t = setTimeout(() => save(), 1200);
    return () => clearTimeout(t);
  }, [project, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const ensureSaved = async () => {
    const p = ref.current;
    if (p.slug) return true;
    const title = (p.title || p.brief.title).trim();
    if (!title) { toast('Give the project a title first', 'error'); return false; }
    let slug = slugify(title); const base = slug;
    for (let i = 2; await store.exists(slug); i++) slug = `${base}-${i}`;
    const named = { ...p, slug, title };
    setProject(named); ref.current = named;
    await save(named);
    history.replaceState(null, '', `#/studio/${slug}`);
    return true;
  };

  const patchAsset = (id, patch) => change((p) => (p.assets?.[id] ? { ...p, assets: { ...p.assets, [id]: { ...p.assets[id], ...patch } } } : p));
  // Faces are found on the device (MediaPipe) as soon as an image is added; the result is kept with the image.
  const detect = async (id, src) => {
    patchAsset(id, { faces: undefined, facesStatus: 'checking' });
    try {
      const { detectFaces } = await import('../studio/vision.js');
      const faces = await detectFaces(await loadImage(src ?? ref.current.assets[id]?.src));
      patchAsset(id, { faces, facesStatus: 'done' });
      return faces;
    } catch (e) { patchAsset(id, { facesStatus: 'error', facesError: e.message }); toast(`Face detection unavailable: ${e.message}`, 'error'); return null; }
  };
  // An image already read into memory ({ src, w, h, type, name }): stored with the project, faces looked for.
  const addAssetData = (a, role) => {
    const id = role ?? uid('img').replace(/[^a-z0-9-]/g, '');
    change((p) => ({ ...p, assets: { ...p.assets, [id]: a }, ...(role ? { [role]: id } : {}), ...(role === 'photo' ? { cutout: null } : {}) }));
    if (role !== 'screen') detect(id, a.src);
    return id;
  };
  // S-1: a still from the user's own video. Resolves { id, a, mode } or null when closed.
  const [grab, setGrab] = useState(null);
  // S-2 series kits, shared by every project.
  const [kits, setKits] = useState([]);
  useEffect(() => { store.listKits().then(setKits).catch(() => setKits([])); }, [store]);
  // P-18 templates: saved designs (layers only; photos become placeholders), shared by all projects.
  const [templates, setTemplates] = useState([]);
  useEffect(() => { store.listTemplates().then(setTemplates).catch(() => setTemplates([])); }, [store]);
  const templateApi = {
    list: templates,
    save: async (doc, name, output) => {
      const stripped = { ...clone(doc), bgImage: null, layers: doc.layers.map((l) => (l.kind === 'image' || (l.kind === 'screen' && l.asset) ? { ...clone(l), asset: null, name: l.kind === 'image' ? `${l.name} (placeholder)` : l.name } : clone(l))) };
      await ensureFonts(stripped);
      const c = drawDoc(document.createElement('canvas'), stripped, images, { scale: 320 / stripped.w });
      const t = await store.saveTemplate({ id: kitId(name), name, output, w: doc.w, h: doc.h, doc: stripped, preview: c.toDataURL('image/jpeg', 0.75), created: new Date().toISOString() });
      setTemplates((l) => [...l.filter((x) => x.id !== t.id), t].sort((a, b) => a.name.localeCompare(b.name)));
      toast(`Template "${t.name}" saved. Photos become placeholders you replace.`);
      return t;
    },
    remove: async (id) => { await store.removeTemplate(id); setTemplates((l) => l.filter((x) => x.id !== id)); },
  };
  const kitApi = {
    list: kits,
    save: async (doc, name) => { const k = await store.saveKit(captureKit(doc, name, ref.current.brief.category)); setKits((l) => [...l.filter((x) => x.id !== k.id), k].sort((a, b) => a.name.localeCompare(b.name))); toast(`Kit "${k.name}" saved.`); return k; },
    remove: async (id) => { await store.removeKit(id); setKits((l) => l.filter((x) => x.id !== id)); },
    find: (id) => kits.find((k) => k.id === id),
  };
  const grabFrame = (modes) => new Promise((resolve) => setGrab({ modes, resolve }));
  const addAsset = async (file, role) => {
    const a = await readImageFile(file);
    const id = role ?? uid('img').replace(/[^a-z0-9-]/g, '');
    change((p) => ({ ...p, assets: { ...p.assets, [id]: a }, ...(role ? { [role]: id } : {}), ...(role === 'photo' ? { cutout: null } : {}) }));
    if (role !== 'screen') detect(id, a.src);
    return id;
  };
  // Person cutout (MediaPipe selfie segmenter, on the device): a new transparent PNG next to the original.
  const cutout = async (id) => {
    const a = ref.current.assets[id]; if (!a) return null;
    const { cutOutPerson } = await import('../studio/vision.js');
    const r = await cutOutPerson(await loadImage(a.src));
    const cid = `${id.replace(/-cutout$/, '')}-cutout`;
    change((p) => ({ ...p, assets: { ...p.assets, [cid]: { src: r.src, w: r.w, h: r.h, type: 'png', name: `${(a.name ?? 'image').replace(/\.\w+$/, '')} (cut out).png`, box: r.box, faces: a.faces, facesStatus: a.facesStatus, cutoutOf: id } } }));
    return cid;
  };

  // AI upscaling on the device (UpscalerJS): a new, larger image next to the original; faces and cutout data carry over.
  const upscale = async (id) => {
    const a = ref.current.assets[id]; if (!a) return null;
    const { upscaleImage } = await import('../studio/upscale.js');
    toast('Upscaling on this device… the first time loads the model (about 1 MB).');
    const r = await upscaleImage(await loadImage(a.src), 4);
    const nid = `${id.replace(/-x[24]$/, '')}-x${r.factor}`;
    change((p) => ({ ...p, assets: { ...p.assets, [nid]: { ...p.assets[id], src: r.src, w: r.w, h: r.h, type: 'png', file: undefined, name: `${(a.name ?? 'image').replace(/\.\w+$/, '')} (×${r.factor}).png`, upscaledFrom: { id, factor: r.factor } } } }));
    toast(`Upscaled ×${r.factor}: ${r.w}×${r.h} px.`);
    return nid;
  };

  // ---- document history for the selected variation ----
  const H = (id) => (hist.current[id] ??= { past: [], future: [] });
  const setDoc = (next, commit = true, before) => {
    const v = ref.current.variations.find((x) => x.id === ref.current.selected) ?? ref.current.variations[0];
    if (!v) return;
    if (commit) { const h = H(v.id); h.past.push(before ?? v.doc); if (h.past.length > 100) h.past.shift(); h.future = []; }
    change((p) => ({ ...p, variations: p.variations.map((x) => (x.id === v.id ? { ...x, doc: next, rev: commit ? (x.rev ?? 0) + 1 : x.rev } : x)) }));
    if (commit) force((n) => n + 1);
  };
  const step = (dir) => {
    const v = variation; if (!v) return;
    const h = H(v.id); const from = dir === 'undo' ? h.past : h.future; const to = dir === 'undo' ? h.future : h.past;
    if (!from.length) return;
    const doc = from.pop(); to.push(v.doc);
    change((p) => ({ ...p, variations: p.variations.map((x) => (x.id === v.id ? { ...x, doc, rev: (x.rev ?? 0) + 1 } : x)) }));
    force((n) => n + 1);
  };

  // S-7 named versions of the selected design (snapshots of its document, newest first, up to 20).
  const versions = variation && {
    list: variation.versions ?? [],
    save: (name) => change((p) => ({ ...p, variations: p.variations.map((x) => (x.id === variation.id ? { ...x, versions: [{ id: uid('ver').replace(/[^a-z0-9-]/g, ''), name: name || `Version ${(x.versions?.length ?? 0) + 1}`, at: new Date().toISOString(), rev: x.rev, doc: clone(x.doc) }, ...(x.versions ?? [])].slice(0, 20) } : x)) })),
    remove: (id) => change((p) => ({ ...p, variations: p.variations.map((x) => (x.id === variation.id ? { ...x, versions: (x.versions ?? []).filter((v) => v.id !== id) } : x)) })),
    restore: (ver) => { setDoc(clone(ver.doc)); toast(`Restored "${ver.name}". Undo brings the previous state back.`); },
  };

  // ---- concepts and generation ----
  const outputs = project.brief.platforms;
  const ideaConcept = useMemo(() => ideaBankConcept(video, outputs), [video, outputs]);
  const makeConcepts = (seed) => {
    const list = generateConcepts(project.brief, topic, outputs, seed, project.photo ? (project.cutout ? 'cutout' : 'photo') : false);
    return seed === 0 && ideaConcept ? [ideaConcept, ...list] : list;
  };
  const toConcepts = async () => {
    if (!project.brief.title.trim()) { toast('Add the video title', 'error'); return; }
    if (!outputs.length) { toast('Choose at least one platform output', 'error'); return; }
    if (!(await ensureSaved())) return;
    if (!ref.current.concepts.length) change((p) => { const c = makeConcepts(0); return { ...p, concepts: c, conceptId: c[0].id }; });
    setStage('concepts');
  };
  const concept = project.concepts.find((c) => c.id === project.conceptId);

  const generate = () => {
    if (!concept) return;
    const styles = STYLES.filter((s) => project.styles.includes(s.id));
    const made = [];
    const several = outputs.length > 1;
    const mode = several ? project.brief.mode : 'adaptive';
    for (const s of styles) {
      let master = null;
      for (const o of outputs) {
      const f = findOutput(o); if (!f) continue;
      let c = concept;
      // Adaptive: each output gets its own composition for its shape (vertical stacks the parts inside the crop).
      // A code panel longer than three lines does not fit a vertical cover, so it becomes a big headline there.
      if (mode === 'adaptive' && f.output.h > f.output.w && c.layout === 'code' && String(c.code ?? '').split('\n').length > 3) c = { ...c, layout: 'big-text' };
      // Unified: the first output's composition, scaled and centred into every other size.
      // Smart reframe (S-6): the first output's design, re-laid out for every other size around its text and subject.
      const ctxB = { category: project.brief.category, photo: project.photo, screen: project.screen, cutout: project.cutout, assets: project.assets };
      const kit = project.kit && kits.find((k) => k.id === project.kit);
      const doc = master && mode === 'unified' ? fitDoc(master, f.output.w, f.output.h)
        : master && mode === 'reframe' ? reframe(master, f.output, project.assets)
          : applyKit(buildDoc(c, s, f.output, ctxB), kit);
      if (!master) master = doc;
      made.push({ id: uid('v').replace(/[^a-z0-9-]/g, ''), name: s.name, style: s.id, concept: concept.id, conceptName: concept.name, output: o, mode, doc, original: clone(doc), rev: 0, created: new Date().toISOString() });
      }
    }
    change((p) => ({ ...p, variations: [...p.variations, ...made], selected: made[0]?.id ?? p.selected }));
    toast(`${made.length} design${made.length === 1 ? '' : 's'} rendered`);
  };

  const canGo = { brief: true, concepts: !!project.brief.title.trim() && outputs.length > 0, generate: !!concept, edit: !!variation, evaluate: !!variation, export: !!variation };
  const statusText = { new: 'Not saved yet', saving: 'Saving…', saved: store.kind === 'files' ? `Saved in ${store.where(project.slug)}` : 'Saved in this browser', dirty: 'Unsaved changes…', error: 'Not saved' }[status];
  const ctxEval = { brief: project.brief, topic, images, assets: project.assets };

  // Live check while editing: the same evaluator, debounced, without encoding the file (size is checked in Evaluate).
  useEffect(() => {
    if (stage !== 'edit' || !variation) { setScore(null); return undefined; }
    let off = false;
    const t = setTimeout(async () => {
      try {
        await ensureFonts(variation.doc);
        const r = evaluate(variation, { ...ctxEval, format: findOutput(variation.output)?.output.formats[0], blob: null });
        if (!off) setScore({ overall: r.overall, fail: r.checks.filter((c) => c.status === 'fail').length, warn: r.checks.filter((c) => c.status === 'warn').length });
      } catch { /* the full check in Evaluate reports problems */ }
    }, 900);
    return () => { off = true; clearTimeout(t); };
  }, [stage, variation?.doc, images]); // eslint-disable-line react-hooks/exhaustive-deps
  // Focus mode: the editor fills the window; the page underneath does not scroll.
  useEffect(() => {
    if (!focus) return undefined;
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = o; };
  }, [focus]);
  useEffect(() => { if (stage !== 'edit') setFocus(false); }, [stage]);

  return (
    <div className="min-w-0">
      {/* Project bar: name, where it is saved, the six stages, and the top actions. */}
      <header className="mb-5 rounded-2xl border border-line bg-white shadow-card">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3">
          <nav aria-label="Breadcrumb" className="min-w-0 grow">
            <ol className="flex min-w-0 items-center gap-2 text-sm">
              <li className="shrink-0"><a href="#/studio" className="font-semibold text-navy hover:underline">Thumbnail Studio</a></li>
              <li aria-hidden="true" className="text-faint">/</li>
              <li className="min-w-0 grow"><h1 className="truncate font-display text-card font-[650] text-ink">{project.title || project.brief.title || 'New project'}</h1></li>
            </ol>
          </nav>
          <p className={`shrink-0 text-xs ${status === 'error' ? 'text-critical' : 'text-faint'}`} aria-live="polite">{statusText}</p>
          <div className="flex w-full flex-wrap gap-1.5 sm:w-auto">
            <button type="button" className={btn.small} onClick={() => step('undo')} disabled={!variation || !H(variation.id).past.length}>↶ Undo</button>
            <button type="button" className={btn.small} onClick={() => step('redo')} disabled={!variation || !H(variation.id).future.length}>↷ Redo</button>
            <button type="button" className={btn.small} onClick={() => setPreview(true)} disabled={!variation}>Preview</button>
            <button type="button" className={btn.small} onClick={() => setStage('evaluate')} disabled={!variation}>Evaluate</button>
            <button type="button" className={btn.small} onClick={() => setStage('export')} disabled={!variation}>Export</button>
          </div>
        </div>
        <nav aria-label="Stages" className="scroll-quiet relative mt-2 overflow-x-auto px-2">
          <ol className="flex min-w-max">
            {STAGES.map(([id, name], i) => (
              <li key={id}>
                <button type="button" disabled={!canGo[id]} aria-current={stage === id ? 'step' : undefined}
                  onClick={() => (id === 'concepts' && !project.concepts.length ? toConcepts() : setStage(id))}
                  className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${stage === id ? 'border-electric text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
                  <span className={`grid h-5 w-5 place-items-center rounded-full font-mono text-[0.625rem] ${stage === id ? 'bg-navy text-paper' : 'bg-navy-50 text-navy'}`}>{i + 1}</span>{name}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      {stage === 'brief' && <BriefStage project={project} change={change} records={records} addAsset={addAsset} next={toConcepts} cutout={cutout} grabFrame={grabFrame} />}
      {stage === 'concepts' && <ConceptsStage project={project} change={change} images={images} makeConcepts={makeConcepts} next={() => setStage('generate')} />}
      {stage === 'generate' && <GenerateStage project={project} change={change} images={images} concept={concept} generate={generate} kits={kits} templates={templateApi}
        fromTemplate={(t, o) => { const f = findOutput(o); const doc = t.w === f.output.w && t.h === f.output.h ? clone(t.doc) : reframe(t.doc, f.output, project.assets); const nv = { id: uid('v').replace(/[^a-z0-9-]/g, ''), name: t.name, style: null, concept: null, conceptName: 'From a template', output: o, mode: 'template', doc, original: clone(doc), rev: 0, created: new Date().toISOString() }; change((p) => ({ ...p, variations: [...p.variations, nv], selected: nv.id })); toast(`Started "${t.name}" for ${outName(o)}. Replace the placeholders in Edit.`); }}
        reframeTo={(v, o) => { const f = findOutput(o); const doc = reframe(v.doc, f.output, project.assets); const nv = { id: uid('v').replace(/[^a-z0-9-]/g, ''), name: v.name, style: v.style, concept: v.concept, conceptName: `${v.conceptName} · reframed`, output: o, mode: 'reframe', doc, original: clone(doc), rev: 0, created: new Date().toISOString() }; change((p) => ({ ...p, variations: [...p.variations, nv], selected: nv.id })); toast(`Reframed for ${outName(o)}.`); }} open={(id, s) => { change({ selected: id }); setSel([]); setStage(s); }} hist={hist} />}
      {stage === 'edit' && variation && (
        <div className={focus ? 'fixed inset-0 z-40 overflow-auto bg-paper px-3 py-3 sm:px-5' : ''} role={focus ? 'region' : undefined} aria-label={focus ? 'Focus mode editor' : undefined}>
          <div className="mb-3 flex flex-wrap items-end gap-3">
            <VariationPicker project={project} change={change} onPick={() => setSel([])} />
            {focus && <p className="pb-2 text-xs text-faint">{project.title} · {statusText}</p>}
          </div>
          <Editor key={variation.id} doc={variation.doc} setDoc={setDoc} undo={() => step('undo')} redo={() => step('redo')} canUndo={H(variation.id).past.length > 0} canRedo={H(variation.id).future.length > 0}
            images={images} assets={project.assets} addAsset={(f) => addAsset(f)} output={out} sel={sel} setSel={setSel} wide={wide || focus && window.innerWidth >= 1024} vision={{ detect, cutout, upscale }} grabFrame={grabFrame} kits={kitApi} versions={versions} templates={templateApi}
            score={score} onEvaluate={() => { setFocus(false); setStage('evaluate'); }} focus={focus} setFocus={setFocus} />
        </div>
      )}
      {stage === 'evaluate' && variation && <EvaluateStage project={project} change={change} ctx={ctxEval} live={live} setLive={setLive} setDoc={setDoc}
        show={(layer) => { setSel([layer]); setStage('edit'); }} upscale={upscale} />}
      {stage === 'export' && variation && <ExportStage project={project} change={change} images={images} store={store} variation={variation} />}

      {grab && <FrameGrabber modes={grab.modes} detectFaces={async (c) => (await import('../studio/vision.js')).detectFaces(c)}
        onClose={() => { grab.resolve(null); setGrab(null); }}
        onPick={(a, mode) => { const r = grab; setGrab(null); const id = addAssetData(a, mode === 'photo' || mode === 'screen' ? mode : undefined); r.resolve({ id, a, mode }); toast('Frame added to the project.'); }} />}
      {preview && variation && <PreviewModal variation={variation} images={images} title={project.brief.title} onClose={() => setPreview(false)} onTitle={(t) => { change((p) => ({ ...p, brief: { ...p.brief, title: t } })); toast('Video title updated.'); }} />}
    </div>
  );
}

// ---------- 1. Brief ----------
function BriefStage({ project, change, records, addAsset, next, cutout, grabFrame }) {
  const b = project.brief;
  const setB = (patch) => change((p) => ({ ...p, brief: { ...p.brief, ...patch }, concepts: [], conceptId: null }));
  const togglePlatform = (id) => setB({ platforms: b.platforms.includes(id) ? b.platforms.filter((x) => x !== id) : [...b.platforms, id] });
  const V = records.values;
  const topics = records.topic ?? [];
  return (
    <form onSubmit={(e) => { e.preventDefault(); next(); }} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-labelledby="brief-h" className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-card">
        <h2 id="brief-h" className="font-display text-section font-[650] text-ink">The video</h2>
        <p className="mt-1 text-sm text-muted">The concepts are built from these words and from the topic record, so the more specific, the better.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Labelled label="Video title *" className="md:col-span-2">{(id) => <input id={id} required className={inputCls} value={b.title} onChange={(e) => { setB({ title: e.target.value }); if (!project.slug) change((p) => ({ ...p, title: e.target.value })); }} placeholder="Understanding CSS Grid Layout" />}</Labelled>
          <Labelled label="Topic" hint="Its concepts feed the breakdown and the wording checks.">{(id) => (
            <select id={id} className={inputCls} value={b.topic} onChange={(e) => setB({ topic: e.target.value })}>
              <option value="">No topic</option>
              {V.domain.map((d) => <optgroup key={d} label={`${d} · ${V.domain_names[d]}`}>{topics.filter((t) => t.domain === d).map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</optgroup>)}
            </select>)}</Labelled>
          <Labelled label="Industry, series or category">{(id) => <><input id={id} list="studio-cats" className={inputCls} value={b.category} onChange={(e) => setB({ category: e.target.value })} placeholder="CSS LAB" /><datalist id="studio-cats">{[...V.series, ...Object.values(V.domain_names)].map((s) => <option key={s} value={s} />)}</datalist></>}</Labelled>
          <Labelled label="What the video teaches or shows" className="md:col-span-2">{(id) => <textarea id={id} rows={2} className={inputCls} value={b.teach} onChange={(e) => setB({ teach: e.target.value })} placeholder="How grid tracks and areas replace float hacks" />}</Labelled>
          <Labelled label="Target audience">{(id) => <input id={id} className={inputCls} value={b.audience} onChange={(e) => setB({ audience: e.target.value })} placeholder="Junior front-end developers" />}</Labelled>
          <Labelled label="Visual direction">{(id) => (
            <select id={id} className={inputCls} value={b.direction} onChange={(e) => { const d = DIRECTIONS.find((x) => x[0] === e.target.value); setB({ direction: d[0] }); change((p) => ({ ...p, styles: d[2] })); }}>
              {DIRECTIONS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </select>)}</Labelled>
        </div>

        <h2 className="mt-8 font-display text-card font-[650] text-ink">Images (optional)</h2>
        <p className="mt-1 text-sm text-muted">Stay on your computer or in <code className="font-mono">studio/</code>; nothing is uploaded anywhere else.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <ImageSlot label="Creator or subject photo" hint="Adds the Presenter concept. Faces are found on this device." project={project} role="photo" addAsset={addAsset} change={change} cutout={cutout} grabFrame={grabFrame} />
          <ImageSlot label="Screenshot" hint="Used as the 'after' screen." project={project} role="screen" addAsset={addAsset} change={change} grabFrame={grabFrame} />
          <ImageSlot label="Reference image" hint="Shown beside the concepts for comparison." project={project} role="reference" addAsset={addAsset} change={change} />
        </div>
      </section>

      <section aria-labelledby="plat-h" className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-card">
        <h2 id="plat-h" className="font-display text-section font-[650] text-ink">Platforms</h2>
        <p className="mt-1 text-sm text-muted">Specs live in <code className="font-mono">schema/platforms.json</code>. YouTube, Instagram and Twitch are from official pages, Facebook partly; TikTok is unverified.</p>
        <div className="mt-4 space-y-4">
          {SPEC.platforms.map((p) => (
            <fieldset key={p.id} className="min-w-0">
              <legend className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">{p.name}<Badge tone={p.status === 'official' ? 'ok' : 'electric'}>{p.status}</Badge></legend>
              <div className="mt-1.5 space-y-1">
                {p.outputs.map((o) => (
                  <label key={o.id} className="flex items-start gap-2 text-sm text-ink">
                    <input type="checkbox" checked={b.platforms.includes(o.id)} onChange={() => togglePlatform(o.id)} className="mt-0.5 h-4 w-4 accent-navy" />
                    <span>{o.name} <span className="whitespace-nowrap font-mono text-[0.6875rem] text-faint">{o.w}×{o.h} · {o.formats.join('/').toUpperCase()}{o.max_bytes ? ` · ≤ ${o.max_bytes / 1048576} MB` : ''}</span></span>
                  </label>
                ))}
              </div>
              <details className="mt-1 text-xs text-faint"><summary className="cursor-pointer">Source and notes</summary><p className="mt-1 leading-relaxed">{p.note} <a href={p.source} target="_blank" rel="noreferrer" className="text-navy underline">Source<span className="sr-only"> (opens in a new tab)</span></a></p></details>
            </fieldset>
          ))}
        </div>
        {b.platforms.length > 1 && (
          <fieldset className="mt-5 border-t border-line pt-4">
            <legend className="label-mono text-faint">Several platforms</legend>
            <label className="mt-2 flex items-start gap-2 text-sm"><input type="radio" name="mode" checked={b.mode === 'adaptive'} onChange={() => setB({ mode: 'adaptive' })} className="mt-1 accent-navy" /><span><b>Platform-adaptive</b><span className="block text-xs text-muted">Each output gets the layout that suits its shape.</span></span></label>
            <label className="mt-2 flex items-start gap-2 text-sm"><input type="radio" name="mode" checked={b.mode === 'unified'} onChange={() => setB({ mode: 'unified' })} className="mt-1 accent-navy" /><span><b>Unified design</b><span className="block text-xs text-muted">The first output's composition, scaled and centred into every other size.</span></span></label>
            <label className="mt-2 flex items-start gap-2 text-sm"><input type="radio" name="mode" checked={b.mode === 'reframe'} onChange={() => setB({ mode: 'reframe' })} className="mt-1 accent-navy" /><span><b>Smart reframe</b><span className="block text-xs text-muted">The first output's design, re-laid out for every other size around its text, subject and faces.</span></span></label>
          </fieldset>
        )}
        <button type="submit" className={`${btn.primary} mt-6 w-full`}>See concepts →</button>
      </section>
    </form>
  );
}

function ImageSlot({ label, hint, project, role, addAsset, change, cutout, grabFrame }) {
  const id = project[role]; const a = id && project.assets[id];
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const cut = role === 'photo' && project.cutout && project.assets[project.cutout];
  const makeCut = async () => { setBusy(true); try { const cid = await cutout(id); change((p) => ({ ...p, cutout: cid, concepts: [], conceptId: null })); toast('Person cut out on this device; the Presenter concept now uses it.'); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };
  return (
    <div className="min-w-0 rounded-xl border border-dashed border-line p-3">
      <p className="text-sm font-semibold text-ink">{label}</p>
      <p className="text-xs text-faint">{hint}</p>
      {a ? <img src={(cut ?? a).src} alt={`${label}: ${a.name}${cut ? ', person cut out' : ''}`} className={`mt-2 aspect-video w-full rounded-lg object-cover ${cut ? 'grid-paper bg-navy-50 object-contain' : ''}`} /> : null}
      {a && role !== 'screen' && <p className="mt-1.5 text-xs text-muted" aria-live="polite">{a.facesStatus === 'checking' ? 'Looking for faces…' : a.facesStatus === 'error' ? 'Face detection unavailable.' : a.faces ? (a.faces.length ? `${a.faces.length} face${a.faces.length === 1 ? '' : 's'} found: layouts keep ${a.faces.length === 1 ? 'it' : 'them'} in view.` : 'No face found.') : null}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button type="button" className={btn.small} onClick={() => fileRef.current?.click()}>{a ? 'Replace…' : 'Add image…'}</button>
        {grabFrame && <button type="button" className={btn.small} onClick={() => grabFrame([[role, 'Use this frame']]).then((r) => { if (r && role === 'photo') change((p) => ({ ...p, concepts: [] })); })}>From a video…</button>}
        {a && <button type="button" className={btn.small} onClick={() => change((p) => ({ ...p, [role]: null, ...(role === 'photo' ? { cutout: null } : {}) }))}>Remove</button>}
        {a && role === 'photo' && !cut && <button type="button" className={btn.small} disabled={busy} onClick={makeCut}>{busy ? 'Cutting out…' : 'Cut out the person'}</button>}
        {cut && <button type="button" className={btn.small} onClick={() => change((p) => ({ ...p, cutout: null, concepts: [], conceptId: null }))}>Use the full photo</button>}
      </div>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true"
        onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { await addAsset(f, role); change((p) => ({ ...p, concepts: role === 'photo' ? [] : p.concepts })); } catch (err) { toast(err.message, 'error'); } }} />
    </div>
  );
}

// ---------- 2. Concepts ----------
function ConceptsStage({ project, change, images, makeConcepts, next }) {
  const first = findOutput(project.brief.platforms[0])?.output;
  const style = STYLES.find((s) => s.id === project.styles[0]) ?? STYLES[0];
  const more = () => change((p) => { const seed = (p.conceptSeed ?? 0) + 1; const c = makeConcepts(seed); return { ...p, conceptSeed: seed, concepts: c, conceptId: c[0].id }; });
  const edit = (id, patch) => change((p) => ({ ...p, concepts: p.concepts.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const ref = project.reference && project.assets[project.reference];
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-section font-[650] text-ink">Concepts</h2>
          <p className="measure mt-1 text-sm text-muted">Written by rules from your brief{project.brief.topic ? ' and the topic record' : ''}: its key terms, concepts, numbers and comparisons. Not AI. Edit any headline, pick one, then generate.</p>
        </div>
        <div className="flex gap-2"><button type="button" className={btn.quiet} onClick={more}>More concepts</button><button type="button" className={btn.primary} onClick={next} disabled={!project.conceptId}>Use this concept →</button></div>
      </div>
      {ref && <figure className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-white p-3"><img src={ref.src} alt="" className="h-16 w-28 rounded object-cover" /><figcaption className="text-sm text-muted">Your reference image, for comparison.</figcaption></figure>}
      <div role="radiogroup" aria-label="Concepts" className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {project.concepts.map((c) => {
          const on = c.id === project.conceptId;
          return (
            <div key={c.id} className={`flex min-w-0 flex-col rounded-2xl border bg-white p-4 shadow-card ${on ? 'border-navy ring-2 ring-electric' : 'border-line'}`}>
              <ConceptPreview concept={c} style={style} out={first} project={project} images={images} />
              <div className="mt-3 flex items-start justify-between gap-2">
                <label className="flex items-center gap-2 font-display text-card font-[650] text-ink">
                  <input type="radio" name="concept" checked={on} onChange={() => change({ conceptId: c.id })} className="h-4 w-4 accent-navy" />{c.name}
                </label>
                <Badge tone={c.source === 'idea bank' ? 'navy' : 'muted'}>{c.source}</Badge>
              </div>
              <Labelled label="Headline" className="mt-3">{(id) => <input id={id} className={`${inputCls} font-semibold uppercase`} value={c.headline} onChange={(e) => edit(c.id, { headline: e.target.value.toUpperCase() })} />}</Labelled>
              <Labelled label="Supporting text" className="mt-2">{(id) => <input id={id} className={inputCls} value={c.sub ?? ''} onChange={(e) => edit(c.id, { sub: e.target.value.toUpperCase() })} />}</Labelled>
              <dl className="mt-3 space-y-1.5 text-sm">
                {[['Composition', c.composition], ['Main subject', c.subject], ['Background', c.background], ['Colour', c.colour], ['Appeal', c.appeal]].filter(([, x]) => x).map(([k, x]) => (
                  <div key={k}><dt className="label-mono inline text-faint">{k} </dt><dd className="inline text-muted">{x}</dd></div>
                ))}
              </dl>
              <p className="mt-3 flex flex-wrap gap-1.5">{(c.platforms ?? []).map((p) => <Badge key={p.output} tone={p.fit === 'strong' ? 'ok' : p.fit === 'fair' ? 'electric' : 'muted'}>{outName(p.output).split(' · ')[0]}: {p.fit}</Badge>)}</p>
            </div>
          );
        })}
      </div>
    </>
  );
}

function ConceptPreview({ concept, style, out, project, images }) {
  const doc = useMemo(() => (out ? buildDoc(concept, style, out, { category: project.brief.category, photo: project.photo, screen: project.screen, cutout: project.cutout, assets: project.assets }) : null), [concept, style, out, project.brief.category, project.photo, project.screen, project.cutout, project.assets]);
  return doc ? <DocCanvas doc={doc} images={images} label={`Preview of the ${concept.name} concept`} /> : null;
}

// S-3: the attention map laid over a preview.
function HeatOverlay({ doc, images }) {
  const ref = useRef(null);
  useEffect(() => {
    let off = false;
    import('../studio/saliency.js').then(({ docSaliency, heatCanvas }) => {
      const c = ref.current; if (off || !c) return;
      const r = c.getBoundingClientRect(); const h = heatCanvas(docSaliency(doc, images), Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height)));
      c.width = h.width; c.height = h.height; c.getContext('2d').drawImage(h, 0, 0);
    });
    return () => { off = true; };
  }, [doc, images]);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full rounded-xl opacity-90" />;
}

function DocCanvas({ doc, images, label, max = 640, className = '', fill = false, children }) {
  const ref = useRef(null);
  const [w, setW] = useState(320);
  useEffect(() => { const el = ref.current?.parentElement; if (!el) return undefined; const ro = new ResizeObserver(([e]) => setW(Math.min(max, e.contentRect.width))); ro.observe(el); return () => ro.disconnect(); }, [max]);
  useEffect(() => { let off = false; loadFonts().then(() => ensureFonts(doc)).then(() => { if (!off && ref.current) drawDoc(ref.current, doc, images, { scale: (w * (window.devicePixelRatio || 1)) / doc.w }); }); return () => { off = true; }; }, [doc, images, w]);
  const vertical = doc.h > doc.w;
  return (
    <div className={`relative overflow-hidden rounded-xl bg-abyss ${vertical && !fill ? 'mx-auto w-1/2 min-w-[7rem]' : 'w-full'} ${className}`}>
      <canvas ref={ref} role="img" aria-label={label} className="block w-full" style={{ aspectRatio: `${doc.w} / ${doc.h}` }} />
      {children}
    </div>
  );
}

// ---------- 3. Generate ----------
function GenerateStage({ project, change, images, concept, generate, open, hist, kits = [], reframeTo, templates, fromTemplate }) {
  const [tplOut, setTplOut] = useState(project.brief.platforms[0] ?? 'youtube-video');
  const [confirm, setConfirm] = useState(null);
  const n = project.styles.length * project.brief.platforms.length;
  const byOut = project.brief.platforms.concat(project.variations.map((v) => v.output)).filter((o, i, a) => a.indexOf(o) === i);
  const regenerate = (v) => {
    const c = project.concepts.find((x) => x.id === v.concept) ?? concept; const s = STYLES.find((x) => x.id === v.style); const f = findOutput(v.output);
    if (!c || !s || !f) return;
    const doc = buildDoc(c, s, f.output, { category: project.brief.category, photo: project.photo, screen: project.screen, cutout: project.cutout, assets: project.assets });
    if (hist.current[v.id]) hist.current[v.id].past.push(v.doc);
    change((p) => ({ ...p, variations: p.variations.map((x) => (x.id === v.id ? { ...x, doc, original: clone(doc), rev: (x.rev ?? 0) + 1 } : x)) }));
    setConfirm(null);
  };
  const blank = (o) => { const f = findOutput(o); const doc = blankDoc(f.output); const v = { id: uid('v').replace(/[^a-z0-9-]/g, ''), name: 'Blank', style: null, concept: null, conceptName: 'Blank canvas', output: o, doc, original: clone(doc), rev: 0, created: new Date().toISOString() }; change((p) => ({ ...p, variations: [...p.variations, v], selected: v.id })); };
  return (
    <>
      <section aria-labelledby="gen-h" className="mb-6 rounded-2xl border border-line bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="gen-h" className="font-display text-section font-[650] text-ink">Generate designs</h2>
            <p className="measure mt-1 text-sm text-muted">Concept: <b className="text-ink">{concept?.name ?? 'none chosen'}</b>{concept ? ` · “${concept.headline}”` : ''}. Each style is rendered for each output ({project.brief.mode === 'unified' ? 'unified design' : 'platform-adaptive'}).</p>
          </div>
          <button type="button" className={btn.primary} onClick={generate} disabled={!concept || !n}>Generate {n} design{n === 1 ? '' : 's'}</button>
        </div>
        <fieldset className="mt-4">
          <legend className="label-mono text-faint">Styles (variations to compare)</legend>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            {STYLES.map((s) => <Toggle key={s.id} label={s.name} checked={project.styles.includes(s.id)} onChange={(on) => change((p) => ({ ...p, styles: on ? [...p.styles, s.id] : p.styles.filter((x) => x !== s.id) }))} />)}
          </div>
        </fieldset>
        {templates?.list.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <p className="label-mono text-faint">Or start from a template</p>
              <label className="text-xs text-muted"><span className="mr-2">For</span><select className={`${inputCls} inline-block w-auto py-1 text-xs`} value={tplOut} onChange={(e) => setTplOut(e.target.value)}>{OUTPUTS.map((o) => <option key={o.id} value={o.id}>{o.platform.name} · {o.name}</option>)}</select></label>
            </div>
            <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-6">
              {templates.list.map((t) => (
                <li key={t.id} className="min-w-0"><button type="button" onClick={() => fromTemplate(t, tplOut)} className="block w-full overflow-hidden rounded-lg border border-line text-left hover:ring-2 hover:ring-electric">
                  {t.preview ? <img src={t.preview} alt="" className="aspect-video w-full bg-abyss object-contain" /> : <span className="block aspect-video bg-abyss" />}
                  <span className="block truncate px-2 py-1 text-xs font-semibold text-ink">{t.name}<span className="sr-only">: start a design from this template</span></span>
                </button></li>
              ))}
            </ul>
          </div>
        )}
        {kits.length > 0 && (
          <div className="mt-4 max-w-sm">
            <Labelled label="Series kit" hint="Applies a saved series look (background, type, tag) to every design.">{(id) => <select id={id} className={inputCls} value={project.kit ?? ''} onChange={(e) => change({ kit: e.target.value || null })}><option value="">None: use the styles</option>{kits.map((k) => <option key={k.id} value={k.id}>{k.name}{k.series ? ` · ${k.series}` : ''}</option>)}</select>}</Labelled>
          </div>
        )}
        <p className="mt-4 rounded-lg bg-navy-50 px-3 py-2 text-xs text-navy">Rendered in your browser from the brand template's layouts (option A). These are not AI-generated images. An AI image provider can be added later behind the same workflow once one is approved.</p>
      </section>

      {project.variations.length ? byOut.map((o) => {
        const list = project.variations.filter((v) => v.output === o);
        if (!list.length) return null;
        return (
          <section key={o} className="mb-8" aria-label={outName(o)}>
            <SectionLabel aside={<button type="button" className="font-semibold text-navy hover:underline" onClick={() => blank(o)}>+ Blank canvas</button>}>{outName(o)}</SectionLabel>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
              {list.map((v) => {
                const ev = project.evaluations[v.id];
                return (
                  <li key={v.id} className={`flex min-w-0 flex-col rounded-2xl border bg-white p-3 shadow-card ${v.id === project.selected ? 'border-navy' : 'border-line'}`}>
                    <DocCanvas doc={v.doc} images={images} label={`${v.name} design for ${outName(o)}`} />
                    <p className="mt-2 truncate font-semibold text-ink">{v.name}</p>
                    <p className="truncate text-xs text-faint">{v.conceptName}{v.rev ? ` · edited (${v.rev})` : ''}</p>
                    {ev && <p className="mt-1 text-xs"><span className={ev.rev === v.rev ? 'text-ink' : 'text-faint line-through'}>Score {ev.overall}</span>{ev.rev !== v.rev && <span className="ml-1 text-faint">(out of date)</span>}</p>}
                    <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
                      <button type="button" className={btn.small} onClick={() => open(v.id, 'edit')}>Edit</button>
                      <button type="button" className={btn.small} onClick={() => open(v.id, 'evaluate')}>Evaluate</button>
                      <button type="button" className={btn.small} onClick={() => open(v.id, 'export')}>Export</button>
                      {confirm === v.id
                        ? <><button type="button" className={btn.danger} onClick={() => regenerate(v)}>Re-render (edits lost)</button><button type="button" className={btn.danger} onClick={() => { change((p) => ({ ...p, variations: p.variations.filter((x) => x.id !== v.id), selected: p.selected === v.id ? null : p.selected })); setConfirm(null); }}>Delete</button><button type="button" className={btn.small} onClick={() => setConfirm(null)}>Cancel</button></>
                        : <button type="button" className={btn.small} onClick={() => setConfirm(v.id)}>More…</button>}
                      <label className="w-full"><span className="sr-only">Reframe {v.name} for another size</span>
                        <select className={`${inputCls} mt-1 py-1 text-xs`} value="" onChange={(e) => e.target.value && reframeTo(v, e.target.value)}>
                          <option value="">Reframe for…</option>
                          {OUTPUTS.filter((o) => o.id !== v.output).map((o) => <option key={o.id} value={o.id}>{o.platform.name} · {o.name} ({o.w}×{o.h})</option>)}
                        </select>
                      </label>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      }) : <Empty title="No designs yet">Choose the styles above and press Generate. Each design opens in the editor.</Empty>}
    </>
  );
}

function VariationPicker({ project, change, onPick }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <Labelled label="Design" className="min-w-0 grow sm:max-w-md">
        {(id) => <select id={id} className={inputCls} value={project.selected ?? ''} onChange={(e) => { change({ selected: e.target.value }); onPick?.(); }}>
          {project.variations.map((v) => <option key={v.id} value={v.id}>{v.name} · {outName(v.output)}</option>)}
        </select>}
      </Labelled>
    </div>
  );
}

// ---------- 5. Evaluate ----------
function EvaluateStage({ project, change, ctx, live, setLive, setDoc, show, upscale }) {
  const v = project.variations.find((x) => x.id === project.selected) ?? project.variations[0];
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);
  const [all, setAll] = useState(false);
  const [progress, setProgress] = useState(null);
  const [showHeat, setShowHeat] = useState(false);
  const prefs = (x) => project.exportPrefs[x.id] ?? {};
  const formatFor = (x) => prefs(x).format ?? findOutput(x.output)?.output.formats[0] ?? 'jpg';

  const run = async (x) => {
    await loadFonts(); await ensureFonts(x.doc);
    const fmt = formatFor(x);
    const { blob } = await encode(x.doc, ctx.images, { format: fmt, quality: prefs(x).quality ?? 0.92 });
    const res = evaluate(x, { ...ctx, format: fmt, blob });
    setLive((l) => ({ ...l, [x.id]: { ...res, rev: x.rev } }));
    change((p) => ({ ...p, evaluations: { ...p.evaluations, [x.id]: { ...storable(res), rev: x.rev } } }));
    return res;
  };
  const runOne = async () => { setBusy(true); try { await run(v); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };
  const runAll = async () => { setBusy(true); setAll(false); try { let i = 0; for (const x of project.variations) { setProgress(`Checking ${++i} of ${project.variations.length}…`); await run(x); } setAll(true); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); setProgress(null); } };

  const res = live[v.id]?.rev === v.rev ? live[v.id] : null;
  const stored = project.evaluations[v.id];
  const shown = res ?? stored;
  const stale = shown && shown.rev !== v.rev;
  const applyFix = async (c) => {
    const f = c.fix; if (!f) return;
    if (f.type === 'doc') setDoc(f.apply(v.doc));
    else if (f.type === 'resize') setDoc(resizeDoc(v.doc, f.w, f.h));
    else if (f.type === 'upscale') { try { const id = await upscale(f.asset); if (!id) return; setDoc({ ...v.doc, layers: v.doc.layers.map((l) => (l.id === f.layer ? { ...l, asset: id } : l)) }); } catch (e) { toast(e.message, 'error'); return; } }
    else if (f.type === 'format') change((p) => ({ ...p, exportPrefs: { ...p.exportPrefs, [v.id]: { ...prefs(v), format: f.format, ...(f.quality ? { quality: f.quality } : {}) } } }));
    toast(`Applied: ${f.label}. Run the evaluation again to confirm.`);
  };
  const groups = shown ? ['fail', 'warn', 'pass', 'na'].map((s) => [s, shown.checks.filter((c) => c.status === s)]).filter(([, l]) => l.length) : [];

  return (
    <>
      <VariationPicker project={project} change={change} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <section aria-label="Design being evaluated" className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card">
          <DocCanvas doc={v.doc} images={ctx.images} label={`${v.name} for ${outName(v.output)}`}>{showHeat && <HeatOverlay doc={v.doc} images={ctx.images} />}</DocCanvas>
          <label className="mt-2 flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={showHeat} onChange={(e) => setShowHeat(e.target.checked)} className="h-3.5 w-3.5 accent-navy" /> Show the attention map (an estimate of where eyes land first)</label>
          <p className="mt-3 text-sm text-muted">{outName(v.output)} · checked as {formatFor(v).toUpperCase()}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btn.primary} onClick={runOne} disabled={busy}>{busy ? 'Checking…' : shown ? 'Run again' : 'Run the checks'}</button>
            {project.variations.length > 1 && <button type="button" className={btn.quiet} onClick={runAll} disabled={busy}>Compare all {project.variations.length}</button>}
            {progress && <span className="self-center text-xs text-muted" aria-live="polite">{progress}</span>}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-faint"><b>Measured</b>: computed from the design and its pixels. <b>Rule-based</b>: an estimate from written rules, not a judgement of taste. <b>Spec</b>: compared with schema/platforms.json; unverified specs can't score 100. No score predicts click-through.</p>
        </section>

        <section aria-labelledby="res-h" className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-card">
          <h2 id="res-h" className="font-display text-section font-[650] text-ink">Result</h2>
          {!shown ? <p className="mt-2 text-sm text-muted">Run the checks to see the scores.</p> : <>
            {stale && <p className="mt-2 rounded-lg bg-electric-50 px-3 py-2 text-xs text-electric-600">The design changed after this result. Run again to update it.</p>}
            <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-4">
              <div><p className="font-display text-stat-lg font-[650] tabular-nums text-ink">{shown.overall}<span className="text-base text-faint">/100</span></p><p className="label-mono mt-1 text-faint">Overall · {(() => { const f = shown.checks.filter((c) => c.status === 'fail').length; const w = shown.checks.filter((c) => c.status === 'warn').length; return f || w ? [f && `${f} failed`, w && `${w} to improve`].filter(Boolean).join(', ') : 'all checks pass'; })()}</p></div>
              {CATEGORIES.map(([k, n]) => <div key={k}><p className="font-display text-stat font-[650] tabular-nums text-ink">{shown.scores[k] ?? '–'}</p><p className="label-mono mt-1 whitespace-nowrap text-[0.625rem] text-faint">{n}</p></div>)}
            </div>
            {groups.map(([s, list]) => (
              <div key={s} className="mt-6">
                <h3 className="label-mono mb-2 text-faint">{STATUS_NAME[s]} · {list.length}</h3>
                <ul className="divide-y divide-line rounded-xl border border-line">
                  {list.map((c) => {
                    const fix = res?.checks.find((x) => x.id === c.id)?.fix;
                    const isOpen = open === c.id;
                    return (
                      <li key={c.id}>
                        <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : c.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-paper">
                          <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[0.625rem] font-bold ${s === 'pass' ? 'bg-ok/15 text-ok' : s === 'warn' ? 'bg-electric-50 text-electric-600' : s === 'fail' ? 'bg-critical/10 text-critical' : 'bg-line text-faint'}`}>{s === 'pass' ? '✓' : s === 'warn' ? '!' : s === 'fail' ? '✕' : '–'}</span>
                          <span className="min-w-0 grow text-sm text-ink">{c.name}<span className="sr-only">: {STATUS_NAME[s]}</span></span>
                          <span className="hidden shrink-0 font-mono text-[0.625rem] text-faint sm:inline">{c.basis}</span>
                        </button>
                        {isOpen && (
                          <div className="px-3 pb-3 pl-11 text-sm">
                            <p className="text-muted">{c.detail}</p>
                            <p className="mt-1 font-mono text-[0.625rem] text-faint sm:hidden">{c.basis}</p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {fix && <button type="button" className={btn.small} onClick={() => applyFix({ ...c, fix })}>Fix: {fix.label}</button>}
                              {!fix && c.fixable && <span className="text-xs text-faint">Run again to enable the fix ({c.fixLabel}).</span>}
                              {c.layer && <button type="button" className={btn.small} onClick={() => show(c.layer)}>Show on canvas</button>}
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </>}
        </section>
      </div>

      {!progress && (all || project.variations.filter((x) => project.evaluations[x.id]).length > 1) && <Comparison project={project} images={ctx.images} />}
    </>
  );
}

function Comparison({ project, images }) {
  const rows = project.variations.map((v) => ({ v, e: project.evaluations[v.id] })).filter((r) => r.e);
  const minContrast = (e) => { const c = e.checks.filter((x) => x.id.startsWith('contrast-')); if (!c.length) return '–'; const order = { fail: 0, warn: 1, pass: 2 }; return STATUS_NAME[c.sort((a, b) => order[a.status] - order[b.status])[0].status]; };
  const st = (e, id) => STATUS_NAME[e.checks.find((x) => x.id === id)?.status] ?? '–';
  return (
    <section aria-labelledby="cmp-h" className="mt-8">
      <SectionLabel id="cmp-h">Variations side by side</SectionLabel>
      <p className="-mt-2 mb-3 text-xs text-faint">Design-quality estimates from the checks, not audience performance. Nothing here predicts click-through. *Audience CTR is what you entered from your analytics (Export → Publish log), shown apart from the scores.</p>
      <div tabIndex={0} role="region" aria-label="Variations compared, scrolls sideways" className="scroll-quiet relative overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <thead className="label-mono text-faint"><tr className="border-b border-line">{['Design', 'Readability', 'Composition', 'Hierarchy', 'Platform', 'Overall', 'Audience CTR*'].map((h) => <th key={h} scope="col" className="px-3 py-2 font-normal">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ v, e }) => (
              <tr key={v.id} className="border-b border-line last:border-0">
                <th scope="row" className="px-3 py-2 font-normal"><span className="flex items-center gap-3"><span className={`shrink-0 ${v.doc.h > v.doc.w ? "w-9" : "w-20"}`}><DocCanvas doc={v.doc} images={images} max={80} fill label={`${v.name} thumbnail`} /></span><span className="min-w-0"><span className="block font-semibold text-ink">{v.name}</span><span className="block text-xs text-faint">{outName(v.output)}{e.rev !== v.rev ? ' · out of date' : ''}</span></span></span></th>
                <td className="px-3 py-2">{minContrast(e)}</td>
                <td className="px-3 py-2 tabular-nums">{e.scores.visual ?? '–'}</td>
                <td className="px-3 py-2">{st(e, 'hierarchy')}</td>
                <td className="px-3 py-2 tabular-nums">{e.scores.platform ?? '–'}</td>
                <td className="px-3 py-2 font-semibold tabular-nums text-ink">{e.overall}</td>
                <td className="px-3 py-2 tabular-nums text-muted">{(() => { const r = latestCtr(project, v.id); return r ? `${r.ctr} %` : '–'; })()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ---------- 6. Export ----------
function ExportStage({ project, change, images, store, variation: v }) {
  const f = findOutput(v.output); const o = f.output;
  const p0 = project.exportPrefs[v.id] ?? {};
  const prefs = { format: o.formats[0], quality: 0.92, custom: false, w: o.w, h: o.h, transparent: false, name: safeName(`${project.slug ?? 'thumbnail'}-${v.output}-${v.style ?? 'design'}`).toLowerCase(), saveCopy: true, ...p0 };
  const setP = (patch) => change((p) => ({ ...p, exportPrefs: { ...p.exportPrefs, [v.id]: { ...prefs, ...patch } } }));
  const w = prefs.custom ? prefs.w : o.w; const h = prefs.custom ? prefs.h : o.h;
  const [est, setEst] = useState(null);
  const [busy, setBusy] = useState(false);
  const accepted = o.formats.includes(prefs.format);
  const ext = prefs.format;

  useEffect(() => {
    let off = false; setEst(null);
    const t = setTimeout(async () => { try { await loadFonts(); const r = await encode(v.doc, images, { format: prefs.format, quality: prefs.quality, w, h, transparent: prefs.transparent && prefs.format === 'png' }); if (!off) setEst(r.blob.size); } catch { if (!off) setEst(-1); } }, 350);
    return () => { off = true; clearTimeout(t); };
  }, [v.doc, images, prefs.format, prefs.quality, w, h, prefs.transparent]); // eslint-disable-line react-hooks/exhaustive-deps

  const log = (entries) => change((p) => ({ ...p, exports: [...entries, ...(p.exports ?? [])].slice(0, 200) }));
  const one = async (x, opts = {}) => {
    const fx = findOutput(x.output).output; const pr = x.id === v.id ? prefs : (project.exportPrefs[x.id] ?? {});
    const fmt = opts.format ?? pr.format ?? fx.formats[0];
    const ww = x.id === v.id ? w : fx.w; const hh = x.id === v.id ? h : fx.h;
    const r = await encode(opts.original ? x.original : x.doc, images, { format: fmt, quality: pr.quality ?? 0.92, w: ww, h: hh, maxBytes: fx.max_bytes, transparent: x.id === v.id && prefs.transparent && fmt === 'png' });
    if (!(await verifyImage(r.blob, ww, hh))) throw new Error('The exported file did not open at the expected size');
    const name = `${opts.name ?? (x.id === v.id ? prefs.name : safeName(`${project.slug ?? 'thumbnail'}-${x.output}-${x.style ?? 'design'}`).toLowerCase())}${opts.original ? '-original' : ''}.${fmt}`;
    return { blob: r.blob, name, entry: { at: new Date().toISOString(), file: name, variation: x.id, output: x.output, format: fmt, w: ww, h: hh, bytes: r.blob.size, quality: r.quality, fitted: r.fitted, original: !!opts.original } };
  };
  const keep = async (items) => {
    if (store.kind !== 'files' || !prefs.saveCopy || !project.slug) return items.map((i) => ({ ...i.entry, saved: null }));
    const out = [];
    for (const i of items) { try { await store.saveExport(project.slug, i.name, await blobToDataUrl(i.blob)); out.push({ ...i.entry, saved: `studio/${project.slug}/exports/${i.name}` }); } catch (e) { out.push({ ...i.entry, saved: null }); toast(`Downloaded, but not saved in the project: ${e.message}`, 'error'); } }
    return out;
  };
  const act = async (fn) => { setBusy(true); try { await loadFonts(); await fn(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };

  const download = () => act(async () => { const i = await one(v); saveBlob(i.blob, i.name); log(await keep([i])); toast(`${i.name} · ${(i.blob.size / 1024).toFixed(0)} KB${i.entry.fitted ? ` (quality lowered to ${Math.round(i.entry.quality * 100)} to fit the limit)` : ''}`); });
  const bundle = (list, label) => act(async () => {
    const items = []; for (const x of list) items.push(await one(x));
    const blob = await zip(items.map((i) => ({ name: i.name, data: i.blob })));
    const name = `${safeName(project.slug ?? 'thumbnails').toLowerCase()}-${label}.zip`;
    saveBlob(blob, name); log(await keep(items)); toast(`${name}: ${items.length} files`);
  });
  const layers = () => act(async () => {
    const files = [];
    for (const l of v.doc.layers.filter((x) => x.visible !== false)) {
      const r = await encode(v.doc, images, { format: 'png', w: v.doc.w, h: v.doc.h, only: l.id, transparent: true });
      files.push({ name: `${String(files.length + 1).padStart(2, '0')}-${safeName(l.name ?? l.kind).toLowerCase()}.png`, data: r.blob });
    }
    const bg = await encode({ ...v.doc, layers: [] }, images, { format: 'png' });
    files.unshift({ name: '00-background.png', data: bg.blob });
    const name = `${prefs.name}-layers.zip`; saveBlob(await zip(files), name);
    log([{ at: new Date().toISOString(), file: name, variation: v.id, output: v.output, format: 'zip', w: v.doc.w, h: v.doc.h, bytes: null, saved: null }]);
    toast(`${name}: background + ${files.length - 1} layers as transparent PNGs`);
  });
  const original = () => act(async () => { const i = await one(v, { original: true }); saveBlob(i.blob, i.name); log(await keep([i])); toast(`${i.name}: the render before any edits`); });
  // The project file carries every image (as data), so importing it anywhere restores the project exactly.
  const projectFile = () => act(async () => {
    const assets = {};
    for (const [id, a] of Object.entries(project.assets).filter(([key]) => key !== 'cover')) {
      let src = a.src;
      if (src && !src.startsWith('data:')) src = await blobToDataUrl(await (await fetch(src)).blob());
      const { file, ...meta } = a; assets[id] = { ...meta, src: src ?? null };
    }
    const data = JSON.stringify({ format: 'clovert-thumbnail-project', version: 2, exported: new Date().toISOString(), project: { ...project, assets } });
    saveBlob(new Blob([data], { type: 'application/json' }), `${prefs.name}.clovert-thumb.json`);
    toast(`Project file downloaded with ${Object.keys(assets).length} image${Object.keys(assets).length === 1 ? '' : 's'}: import it from the Studio library.`);
  });

  const sameDesign = project.variations.filter((x) => x.style === v.style && x.concept === v.concept);
  return (
    <>
      <VariationPicker project={project} change={change} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section aria-label="Export preview" className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card">
          <DocCanvas doc={v.doc} images={images} label={`Export preview: ${v.name}`} max={900} />
          <p className="mt-2 text-xs text-faint">This is the edited design; the original render is a separate download.</p>
        </section>
        <section aria-labelledby="exp-h" className="min-w-0 rounded-2xl border border-line bg-white p-5 shadow-card">
          <h2 id="exp-h" className="font-display text-section font-[650] text-ink">Export</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <div><dt className="label-mono text-faint">Platform</dt><dd className="text-ink">{f.platform.name}</dd></div>
            <div><dt className="label-mono text-faint">Output</dt><dd className="text-ink">{o.name}</dd></div>
            <div><dt className="label-mono text-faint">Dimensions</dt><dd className="tabular-nums text-ink">{w}×{h} px</dd></div>
            <div><dt className="label-mono text-faint">Aspect ratio</dt><dd className="text-ink">{o.ratio}</dd></div>
            <div><dt className="label-mono text-faint">File size</dt><dd className="tabular-nums text-ink">{est === null ? 'Measuring…' : est < 0 ? 'Unavailable' : `${(est / 1024).toFixed(0)} KB`}{o.max_bytes && est > o.max_bytes ? <span className="text-critical"> · over {o.max_bytes / 1048576} MB</span> : ''}</dd></div>
            <div><dt className="label-mono text-faint">Spec</dt><dd className="text-ink">{f.platform.status}</dd></div>
          </dl>
          <div className="mt-5 space-y-4">
            <Labelled label="File format" hint={accepted ? null : `${f.platform.name} accepts ${o.formats.join(', ').toUpperCase()}.`}>{(id) => (
              <select id={id} className={inputCls} value={prefs.format} onChange={(e) => setP({ format: e.target.value })}>
                {Object.keys(MIME).map((x) => <option key={x} value={x}>{x.toUpperCase()}{o.formats.includes(x) ? '' : ' (not in the platform spec)'}</option>)}
              </select>)}</Labelled>
            {prefs.format !== 'png' && <Slider label="Quality" value={Math.round(prefs.quality * 100)} min={50} max={100} format={(x) => `${x}`} onChange={(x) => setP({ quality: x / 100 })} />}
            {prefs.format === 'png' && <Toggle label="Transparent background" hint="Leaves out the background colour and dot grid." checked={prefs.transparent} onChange={(x) => setP({ transparent: x })} />}
            <Toggle label="Custom dimensions" hint="Keeps the aspect ratio." checked={prefs.custom} onChange={(x) => setP({ custom: x, w: o.w, h: o.h })} />
            {prefs.custom && <Labelled label="Width (px)" hint={`Height follows: ${Math.round((prefs.w * o.h) / o.w)} px`}>{(id) => <input id={id} type="number" min={160} max={7680} className={inputCls} value={prefs.w} onChange={(e) => { const x = Math.max(160, Math.min(7680, Number(e.target.value) || o.w)); setP({ w: x, h: Math.round((x * o.h) / o.w) }); }} />}</Labelled>}
            <Labelled label="File name">{(id) => <span className="flex items-center gap-1"><input id={id} className={inputCls} value={prefs.name} onChange={(e) => setP({ name: safeName(e.target.value, 'thumbnail') })} /><span className="text-sm text-faint">.{ext}</span></span>}</Labelled>
            {store.kind === 'files' && <Toggle label="Also save a copy in the project folder" hint={`studio/${project.slug}/exports/`} checked={prefs.saveCopy} onChange={(x) => setP({ saveCopy: x })} />}
            <button type="button" className={`${btn.primary} w-full`} onClick={download} disabled={busy}>{busy ? 'Exporting…' : `Download ${ext.toUpperCase()}`}</button>
          </div>
          <div className="mt-5 border-t border-line pt-4">
            <p className="label-mono mb-2 text-faint">More</p>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className={btn.small} disabled={busy || project.variations.length < 2} onClick={() => bundle(project.variations, 'all-designs')}>All designs ({project.variations.length}) · zip</button>
              <button type="button" className={btn.small} disabled={busy || sameDesign.length < 2} onClick={() => bundle(sameDesign, `${v.style ?? 'design'}-all-platforms`)}>This design on every platform ({sameDesign.length}) · zip</button>
              <button type="button" className={btn.small} disabled={busy} onClick={layers}>Layers as PNGs · zip</button>
              <button type="button" className={btn.small} disabled={busy} onClick={original}>Original render</button>
              <button type="button" className={btn.small} onClick={projectFile}>Project file (.json)</button>
            </div>
          </div>
        </section>
      </div>

      <AltText project={project} change={change} variation={v} />
      {/* S-8 export packs: one design, every size a pack needs (edited versions where they exist, else reframed). */}
      <PackExport project={project} change={change} images={images} store={store} variation={v} />
      <PublishLog project={project} change={change} />

      <section aria-labelledby="hist-h" className="mt-8">
        <SectionLabel id="hist-h" aside={`${project.exports?.length ?? 0} files`}>Export history</SectionLabel>
        {project.exports?.length ? (
          <div tabIndex={0} role="region" aria-label="Export history, scrolls sideways" className="scroll-quiet relative overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="label-mono text-faint"><tr className="border-b border-line">{['When', 'File', 'Output', 'Size', 'Saved'].map((x) => <th key={x} scope="col" className="px-3 py-2 font-normal">{x}</th>)}</tr></thead>
              <tbody>{project.exports.slice(0, 30).map((e, i) => (
                <tr key={`${e.at}-${i}`} className="border-b border-line last:border-0">
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{fmtDate(e.at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="px-3 py-2 font-mono text-xs text-ink [overflow-wrap:anywhere]">{e.file}</td>
                  <td className="px-3 py-2 text-muted">{outName(e.output)} · {e.w}×{e.h}</td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted">{e.bytes ? `${(e.bytes / 1024).toFixed(0)} KB` : '–'}</td>
                  <td className="px-3 py-2 text-xs text-faint [overflow-wrap:anywhere]">{e.saved ?? 'download only'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="text-sm text-muted">Nothing exported yet.</p>}
      </section>
    </>
  );
}

// ---------- preview ----------
function PreviewModal({ variation: v, images, title, onClose, onTitle }) {
  const [tab, setTab] = useState('pair');
  const [t, setT] = useState(title ?? '');
  const vertical = v.doc.h > v.doc.w;
  return (
    <Modal wide title="Preview" eyebrow={outName(v.output)} onClose={onClose}>
      <Tabs label="Preview" value={tab} onChange={setTab} tabs={[['pair', 'With the title'], ['small', 'Small sizes'], ['cvd', 'Colour vision'], ['full', 'Full size']]} />
      <div className="pt-4">
        {tab === 'pair' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-2">
              <Labelled label="Video title" className="min-w-0 grow" hint={`${t.length} characters · feeds show about 70`}>{(id) => <input id={id} className={inputCls} value={t} onChange={(e) => setT(e.target.value)} />}</Labelled>
              {onTitle && t !== title && <button type="button" className={btn.small} onClick={() => onTitle(t)}>Use as the video title</button>}
            </div>
            <p className="text-xs text-faint">Generic feed layouts (not any platform's interface) to judge the title and the thumbnail as one pair. The duration badge is a placeholder.</p>
            <div className={`grid gap-4 ${vertical ? 'grid-cols-2 sm:grid-cols-4' : 'sm:grid-cols-2'}`}>
              {[['Phone · light', false, 'phone'], ['Phone · dark', true, 'phone'], ['Desktop · light', false, 'desk'], ['Desktop · dark', true, 'desk']].map(([name, dark, kind]) => (
                <figure key={name} className={`rounded-xl p-3 ${dark ? 'bg-abyss' : 'border border-line bg-white'}`}>
                  <figcaption className={`label-mono mb-2 ${dark ? 'text-paper/70' : 'text-faint'}`}>{name}</figcaption>
                  <div className={kind === 'desk' && !vertical ? 'max-w-[15rem]' : ''}>
                    <div className="relative"><DocCanvas doc={v.doc} images={images} max={kind === 'desk' ? 240 : 420} label={`${name} preview`} fill={vertical} /><span className="absolute bottom-1.5 right-1.5 rounded bg-ink/85 px-1 font-mono text-[0.625rem] text-paper">10:00</span></div>
                    <div className="mt-2 flex gap-2">
                      <span aria-hidden="true" className="h-7 w-7 shrink-0 rounded-full bg-navy" />
                      <div className="min-w-0"><p className={`line-clamp-2 text-sm font-semibold ${dark ? 'text-paper' : 'text-ink'}`}>{t || 'Video title'}</p><p className={`text-xs ${dark ? 'text-paper/70' : 'text-faint'}`}>Your channel</p></div>
                    </div>
                  </div>
                </figure>
              ))}
            </div>
          </div>
        )}
        {tab === 'small' && (
          <div className="flex flex-wrap items-end gap-6">
            {(vertical ? [90, 110, 160] : [120, 160, 246]).map((w) => <figure key={w} style={{ width: w }}><DocCanvas doc={v.doc} images={images} max={w} label={`At ${w} px wide`} fill /><figcaption className="mt-1 font-mono text-[0.6875rem] text-faint">{w} px</figcaption></figure>)}
          </div>
        )}
        {tab === 'cvd' && <CvdGrid doc={v.doc} images={images} />}
        {tab === 'full' && <DocCanvas doc={v.doc} images={images} max={1280} label="Full size preview" />}
      </div>
    </Modal>
  );
}

// S-4: the design as seen with each colour-vision deficiency (simulated on this device) and in greyscale.
const CVD_VIEWS = [['normal', 'Typical colour vision'], ['protanopia', 'Protanopia (no red cones, about 1 % of men)'], ['deuteranopia', 'Deuteranopia (no green cones, about 1 % of men)'], ['tritanopia', 'Tritanopia (no blue cones, rare)'], ['greyscale', 'Greyscale']];
function CvdGrid({ doc, images }) {
  const refs = useRef({});
  useEffect(() => {
    let off = false;
    Promise.all([import('../studio/cvd.js'), ensureFonts(doc)]).then(([{ simulateCanvas }]) => {
      if (off) return;
      const base = drawDoc(document.createElement('canvas'), doc, images, { scale: 480 / doc.w });
      for (const [k] of CVD_VIEWS) { const c = refs.current[k]; if (!c) continue; const src = k === 'normal' ? base : simulateCanvas(base, k); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); }
    });
    return () => { off = true; };
  }, [doc, images]);
  return (
    <div>
      <p className="mb-3 text-xs text-faint">Simulations (Machado 2009). Check that the headline, the accent words and the subject stay distinct in every view.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CVD_VIEWS.map(([k, n]) => <figure key={k}><canvas ref={(c) => { refs.current[k] = c; }} role="img" aria-label={`Design as seen with ${n}`} className="w-full rounded-lg bg-abyss" style={{ aspectRatio: `${doc.w} / ${doc.h}` }} /><figcaption className="mt-1 text-xs text-muted">{n}</figcaption></figure>)}
      </div>
    </div>
  );
}

// ---------- S-8 export packs + video link ----------
function PackExport({ project, change, images, store, variation: v }) {
  const packs = SPEC.packs ?? [];
  const [packId, setPackId] = useState(packs[0]?.id ?? '');
  const [link, setLink] = useState(true);
  const [busy, setBusy] = useState(null);
  const pack = packs.find((x) => x.id === packId);
  const canLink = store.kind === 'files' && !!project.slug && !!project.video;
  // For each output: the project's own design for it (same style and concept, so your edits count), else a reframe.
  const source = (o) => {
    if (o === v.output) return { doc: v.doc, how: 'this design' };
    const own = project.variations.find((x) => x.output === o && x.style === v.style && x.concept === v.concept);
    if (own) return { doc: own.doc, how: 'its own design' };
    return { doc: reframe(v.doc, findOutput(o).output, project.assets), how: 'reframed' };
  };
  const run = async () => {
    setBusy('Rendering…');
    try {
      await loadFonts();
      const base = safeName(project.video ?? project.slug ?? 'thumbnail').toLowerCase();
      const files = []; const entries = [];
      for (const o of pack.outputs) {
        const f = findOutput(o); if (!f) continue;
        const { doc } = source(o); const fmt = f.output.formats[0];
        const r = await encode(doc, images, { format: fmt, quality: 0.92, w: f.output.w, h: f.output.h, maxBytes: f.output.max_bytes });
        const name = `${base}-${o}.${fmt}`;
        files.push({ name, data: r.blob, o, fmt });
        entries.push({ at: new Date().toISOString(), file: name, variation: v.id, output: o, format: fmt, w: f.output.w, h: f.output.h, bytes: r.blob.size, pack: pack.id, saved: null });
        const alt = altFor(doc, project, o, o === v.output ? v.id : null);
        if (alt) files.push({ name: `${base}-${o}.alt.txt`, data: alt });
      }
      const zipName = `${base}-${pack.id}-pack.zip`;
      saveBlob(await zip(files.map(({ name, data }) => ({ name, data }))), zipName);
      if (link && canLink) {
        setBusy('Saving in media/thumbnails/…');
        let main = null;
        for (const fl of files.filter((x) => x.o)) {
          const res = await fetch(`./api/studio/${project.slug}/media`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ file: fl.name, dataUrl: await blobToDataUrl(fl.data) }) }).then((x) => x.json());
          if (!res.ok) throw new Error(res.error);
          const e = entries.find((x) => x.file === fl.name); if (e) e.saved = res.path;
          if (!main || fl.o === 'youtube-video') main = res.path;
        }
        await updateVideo(project.video, { thumbnail: main });
        toast(`${pack.name}: ${entries.length} files saved in media/thumbnails/; the video record now points to ${main}.`);
      } else toast(`${zipName}: ${entries.length} images${files.length > entries.length ? ' with alt text' : ''}.`);
      change((p) => ({ ...p, exports: [...entries, ...(p.exports ?? [])].slice(0, 200), ...(link && canLink ? { linkedThumbnail: entries.find((e) => e.output === 'youtube-video')?.saved ?? entries[0]?.saved } : {}) }));
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(null); }
  };
  if (!packs.length) return null;
  return (
    <section aria-labelledby="pack-h" className="mt-8 rounded-2xl border border-line bg-white p-5 shadow-card">
      <h2 id="pack-h" className="font-display text-section font-[650] text-ink">Export a pack</h2>
      <p className="mt-1 text-sm text-muted">This design at every size a pack needs. Where the project already has a design for a size (same style and concept), your edited version is used; otherwise it is reframed.</p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <Labelled label="Pack" className="min-w-0 grow sm:max-w-xs">{(id) => <select id={id} className={inputCls} value={packId} onChange={(e) => setPackId(e.target.value)}>{packs.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}</Labelled>
        <button type="button" className={btn.primary} disabled={!!busy || !pack} onClick={run}>{busy ?? 'Export pack (zip)'}</button>
      </div>
      {pack && <>
        <p className="mt-2 text-xs text-faint">{pack.note}</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {pack.outputs.map((o) => { const f = findOutput(o); const s = source(o); return f && (
            <li key={o} className="rounded-lg border border-line p-2"><DocCanvas doc={s.doc} images={images} max={200} label={`${outName(o)}, ${s.how}`} /><p className="mt-1 truncate text-xs font-semibold text-ink">{outName(o)}</p><p className="text-[0.6875rem] text-faint">{f.output.w}×{f.output.h} · {s.how}</p></li>); })}
        </ul>
      </>}
      {canLink
        ? <Toggle label="Save the files in media/thumbnails/ and link the video record to them" hint={`Writes the thumbnail field of records/videos/${project.video}.md${project.linkedThumbnail ? ` (now ${project.linkedThumbnail})` : ''}.`} checked={link} onChange={setLink} />
        : <p className="mt-3 text-xs text-faint">{project.video ? 'Linking to the video record needs the dev server (npm run dev).' : 'Start a project from a video idea to link its thumbnail to the video record.'}</p>}
    </section>
  );
}

// S-12 alt text for a design: the one you edited for that design, else written from its layers.
function altFor(doc, project, output, variation) { const own = variation ? project.variations.find((x) => x.id === variation)?.alt : project.variations.find((x) => x.output === output && x.doc === doc)?.alt; return own || altText(doc, { title: project.brief.title, assets: project.assets }); }

// ---------- S-11 publish log and real audience results (typed in by hand; no API) ----------
const latestCtr = (project, vid) => (project.results ?? []).filter((r) => r.variation === vid && r.ctr != null).sort((a, b) => String(b.to).localeCompare(String(a.to)))[0] ?? null;
function PublishLog({ project, change }) {
  const today = new Date().toISOString().slice(0, 10);
  const vs = project.variations;
  const [ev, setEv] = useState({ event: 'published', date: today, variation: project.selected ?? vs[0]?.id, note: '' });
  const [rs, setRs] = useState({ variation: project.selected ?? vs[0]?.id, from: today, to: today, impressions: '', ctr: '', views: '', note: '' });
  const vname = (id) => { const v = vs.find((x) => x.id === id); return v ? `${v.name} · ${outName(v.output)}` : 'deleted design'; };
  const addEvent = () => { change((p) => ({ ...p, publishLog: [{ id: uid('e').replace(/[^a-z0-9-]/g, ''), ...ev, note: ev.note.trim() }, ...(p.publishLog ?? [])].slice(0, 200) })); setEv({ ...ev, note: '' }); toast('Added to the publish log.'); };
  const num = (x, max) => { if (x === '' || x == null) return null; const n = Number(x); return Number.isFinite(n) && n >= 0 && (!max || n <= max) ? n : NaN; };
  const addResult = () => {
    const r = { impressions: num(rs.impressions), ctr: num(rs.ctr, 100), views: num(rs.views) };
    if ([r.impressions, r.ctr, r.views].some((x) => Number.isNaN(x))) { toast('Numbers must be 0 or more; CTR between 0 and 100.', 'error'); return; }
    if (rs.from > rs.to) { toast('The period must start before it ends.', 'error'); return; }
    change((p) => ({ ...p, results: [{ id: uid('r').replace(/[^a-z0-9-]/g, ''), variation: rs.variation, from: rs.from, to: rs.to, ...r, note: rs.note.trim() }, ...(p.results ?? [])].slice(0, 200) }));
    setRs({ ...rs, impressions: '', ctr: '', views: '', note: '' }); toast('Results saved (audience data, kept apart from the design scores).');
  };
  const del = (key, id) => change((p) => ({ ...p, [key]: (p[key] ?? []).filter((x) => x.id !== id) }));
  const sel = (val, on, id) => <select id={id} className={inputCls} value={val} onChange={(e) => on(e.target.value)}>{vs.map((v) => <option key={v.id} value={v.id}>{v.name} · {outName(v.output)}</option>)}</select>;
  return (
    <section aria-labelledby="pub-h" className="mt-8 rounded-2xl border border-line bg-white p-5 shadow-card">
      <h2 id="pub-h" className="font-display text-section font-[650] text-ink">Publish log and audience results</h2>
      <p className="mt-1 text-sm text-muted">Which design went live and when, and the real numbers you read in YouTube Studio (or any platform's analytics). Typed by hand: the Studio connects to no platform. Audience results are shown next to the design scores but never mixed into them.</p>
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <h3 className="label-mono mb-2 text-faint">Log an event</h3>
          <div className="grid grid-cols-2 gap-2">
            <Labelled label="Event">{(id) => <select id={id} className={inputCls} value={ev.event} onChange={(e) => setEv({ ...ev, event: e.target.value })}><option value="published">Published with</option><option value="swapped">Swapped to</option><option value="removed">Taken down</option></select>}</Labelled>
            <Labelled label="Date">{(id) => <input id={id} type="date" className={inputCls} value={ev.date} onChange={(e) => setEv({ ...ev, date: e.target.value })} />}</Labelled>
            <Labelled label="Design" className="col-span-2">{(id) => sel(ev.variation, (x) => setEv({ ...ev, variation: x }), id)}</Labelled>
            <Labelled label="Note" className="col-span-2">{(id) => <input id={id} className={inputCls} value={ev.note} placeholder="optional" onChange={(e) => setEv({ ...ev, note: e.target.value })} />}</Labelled>
          </div>
          <button type="button" className={`${btn.quiet} mt-2`} onClick={addEvent} disabled={!vs.length}>Add to the log</button>
          {(project.publishLog ?? []).length > 0 && (
            <ol className="mt-3 divide-y divide-line rounded-xl border border-line text-sm">
              {project.publishLog.map((e) => <li key={e.id} className="flex items-start justify-between gap-2 px-3 py-2"><span><b className="font-semibold text-ink">{fmtDate(e.date)}</b> · {{ published: 'Published with', swapped: 'Swapped to', removed: 'Taken down' }[e.event]} {vname(e.variation)}{e.note ? <span className="block text-xs text-faint">{e.note}</span> : null}</span><button type="button" className={btn.danger} onClick={() => del('publishLog', e.id)}>Remove<span className="sr-only"> event of {fmtDate(e.date)}</span></button></li>)}
            </ol>
          )}
        </div>
        <div className="min-w-0">
          <h3 className="label-mono mb-2 text-faint">Audience results (you enter them)</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Labelled label="Design" className="col-span-2 sm:col-span-3">{(id) => sel(rs.variation, (x) => setRs({ ...rs, variation: x }), id)}</Labelled>
            <Labelled label="From">{(id) => <input id={id} type="date" className={inputCls} value={rs.from} onChange={(e) => setRs({ ...rs, from: e.target.value })} />}</Labelled>
            <Labelled label="To">{(id) => <input id={id} type="date" className={inputCls} value={rs.to} onChange={(e) => setRs({ ...rs, to: e.target.value })} />}</Labelled>
            <Labelled label="CTR %">{(id) => <input id={id} type="number" min={0} max={100} step={0.1} inputMode="decimal" className={inputCls} value={rs.ctr} onChange={(e) => setRs({ ...rs, ctr: e.target.value })} />}</Labelled>
            <Labelled label="Impressions">{(id) => <input id={id} type="number" min={0} inputMode="numeric" className={inputCls} value={rs.impressions} onChange={(e) => setRs({ ...rs, impressions: e.target.value })} />}</Labelled>
            <Labelled label="Views">{(id) => <input id={id} type="number" min={0} inputMode="numeric" className={inputCls} value={rs.views} onChange={(e) => setRs({ ...rs, views: e.target.value })} />}</Labelled>
            <Labelled label="Note">{(id) => <input id={id} className={inputCls} value={rs.note} placeholder="optional" onChange={(e) => setRs({ ...rs, note: e.target.value })} />}</Labelled>
          </div>
          <button type="button" className={`${btn.quiet} mt-2`} onClick={addResult} disabled={!vs.length || (rs.ctr === '' && rs.impressions === '' && rs.views === '')}>Save results</button>
          {(project.results ?? []).length > 0 && (
            <div tabIndex={0} role="region" aria-label="Audience results, scrolls sideways" className="scroll-quiet relative mt-3 overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[30rem] text-left text-sm">
                <thead className="label-mono text-faint"><tr className="border-b border-line">{['Design', 'Period', 'CTR', 'Impr.', 'Views', ''].map((h) => <th key={h} scope="col" className="px-3 py-2 font-normal">{h}</th>)}</tr></thead>
                <tbody>{project.results.map((r) => <tr key={r.id} className="border-b border-line last:border-0"><td className="px-3 py-2">{vname(r.variation)}</td><td className="whitespace-nowrap px-3 py-2 text-muted">{fmtDate(r.from, { day: 'numeric', month: 'short' })}–{fmtDate(r.to, { day: 'numeric', month: 'short' })}</td><td className="px-3 py-2 tabular-nums">{r.ctr ?? '–'}{r.ctr != null ? ' %' : ''}</td><td className="px-3 py-2 tabular-nums">{r.impressions ?? '–'}</td><td className="px-3 py-2 tabular-nums">{r.views ?? '–'}</td><td className="px-3 py-2"><button type="button" className={btn.danger} onClick={() => del('results', r.id)}>Remove<span className="sr-only"> result</span></button></td></tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// ---------- S-12 alt text ----------
function AltText({ project, change, variation: v }) {
  const auto = altText(v.doc, { title: project.brief.title, assets: project.assets });
  const value = v.alt ?? auto;
  const set = (alt) => change((p) => ({ ...p, variations: p.variations.map((x) => (x.id === v.id ? { ...x, alt } : x)) }));
  return (
    <section aria-labelledby="alt-h" className="mt-8 rounded-2xl border border-line bg-white p-5 shadow-card">
      <h2 id="alt-h" className="font-display text-section font-[650] text-ink">Alt text</h2>
      <p className="mt-1 text-sm text-muted">A description of this design for people who can't see it: written by rules from its layers, edit it as you like. Paste it where a platform accepts alt text; packs include it as a .alt.txt file.</p>
      <Labelled label="Alt text for this design" className="mt-3" hint={`${value.length} characters${v.alt != null ? ' · edited' : ' · written from the design'}`}>{(id) => <textarea id={id} rows={4} className={inputCls} value={value} onChange={(e) => set(e.target.value)} />}</Labelled>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button type="button" className={btn.small} onClick={() => navigator.clipboard?.writeText(value).then(() => toast('Alt text copied.'), () => toast('Copy failed: select the text and copy it.', 'error'))}>Copy</button>
        {v.alt != null && <button type="button" className={btn.small} onClick={() => set(null)}>Write it again from the design</button>}
      </div>
    </section>
  );
}
