// Thumbnail editor. One document (render.js) is drawn on a canvas; everything here edits that document.
// Every change goes through setDoc(next, commit, before): commit = false while dragging or sliding, true when the
// change is final (that is what undo/redo steps through).
//
// Workspace: context bar (actions for what is selected, zoom, guides, live score) · tools · canvas · panels.
// Canvas: click / Shift+click to select, drag to move (smart guides snap to the canvas, the margins and other layers),
// 8 handles to resize, a rotation handle, double-click text to edit it in place, Ctrl+wheel to zoom, drop or paste
// an image to add it.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  drawDoc, bounds, uid, clone, textLayout, fitSize, FONTS, FONT_LIST, fontOf, realWeight, ensureFonts, DEFAULT_ADJUST, LOOKS, BLENDS,
  focusOnFace, facesInDoc, clearFaces, imageBoxToDoc,
} from './render.js';
import { Num, Slider, Swatches, Toggle, Tabs, Labelled, inputCls, btn, readImageFile } from './controls.jsx';
import Modal from '../components/Modal.jsx';
import { applyKit } from './kits.js';
import { docSaliency, heatCanvas } from './saliency.js';
import { toast } from '../components/Toaster.jsx';

export const KIND_NAME = { text: 'Text', image: 'Image', shape: 'Shape', gradient: 'Gradient overlay', code: 'Code panel', screen: 'Screen', mark: 'Radar mark' };
const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3, 4];
// Letter spacing that suits a face: condensed and impact faces are already tight, so they get none; others keep yours.
const trackingFor = (id, current = 0) => (['Impact', 'Condensed'].includes(fontOf(id).cat) ? 0 : id === 'mono' ? Math.max(current, 0) : current);
let clipboard = null; // copied layers (module-wide, so copy in one design and paste in another works)

const union = (bs) => { const x = Math.min(...bs.map((b) => b.x)); const y = Math.min(...bs.map((b) => b.y)); return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y }; };

export default function Editor({ doc, setDoc, undo, redo, canUndo, canRedo, images, assets, addAsset, output, sel, setSel, wide, vision, score, onEvaluate, focus, setFocus, grabFrame, kits, versions, templates }) {
  const [tab, setTab] = useState('props');
  const [mobileTab, setMobileTab] = useState('props');
  const [guides, setGuides] = useState(true);
  const [small, setSmall] = useState(false);
  const [heat, setHeat] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [help, setHelp] = useState(false);
  const ids = (sel ?? []).filter((id) => doc.layers.some((l) => l.id === id));
  const layer = ids.length === 1 ? doc.layers.find((l) => l.id === ids[0]) : null;
  const selected = doc.layers.filter((l) => ids.includes(l.id));

  const update = (patch, commit = true) => { if (!layer) return; const d = clone(doc); Object.assign(d.layers.find((l) => l.id === layer.id), patch); setDoc(d, commit); };
  const updateDoc = (patch, commit = true) => setDoc({ ...clone(doc), ...patch }, commit);
  const add = (l) => { const d = clone(doc); const n = { id: uid(), opacity: 1, visible: true, ...l }; d.layers.push(n); setDoc(d); setSel([n.id]); };
  const remove = () => { const del = selected.filter((l) => !l.locked).map((l) => l.id); if (!del.length) return; setDoc({ ...clone(doc), layers: doc.layers.filter((l) => !del.includes(l.id)) }); setSel([]); };
  const paste = (list, offset = true) => {
    const d = clone(doc); const made = list.map((l) => ({ ...clone(l), id: uid(), x: l.x + (offset ? doc.w * 0.02 : 0), y: l.y + (offset ? doc.w * 0.02 : 0) }));
    d.layers.push(...made); setDoc(d); setSel(made.map((l) => l.id));
  };
  const duplicate = () => selected.length && paste(selected.map((l) => ({ ...l, name: `${l.name} copy` })));
  const move = (dir) => {
    if (!layer) return;
    const d = clone(doc); const i = d.layers.findIndex((l) => l.id === layer.id);
    const j = dir === 'front' ? d.layers.length - 1 : dir === 'back' ? 0 : i + (dir === 'up' ? 1 : -1);
    if (j < 0 || j >= d.layers.length || j === i) return;
    const [x] = d.layers.splice(i, 1); d.layers.splice(j, 0, x); setDoc(d);
  };
  // Align to the canvas (one layer) or to the selection (several); distribute needs three or more.
  const align = (how) => {
    const d = clone(doc); const ls = d.layers.filter((l) => ids.includes(l.id) && !l.locked);
    if (!ls.length) return;
    const ref = ls.length === 1 ? { x: 0, y: 0, w: d.w, h: d.h } : union(ls.map(bounds));
    for (const l of ls) {
      const b = bounds(l);
      if (how === 'left') l.x += ref.x - b.x; if (how === 'right') l.x += ref.x + ref.w - (b.x + b.w); if (how === 'center') l.x += ref.x + ref.w / 2 - (b.x + b.w / 2);
      if (how === 'top') l.y += ref.y - b.y; if (how === 'bottom') l.y += ref.y + ref.h - (b.y + b.h); if (how === 'middle') l.y += ref.y + ref.h / 2 - (b.y + b.h / 2);
    }
    setDoc(d);
  };
  const distribute = (axis) => {
    const d = clone(doc); const ls = d.layers.filter((l) => ids.includes(l.id) && !l.locked).map((l) => ({ l, b: bounds(l) }));
    if (ls.length < 3) return;
    const P = axis === 'x' ? ['x', 'w'] : ['y', 'h'];
    ls.sort((a, b) => a.b[P[0]] - b.b[P[0]]);
    const total = ls.reduce((s, o) => s + o.b[P[1]], 0);
    const span = ls.at(-1).b[P[0]] + ls.at(-1).b[P[1]] - ls[0].b[P[0]];
    const gap = (span - total) / (ls.length - 1);
    let at = ls[0].b[P[0]];
    for (const o of ls) { o.l[P[0]] += at - o.b[P[0]]; at += o.b[P[1]] + gap; }
    setDoc(d);
  };
  const addImageFile = async (f, at) => {
    try {
      const id = await addAsset(f); const a = await readImageFile(f, 2560);
      const s = Math.min((doc.w * 0.5) / a.w, (doc.h * 0.6) / a.h);
      const w = a.w * s; const h = a.h * s;
      add({ kind: 'image', name: f.name.replace(/\.\w+$/, '').slice(0, 30) || 'Image', asset: id, x: (at?.x ?? doc.w / 2) - w / 2, y: (at?.y ?? doc.h / 2) - h / 2, w, h, fit: 'cover', radius: 0, adjust: { brightness: 100, contrast: 100, saturate: 100, blur: 0 } });
    } catch (err) { toast(err.message, 'error'); }
  };

  // Keyboard (only while focus is inside the editor, never while typing in a field).
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target;
      if (t.closest?.('input, textarea, select, [contenteditable]')) return;
      const mod = e.ctrlKey || e.metaKey; const k = e.key.toLowerCase();
      if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && k === 'y') { e.preventDefault(); redo(); return; }
      if (!t.closest?.('[data-editor]') && t !== document.body) return;
      if (e.key === '?') { setHelp(true); return; }
      if (e.key === 'Escape' && focus && !ids.length) { setFocus(false); return; }
      if (mod && k === 'a') { e.preventDefault(); setSel(doc.layers.filter((l) => l.visible !== false && !l.locked).map((l) => l.id)); return; }
      if (mod && (k === '=' || k === '+')) { e.preventDefault(); setZoom((z) => ZOOMS.find((x) => x > z) ?? z); return; }
      if (mod && k === '-') { e.preventDefault(); setZoom((z) => [...ZOOMS].reverse().find((x) => x < z) ?? z); return; }
      if (mod && k === '0') { e.preventDefault(); setZoom(1); return; }
      if (!selected.length) return;
      if (mod && k === 'd') { e.preventDefault(); duplicate(); return; }
      if (mod && k === 'c') { clipboard = clone(selected); toast(`Copied ${selected.length} layer${selected.length === 1 ? '' : 's'}`); return; }
      if (mod && k === 'x') { clipboard = clone(selected); remove(); return; }
      if (e.key === 'Escape') { setSel([]); return; }
      if (e.key === '[') { move(e.shiftKey ? 'back' : 'down'); return; }
      if (e.key === ']') { move(e.shiftKey ? 'front' : 'up'); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); remove(); return; }
      const step = (e.shiftKey ? 10 : 1) * Math.max(1, Math.round(doc.w / 640));
      const dxy = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (dxy) { e.preventDefault(); const d = clone(doc); for (const l of d.layers) if (ids.includes(l.id) && !l.locked) { l.x += dxy[0]; l.y += dxy[1]; } setDoc(d); }
    };
    // Paste: an image from the clipboard becomes an image layer; otherwise copied layers are pasted.
    const onPaste = (e) => {
      if (e.target.closest?.('input, textarea, [contenteditable]')) return;
      if (!e.target.closest?.('[data-editor]') && e.target !== document.body) return;
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) { e.preventDefault(); addImageFile(file); return; }
      if (clipboard?.length) { e.preventDefault(); paste(clipboard); }
    };
    window.addEventListener('keydown', onKey); window.addEventListener('paste', onPaste);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('paste', onPaste); };
  });

  const tools = <Tools doc={doc} add={add} assets={assets} addImageFile={addImageFile} addAsset={addAsset} updateDoc={updateDoc} grabFrame={grabFrame} />;
  const props = layer
    ? <Properties layer={layer} update={update} assets={assets} addAsset={addAsset} doc={doc} setDoc={setDoc} vision={vision} />
    : selected.length > 1 ? <MultiPanel n={selected.length} align={align} distribute={distribute} />
      : <DocSettings doc={doc} updateDoc={updateDoc} assets={assets} kits={kits} setDoc={setDoc} templates={templates} output={output} />;
  const layersPanel = <Layers doc={doc} ids={ids} setSel={setSel} setDoc={setDoc} />;
  const adjust = <Adjust doc={doc} updateDoc={updateDoc} images={images} />;
  const versionsPanel = versions ? <Versions versions={versions} doc={doc} images={images} /> : null;
  // S-9 command bar: every action as a typed command (what's offered follows the selection).
  const [cmdOpen, setCmdOpen] = useState(false);
  const runAsync = (fn) => () => fn().catch((e) => toast(e.message, 'error'));
  const imgA = layer?.kind === 'image' ? assets?.[layer.asset] : null;
  const commands = [
    ...toolGroups(doc, add).flatMap(([g, items]) => items.map(([n, fn]) => [`Add ${n.toLowerCase()}`, `Add · ${g}`, fn])),
    ...(grabFrame ? [['Add a frame from a video…', 'Add · Images', async () => { const r = await grabFrame([['layer', 'Add as an image'], ['background', 'Use as background']]); if (!r) return; if (r.mode === 'background') updateDoc({ bgImage: { asset: r.id, blur: 4, dim: 0.35 } }); else { const s = Math.min((doc.w * 0.6) / r.a.w, (doc.h * 0.7) / r.a.h); add({ kind: 'image', name: 'Video frame', asset: r.id, x: (doc.w - r.a.w * s) / 2, y: (doc.h - r.a.h * s) / 2, w: r.a.w * s, h: r.a.h * s, fit: 'cover', radius: 0, adjust: { brightness: 100, contrast: 100, saturate: 100, blur: 0 } }); } }]] : []),
    ...(layer?.kind === 'text' ? [
      ...FONT_LIST.map((f) => [`Font: ${f.label}`, `Text · ${f.cat}`, () => update({ font: f.id, weight: realWeight(f.id, layer.weight ?? 700), tracking: trackingFor(f.id, layer.tracking) })]),
      [layer.upper ? 'Normal case' : 'Upper case', 'Text', () => update({ upper: !layer.upper })],
      ['Fit text to box', 'Text', () => update({ size: fitSize(layer.text, layer.w, 3, doc.w * 0.2, 6, layer) })],
      ...['left', 'center', 'right'].map((a) => [`Align text ${a === 'center' ? 'centre' : a}`, 'Text', () => update({ align: a })]),
      [layer.hollow ? 'Solid text' : 'Hollow text (outline only)', 'Text', () => update({ hollow: !layer.hollow, outline: layer.outline?.width ? layer.outline : { width: layer.size * 0.035, color: layer.color } })],
      [layer.shadow ? 'Remove text shadow' : 'Add text shadow', 'Text', () => update({ shadow: layer.shadow ? null : { color: 'rgba(10,20,56,.6)', blur: layer.size * 0.2, y: layer.size * 0.05 } })],
      ['Edit the text on the canvas', 'Text', () => toast('Double-click the text on the canvas to type.')],
    ] : []),
    ...(layer?.kind === 'image' && vision ? [
      ...(!imgA?.cutoutOf ? [['Remove background', 'Image · on this device', runAsync(async () => { const id = await vision.cutout(layer.asset); if (id) update({ asset: id, sourceAsset: layer.asset, name: `${layer.name} (cut out)` }); })]] : [['Restore background', 'Image', () => update({ asset: imgA.cutoutOf, sourceAsset: null })]]),
      ['Upscale with AI', 'Image · on this device', runAsync(async () => { const id = await vision.upscale(layer.asset); if (id) update({ asset: id }); })],
      ...(imgA?.faces?.length ? [['Frame the face', 'Image', () => update(focusOnFace(layer, imgA.w, imgA.h, imgA.faces[0]))]] : []),
      ...Object.entries(LOOKS).map(([id, x]) => [`Look: ${x.name}`, 'Image', () => update({ look: id === 'natural' ? null : id })]),
      [layer.shadow ? 'Remove drop shadow' : 'Add drop shadow', 'Image', () => update({ shadow: layer.shadow ? null : { color: 'rgba(10,20,56,.55)', blur: layer.w * 0.05, y: layer.w * 0.015 } })],
      [layer.sticker ? 'Remove sticker outline' : 'Add sticker outline', 'Image', () => update({ sticker: layer.sticker ? null : { width: doc.w * 0.006, color: '#F9FAFB' } })],
      ['Mirror', 'Image', () => update({ flip: !layer.flip })],
    ] : []),
    ...(selected.length > 1 ? [['left', 'Align left'], ['center', 'Align centres'], ['right', 'Align right'], ['top', 'Align tops'], ['middle', 'Align middles'], ['bottom', 'Align bottoms']].map(([h, n]) => [n, 'Arrange', () => align(h)]) : []),
    ...(selected.length > 2 ? [['Space evenly across', 'Arrange', () => distribute('x')], ['Space evenly down', 'Arrange', () => distribute('y')]] : []),
    ...(selected.length ? [['Duplicate', 'Edit', duplicate], ['Delete', 'Edit', remove], ['Copy', 'Edit', () => { clipboard = clone(selected); }]] : []),
    ...(layer ? [['Bring forward', 'Arrange', () => move('up')], ['Send backward', 'Arrange', () => move('down')], ['Bring to front', 'Arrange', () => move('front')], ['Send to back', 'Arrange', () => move('back')], ...(['left', 'center', 'right', 'top', 'middle', 'bottom'].map((h) => [`Align to canvas: ${h === 'center' ? 'centre' : h}`, 'Arrange', () => align(h)]))] : []),
    ...(clipboard?.length ? [['Paste', 'Edit', () => paste(clipboard)]] : []),
    ['Select all', 'Edit', () => setSel(doc.layers.filter((l) => l.visible !== false && !l.locked).map((l) => l.id))], ['Undo', 'Edit', undo], ['Redo', 'Edit', redo],
    ['Zoom in', 'View', () => setZoom((z) => ZOOMS.find((x) => x > z) ?? z)], ['Zoom out', 'View', () => setZoom((z) => [...ZOOMS].reverse().find((x) => x < z) ?? z)], ['Zoom to fit', 'View', () => setZoom(1)],
    [guides ? 'Hide guides' : 'Show guides', 'View', () => setGuides(!guides)], [heat ? 'Hide the attention map' : 'Show the attention map', 'View', () => setHeat(!heat)], [small ? 'Hide small view' : 'Show small view', 'View', () => setSmall(!small)],
    [focus ? 'Exit focus mode' : 'Focus mode', 'View', () => setFocus(!focus)],
    ...(versions ? [['Save a version', 'Versions', () => { versions.save(''); toast('Version saved.'); }]] : []),
    ...(onEvaluate ? [['Evaluate this design', 'Studio', onEvaluate]] : []),
    ['Keyboard shortcuts', 'Help', () => setHelp(true)],
  ];
  // Ctrl/Cmd+K (or /) inside the editor opens the command bar. Capture phase, so the site-wide search (also Ctrl+K)
  // does not open on top of it while you are editing.
  useEffect(() => {
    const onKey = (e) => {
      const inEditor = e.target.closest?.('[data-editor]') || focus;
      if (!inEditor || cmdOpen) return;
      const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing)) { e.preventDefault(); e.stopPropagation(); setCmdOpen(true); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [focus, cmdOpen]);

  const panelName = layer ? KIND_NAME[layer.kind] : selected.length > 1 ? `${selected.length} selected` : 'Canvas';

  return (
    <div data-editor className="min-w-0">
      <ContextBar {...{ setCmdOpen, doc, layer, selected, update, setDoc, undo, redo, canUndo, canRedo, duplicate, move, remove, align, distribute, zoom, setZoom, guides, setGuides, small, setSmall, heat, setHeat, score, onEvaluate, focus, setFocus, setHelp, vision, assets }} />
      <div className={wide ? 'mt-3 grid grid-cols-[12rem_minmax(0,1fr)_18.5rem] gap-3' : 'mt-3 space-y-3'}>
        {wide && <aside aria-label="Add to the thumbnail" className={`min-w-0 overflow-y-auto rounded-2xl border border-line bg-white p-3 shadow-card ${focus ? 'max-h-[calc(100vh-8rem)]' : 'max-h-[78vh]'}`}>{tools}</aside>}
        <div className="min-w-0">
          <Stage doc={doc} setDoc={setDoc} images={images} ids={ids} setSel={setSel} output={output} guides={guides} assets={assets} zoom={zoom} setZoom={setZoom} addImageFile={addImageFile} focus={focus} heat={heat} />
          {small && <SmallPreview doc={doc} images={images} />}
          <p className="mt-2 text-xs text-faint">Shift+click to select several · double-click text to type · drop or paste an image · Ctrl+wheel zooms · press <kbd className="rounded border border-line bg-white px-1 font-mono">?</kbd> for all shortcuts.</p>
        </div>
        {wide ? (
          <aside aria-label="Layer settings" className="min-w-0 rounded-2xl border border-line bg-white shadow-card">
            <Tabs label="Panels" value={tab} onChange={setTab} tabs={[['props', panelName], ['layers', `Layers · ${doc.layers.length}`], ['adjust', 'Adjust'], ...(versions ? [['versions', `Versions · ${versions.list.length}`]] : [])]} />
            <div className={`overflow-y-auto p-3 ${focus ? 'max-h-[calc(100vh-10rem)]' : 'max-h-[72vh]'}`}>{tab === 'props' ? props : tab === 'layers' ? layersPanel : tab === 'versions' ? versionsPanel : adjust}</div>
          </aside>
        ) : (
          <section aria-label="Editing panels" className="rounded-2xl border border-line bg-white shadow-card">
            <Tabs label="Panels" value={mobileTab} onChange={setMobileTab} tabs={[['add', 'Add'], ['props', panelName], ['layers', 'Layers'], ['adjust', 'Adjust'], ...(versions ? [['versions', 'Versions']] : [])]} />
            <div className="p-3">{mobileTab === 'add' ? tools : mobileTab === 'props' ? props : mobileTab === 'layers' ? layersPanel : mobileTab === 'versions' ? versionsPanel : adjust}</div>
          </section>
        )}
      </div>
      {help && <Shortcuts onClose={() => setHelp(false)} />}
      {cmdOpen && <CommandBar commands={commands} onClose={() => setCmdOpen(false)} />}
    </div>
  );
}

// ---------- context bar: the actions for what is selected ----------
function ContextBar({ setCmdOpen, doc, layer, selected, update, undo, redo, canUndo, canRedo, duplicate, move, remove, align, distribute, zoom, setZoom, guides, setGuides, small, setSmall, heat, setHeat, score, onEvaluate, focus, setFocus, setHelp, vision, assets }) {
  const sep = <span className="mx-0.5 h-5 w-px shrink-0 bg-line" aria-hidden="true" />;
  const [busy, setBusy] = useState(null);
  const run = async (name, fn) => { setBusy(name); try { await fn(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(null); } };
  const a = layer?.kind === 'image' ? assets?.[layer.asset] : null;
  return (
    <div role="toolbar" aria-label="Editing" className="scroll-quiet flex items-center gap-1.5 overflow-x-auto sm:overflow-visible rounded-2xl border border-line bg-white px-2.5 py-2 shadow-card sm:flex-wrap">
      <button type="button" className={btn.small} onClick={undo} disabled={!canUndo} aria-keyshortcuts="Control+Z">↶ Undo</button>
      <button type="button" className={btn.small} onClick={redo} disabled={!canRedo} aria-keyshortcuts="Control+Shift+Z">↷ Redo</button>
      {sep}
      {layer?.kind === 'text' && <>
        <FontPicker value={layer.font} onChange={(f) => update({ font: f, weight: realWeight(f, layer.weight ?? 700), tracking: trackingFor(f, layer.tracking) })} />
        <label className="flex items-center gap-1 text-xs text-muted"><span className="sr-only">Font size</span>
          <input type="number" min={4} value={Math.round(layer.size)} onChange={(e) => e.target.value && update({ size: Math.max(4, Number(e.target.value)) })} className={`${inputCls.replace('w-full ', '')} w-16 py-1 tabular-nums`} aria-label="Font size in pixels" /> px
        </label>
        <button type="button" className={btn.small} aria-pressed={!!layer.upper} onClick={() => update({ upper: !layer.upper })} title="Upper case">AA</button>
        {['left', 'center', 'right'].map((al) => <button key={al} type="button" className={btn.small} aria-pressed={(layer.align ?? 'left') === al} onClick={() => update({ align: al })}>{al === 'left' ? 'Left' : al === 'center' ? 'Centre' : 'Right'}</button>)}
        <button type="button" className={btn.small} onClick={() => update({ size: fitSize(layer.text, layer.w, 3, doc.w * 0.2, 6, layer) })} title="Largest size that fits the box on up to three lines">Fit to box</button>
      </>}
      {layer?.kind === 'image' && vision && <>
        {!a?.cutoutOf
          ? <button type="button" className={btn.small} disabled={!!busy} onClick={() => run('cut', async () => { const id = await vision.cutout(layer.asset); if (id) update({ asset: id, sourceAsset: layer.asset, name: `${layer.name} (cut out)` }); })}>{busy === 'cut' ? 'Removing…' : 'Remove background'}</button>
          : <button type="button" className={btn.small} onClick={() => update({ asset: a.cutoutOf, sourceAsset: null, name: String(layer.name).replace(/ \(cut out\)$/, '') })}>Restore background</button>}
        <button type="button" className={btn.small} disabled={!!busy || !a} onClick={() => run('up', async () => { const id = await vision.upscale(layer.asset); if (id) update({ asset: id }); })}>{busy === 'up' ? 'Upscaling…' : 'Upscale'}</button>
        {a?.faces?.length > 0 && <button type="button" className={btn.small} disabled={(layer.fit ?? 'cover') !== 'cover'} onClick={() => update(focusOnFace(layer, a.w, a.h, a.faces[0]))}>Frame the face</button>}
      </>}
      {selected.length > 1 && <>
        {[['left', 'Align left'], ['center', 'Centre'], ['right', 'Align right'], ['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']].map(([h, t]) => <button key={h} type="button" className={btn.small} onClick={() => align(h)}>{t}</button>)}
        <button type="button" className={btn.small} disabled={selected.length < 3} onClick={() => distribute('x')}>Space across</button>
        <button type="button" className={btn.small} disabled={selected.length < 3} onClick={() => distribute('y')}>Space down</button>
      </>}
      {selected.length > 0 && <>
        {sep}
        <button type="button" className={btn.small} onClick={duplicate} aria-keyshortcuts="Control+D">Duplicate</button>
        {layer && <><button type="button" className={btn.small} onClick={() => move('up')} aria-keyshortcuts="]">Forward</button><button type="button" className={btn.small} onClick={() => move('down')} aria-keyshortcuts="[">Backward</button></>}
        <button type="button" className={btn.danger} onClick={remove} disabled={selected.every((l) => l.locked)}>Delete</button>
      </>}
      <span className="ml-auto flex shrink-0 items-center gap-1.5 sm:flex-wrap">
        {score && (
          <button type="button" onClick={onEvaluate} title="Live check (file size is measured in Evaluate)" className={`${btn.small} gap-2`}>
            <span className={`h-2 w-2 rounded-full ${score.fail ? 'bg-critical' : score.warn ? 'bg-electric' : 'bg-ok'}`} aria-hidden="true" />
            <span className="tabular-nums">Score {score.overall}</span>{score.fail ? <span className="text-critical">{score.fail} fail</span> : score.warn ? <span className="text-muted">{score.warn} to improve</span> : null}
          </button>
        )}
        <span className="flex items-center rounded-lg border border-line" role="group" aria-label="Zoom">
          <button type="button" className="grid min-h-7 min-w-7 place-items-center px-2 text-sm font-semibold hover:bg-navy-50 disabled:opacity-40" onClick={() => setZoom((z) => [...ZOOMS].reverse().find((x) => x < z) ?? z)} disabled={zoom <= ZOOMS[0]} aria-label="Zoom out">−</button>
          <button type="button" className="min-w-[3.25rem] px-1 py-1.5 text-xs font-semibold tabular-nums hover:bg-navy-50" onClick={() => setZoom(1)} title="Fit to the window">{zoom === 1 ? 'Fit' : `${Math.round(zoom * 100)} %`}</button>
          <button type="button" className="grid min-h-7 min-w-7 place-items-center px-2 text-sm font-semibold hover:bg-navy-50 disabled:opacity-40" onClick={() => setZoom((z) => ZOOMS.find((x) => x > z) ?? z)} disabled={zoom >= ZOOMS.at(-1)} aria-label="Zoom in">+</button>
        </span>
        <label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} className="h-3.5 w-3.5 accent-navy" /> Guides</label>
        <label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" checked={small} onChange={(e) => setSmall(e.target.checked)} className="h-3.5 w-3.5 accent-navy" /> Small view</label>
        <label className="flex items-center gap-1.5 text-xs text-muted" title="Where eyes are likely to land first (an estimate)"><input type="checkbox" checked={heat} onChange={(e) => setHeat(e.target.checked)} className="h-3.5 w-3.5 accent-navy" /> Attention</label>
        <button type="button" className={btn.small} onClick={() => setFocus(!focus)} aria-pressed={!!focus}>{focus ? 'Exit focus' : 'Focus mode'}</button>
        <button type="button" className={btn.small} onClick={() => setCmdOpen(true)} aria-keyshortcuts="Control+K">Commands</button>
        <button type="button" className={btn.small} onClick={() => setHelp(true)} aria-keyshortcuts="?">Shortcuts</button>
      </span>
    </div>
  );
}

// Font choice with each family shown in its own face, grouped by use.
function FontPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(null);
  const ref = useRef(null);
  const f = fontOf(value);
  // The list is placed with fixed coordinates so a scrolling toolbar or panel never clips it.
  const toggle = (e) => { const r = e.currentTarget.getBoundingClientRect(); const below = window.innerHeight - r.bottom - 12; setAt({ left: Math.max(8, Math.min(r.left, window.innerWidth - 264)), top: below > 220 ? r.bottom + 4 : Math.max(8, r.top - 324), maxHeight: Math.min(320, Math.max(below, r.top - 20)) }); setOpen(!open); };
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('pointerdown', close); ref.current?.addEventListener('keydown', esc);
    ref.current?.querySelector('[aria-pressed="true"]')?.focus();
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  const groups = [...new Set(FONT_LIST.map((x) => x.cat))];
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={toggle} className={`${btn.small} w-40 justify-between`}>
        <span className="truncate text-sm" style={{ fontFamily: FONTS[f.id], fontWeight: realWeight(f.id, 600) }}>{f.label}</span><span aria-hidden="true">▾</span>
        <span className="sr-only">, change the font</span>
      </button>
      {open && (
        <div role="group" aria-label="Fonts" className="fixed z-50 w-64 overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-lift" style={at ?? undefined}>
          {groups.map((g) => (
            <div key={g}>
              <p className="label-mono px-2 pb-1 pt-2 text-faint">{g}</p>
              {FONT_LIST.filter((x) => x.cat === g).map((x) => (
                <button key={x.id} type="button" aria-pressed={x.id === value} onClick={() => { onChange(x.id); setOpen(false); }}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left hover:bg-navy-50 ${x.id === value ? 'bg-navy-50' : ''}`}>
                  <span style={{ fontFamily: FONTS[x.id], fontWeight: realWeight(x.id, 700), fontSize: '1.05rem' }}>{x.label}</span>
                  <span className="font-mono text-[0.625rem] text-faint">{x.w[0] === x.w[1] ? x.w[0] : `${x.w[0]}–${x.w[1]}`}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- canvas ----------
function Stage({ doc, setDoc, images, ids, setSel, output, guides, assets, zoom, setZoom, addImageFile, focus, heat }) {
  const heatRef = useRef(null);
  const scroller = useRef(null);
  const wrap = useRef(null);
  const canvas = useRef(null);
  const [fit, setFit] = useState(600);
  const [drop, setDrop] = useState(false);
  const [editing, setEditing] = useState(null);
  const drag = useRef(null);
  const lastDown = useRef({ t: 0, id: null });
  const [snap, setSnap] = useState(null);

  // "Fit" = the width that fits the column (and, for vertical designs, the screen height).
  useEffect(() => {
    const el = scroller.current; if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => {
      const maxH = window.innerHeight * (focus ? 0.78 : 0.68);
      setFit(Math.max(120, Math.min(e.contentRect.width, (maxH * doc.w) / doc.h)));
    });
    ro.observe(el); return () => ro.disconnect();
  }, [doc.w, doc.h, focus]);
  const width = fit * zoom;
  const k = width / doc.w;
  useEffect(() => {
    let off = false;
    const draw = () => { if (!off && canvas.current) drawDoc(canvas.current, doc, images, { scale: (width * (window.devicePixelRatio || 1)) / doc.w }); };
    const raf = requestAnimationFrame(draw);
    ensureFonts(doc).then(() => requestAnimationFrame(draw)); // redraw once a newly chosen font has arrived
    return () => { off = true; cancelAnimationFrame(raf); };
  }, [doc, images, width]);

  // S-3 attention map over the canvas, recomputed shortly after each change while it is on.
  useEffect(() => {
    if (!heat) return undefined;
    const t = setTimeout(() => { const c = heatRef.current; if (!c) return; const h = heatCanvas(docSaliency(doc, images), Math.round(width), Math.round((width * doc.h) / doc.w)); c.width = h.width; c.height = h.height; c.getContext('2d').drawImage(h, 0, 0); }, 250);
    return () => clearTimeout(t);
  }, [heat, doc, images, width]);

  // Ctrl/Cmd + wheel zooms (passive: false so the page does not zoom instead).
  useEffect(() => {
    const el = scroller.current; if (!el) return undefined;
    const onWheel = (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); setZoom((z) => (e.deltaY < 0 ? ZOOMS.find((x) => x > z) ?? z : [...ZOOMS].reverse().find((x) => x < z) ?? z)); };
    el.addEventListener('wheel', onWheel, { passive: false }); return () => el.removeEventListener('wheel', onWheel);
  }, [setZoom]);

  const point = (e) => { const r = wrap.current.getBoundingClientRect(); return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; };
  const hit = (p) => [...doc.layers].reverse().find((l) => { if (l.visible === false || l.locked) return false; const b = bounds(l); return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; });
  const sel = doc.layers.filter((l) => ids.includes(l.id) && l.visible !== false);
  const single = sel.length === 1 ? sel[0] : null;

  // Smart-guide targets: canvas edges and centre, the margin, and every other visible layer's edges and centre.
  const targets = useMemo(() => {
    const m = doc.w * 0.045;
    const xs = [0, m, doc.w / 2, doc.w - m, doc.w]; const ys = [0, m, doc.h / 2, doc.h - m, doc.h];
    for (const l of doc.layers) { if (ids.includes(l.id) || l.visible === false) continue; const b = bounds(l); xs.push(b.x, b.x + b.w / 2, b.x + b.w); ys.push(b.y, b.y + b.h / 2, b.y + b.h); }
    return { xs, ys };
  }, [doc, ids]);
  const snapTo = (vals, list, t) => { let best = null; for (const v of vals) for (const g of list) { const d = g - v; if (Math.abs(d) <= t && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, g }; } return best; };

  const onDown = (e, handle) => {
    if (e.button !== 0 || editing) return;
    const p = point(e);
    let list = ids;
    if (!handle) {
      const t = hit(p);
      if (!t) { setSel([]); return; }
      // Double-click (detected here: pointer capture would swallow the browser's dblclick) edits the text under the
      // pointer in place, even when a shape or overlay lies on top of it.
      const now = performance.now();
      const tt = [...doc.layers].reverse().find((l) => l.kind === 'text' && l.visible !== false && !l.locked && (() => { const b = bounds(l); return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h; })());
      if (tt && lastDown.current.id === tt.id && now - lastDown.current.t < 400 && !e.shiftKey) { lastDown.current = { t: 0, id: null }; setSel([tt.id]); setEditing({ id: tt.id, before: doc }); e.preventDefault(); return; }
      lastDown.current = { t: now, id: tt?.id ?? null };
      list = e.shiftKey ? (ids.includes(t.id) ? ids.filter((x) => x !== t.id) : [...ids, t.id]) : ids.includes(t.id) ? ids : [t.id];
      setSel(list);
      if (e.shiftKey) return;
    }
    e.preventDefault(); e.stopPropagation();
    wrap.current.setPointerCapture?.(e.pointerId);
    const ls = doc.layers.filter((l) => list.includes(l.id) && !l.locked);
    if (!ls.length) return;
    drag.current = { handle, start: p, ls0: ls.map(clone), b0: union(ls.map(bounds)), doc0: doc, moved: false };
  };
  const onMove = (e) => {
    const d = drag.current; if (!d) return;
    const p = point(e); let dx = p.x - d.start.x; let dy = p.y - d.start.y;
    if (!d.moved && Math.hypot(dx * k, dy * k) < 3) return;
    d.moved = true;
    const next = clone(d.doc0);
    const find = (id) => next.layers.find((x) => x.id === id);
    if (!d.handle) {
      const t = 6 / k; const b = d.b0;
      const sx = snapTo([b.x + dx, b.x + b.w / 2 + dx, b.x + b.w + dx], targets.xs, t);
      const sy = snapTo([b.y + dy, b.y + b.h / 2 + dy, b.y + b.h + dy], targets.ys, t);
      if (sx) dx += sx.d; if (sy) dy += sy.d;
      setSnap(sx || sy ? { gx: sx?.g ?? null, gy: sy?.g ?? null } : null);
      for (const l0 of d.ls0) { const l = find(l0.id); l.x = l0.x + dx; l.y = l0.y + dy; }
    } else if (d.handle === 'rot') {
      const l0 = d.ls0[0]; const b = d.b0; const cx = b.x + b.w / 2; const cy = b.y + b.h / 2;
      let a = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90;
      if (a > 180) a -= 360;
      a = e.shiftKey ? Math.round(a / 15) * 15 : Math.round(a);
      if (Math.abs(a) < 2) a = 0;
      find(l0.id).rot = a;
    } else {
      const l0 = d.ls0[0]; const l = find(l0.id); const b0 = d.b0; const hd = d.handle;
      let x = b0.x; let y = b0.y; let w = b0.w; let h = b0.h;
      if (hd.includes('e')) w = Math.max(10, b0.w + dx);
      if (hd.includes('s')) h = Math.max(10, b0.h + dy);
      if (hd.includes('w')) { w = Math.max(10, b0.w - dx); x = b0.x + b0.w - w; }
      if (hd.includes('n')) { h = Math.max(10, b0.h - dy); y = b0.y + b0.h - h; }
      const corner = hd.length === 2;
      if (l.kind === 'text') {
        // Corners scale the type; sides change the wrapping width.
        if (corner) { const s = w / b0.w; l.size = Math.max(6, l0.size * s); l.w = l0.w * s; l.x = hd.includes('w') ? b0.x + b0.w - l.w : b0.x; if (hd.includes('n')) l.y = b0.y + b0.h - textLayout(l).height; }
        else { l.w = w; l.x = x; }
      } else if (l.kind === 'code') { const s = w / b0.w; l.size = Math.max(6, l0.size * s); l.w = w; l.x = x; }
      else {
        if (corner && (e.shiftKey || l.kind === 'mark' || l.role === 'subject')) { const s = Math.max(w / b0.w, h / b0.h); w = b0.w * s; h = b0.h * s; if (hd.includes('w')) x = b0.x + b0.w - w; if (hd.includes('n')) y = b0.y + b0.h - h; }
        Object.assign(l, { x, y, w, h });
      }
    }
    setDoc(next, false);
  };
  const onUp = () => { const d = drag.current; drag.current = null; setSnap(null); if (d?.moved) setDoc(doc, true, d.doc0); };
  const onDrop = (e) => {
    e.preventDefault(); setDrop(false);
    const f = [...(e.dataTransfer?.files ?? [])].find((x) => x.type.startsWith('image/'));
    if (f) addImageFile(f, point(e));
  };

  const sb = sel.length ? union(sel.map(bounds)) : null;
  const crop = output?.crop;
  const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  const pos = { n: [0.5, 0], s: [0.5, 1], e: [1, 0.5], w: [0, 0.5], nw: [0, 0], ne: [1, 0], se: [1, 1], sw: [0, 1] };
  const cursor = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize' };
  const editLayer = editing && doc.layers.find((l) => l.id === editing.id);

  return (
    <div ref={scroller} className={`scroll-quiet rounded-2xl bg-navy-50 p-3 ${zoom > 1 ? 'max-h-[78vh] overflow-auto' : 'overflow-hidden'}`} style={{ backgroundImage: 'radial-gradient(rgb(14 21 48 / .08) 1px, transparent 1px)', backgroundSize: '14px 14px' }}>
      <div className={zoom > 1 ? '' : 'mx-auto'} style={{ width }}>
        <div ref={wrap} className={`relative touch-none select-none rounded-lg bg-abyss shadow-lift ${drop ? 'outline-3 outline-dashed outline-electric' : ''}`} style={{ width, height: (width * doc.h) / doc.w }}
          onPointerDown={(e) => onDown(e)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          onDragOver={(e) => { if ([...(e.dataTransfer?.items ?? [])].some((i) => i.kind === 'file')) { e.preventDefault(); setDrop(true); } }} onDragLeave={() => setDrop(false)} onDrop={onDrop}>
          <canvas ref={canvas} role="img" aria-label={`Thumbnail canvas, ${doc.w}×${doc.h}, ${doc.layers.length} layers${single ? `, ${single.name} selected` : sel.length ? `, ${sel.length} selected` : ''}`} className="absolute inset-0 h-full w-full rounded-lg" />
          {guides && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
              <div className="absolute border border-dashed border-electric/50" style={{ left: '4.5%', right: '4.5%', top: `${(doc.w * 0.045 / doc.h) * 100}%`, bottom: `${(doc.w * 0.045 / doc.h) * 100}%` }} />
              {crop && <div className="absolute border-2 border-[#F87171]/70" style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` }}><span className="absolute left-1 top-1 rounded bg-[#F87171] px-1 font-mono text-[0.625rem] text-ink">{crop.name}</span></div>}
              {facesInDoc(doc, assets).map((f, i) => <div key={i} className="absolute rounded-md border-2 border-dashed border-ok" style={{ left: `${(f.box.x / doc.w) * 100}%`, top: `${(f.box.y / doc.h) * 100}%`, width: `${(f.box.w / doc.w) * 100}%`, height: `${(f.box.h / doc.h) * 100}%` }}><span className="absolute -top-4 left-0 rounded bg-ok px-1 font-mono text-[0.5625rem] text-paper">face</span></div>)}
              {(output?.avoid ?? []).map((a) => <div key={a.name} className="absolute bg-[#F87171]/25 outline-1 outline-dashed outline-[#F87171]" style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%` }} title={a.name} />)}
            </div>
          )}
          {heat && <canvas ref={heatRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full rounded-lg opacity-90" />}
          {snap?.gx != null && <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-[#F87171]" style={{ left: snap.gx * k }} />}
          {snap?.gy != null && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 h-px bg-[#F87171]" style={{ top: snap.gy * k }} />}
          {sb && !editing && (
            <div className="pointer-events-none absolute outline-2 outline-electric" style={{ left: sb.x * k, top: sb.y * k, width: sb.w * k, height: sb.h * k, outlineStyle: single?.locked ? 'dashed' : 'solid', transform: single?.rot ? `rotate(${single.rot}deg)` : undefined }}>
              {single && !single.locked && <>
                {HANDLES.filter((hd) => !(single.kind === 'text' && (hd === 'n' || hd === 's'))).map((hd) => (
                  <span key={hd} onPointerDown={(e) => onDown(e, hd)} className="pointer-events-auto absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-navy bg-electric" style={{ left: `${pos[hd][0] * 100}%`, top: `${pos[hd][1] * 100}%`, cursor: cursor[hd] }} />
                ))}
                <span onPointerDown={(e) => onDown(e, 'rot')} title="Rotate (Shift snaps to 15°)" className="pointer-events-auto absolute left-1/2 top-0 h-3.5 w-3.5 -translate-x-1/2 -translate-y-7 cursor-grab rounded-full border-2 border-navy bg-paper" />
                <span aria-hidden="true" className="absolute left-1/2 top-0 h-4 w-px -translate-y-4 bg-electric" />
                {single.rot ? <span className="absolute -top-7 left-1/2 ml-3 rounded bg-navy px-1 font-mono text-[0.5625rem] text-paper">{single.rot}°</span> : null}
              </>}
            </div>
          )}
          {editLayer && <InlineText layer={editLayer} k={k} doc={doc} setDoc={setDoc} before={editing.before} done={() => setEditing(null)} />}
        </div>
      </div>
    </div>
  );
}

// Typing straight onto the canvas: a text field laid over the layer, styled like it (Enter = done, Shift+Enter = new line).
function InlineText({ layer: l, k, doc, setDoc, before, done }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  const set = (text, commit) => { const d = clone(doc); d.layers.find((x) => x.id === l.id).text = text; setDoc(d, commit, before); };
  const lay = textLayout(l);
  return (
    <textarea ref={ref} aria-label={`Edit ${l.name}`} defaultValue={l.text}
      onChange={(e) => set(e.target.value, false)}
      onBlur={(e) => { set(e.target.value, true); done(); }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur(); }
        if (e.key === 'Escape') { e.preventDefault(); setDoc(before, false); done(); }
        e.stopPropagation();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute z-10 resize-none overflow-hidden rounded-md border-2 border-electric bg-abyss/80 p-0 text-paper outline-none"
      style={{
        left: l.x * k, top: l.y * k, width: l.w * k, height: Math.max(lay.height, l.size) * k + 4,
        fontFamily: FONTS[l.font], fontWeight: realWeight(l.font, l.weight ?? 700), fontSize: l.size * k, lineHeight: l.lineHeight ?? 1,
        letterSpacing: `${l.tracking ?? 0}em`, textAlign: l.align ?? 'left', textTransform: l.upper ? 'uppercase' : 'none',
      }} />
  );
}

// The design at the size people first see it (Studio convention: 160 px wide landscape, 110 px vertical).
function SmallPreview({ doc, images }) {
  const ref = useRef(null);
  const w = doc.h > doc.w ? 110 : 160;
  useEffect(() => { if (ref.current) drawDoc(ref.current, doc, images, { scale: (w * (window.devicePixelRatio || 1)) / doc.w }); }, [doc, images, w]);
  return (
    <div className="mt-3 flex items-end gap-4 rounded-xl border border-line bg-white p-3">
      <canvas ref={ref} style={{ width: w, height: (w * doc.h) / doc.w }} className="rounded" role="img" aria-label={`Preview at ${w} px wide`} />
      <canvas ref={(c) => { if (c) { drawDoc(c, doc, images, { scale: (w * (window.devicePixelRatio || 1)) / doc.w }); c.style.filter = 'grayscale(1) blur(1.2px)'; } }} style={{ width: w, height: (w * doc.h) / doc.w }} className="rounded" role="img" aria-label="Squint test: the same, blurred and grey" />
      <p className="text-xs text-muted">At {w} px wide, as in a phone feed; on the right, the squint test (blurred, grey). What still stands out there is what people notice first.</p>
    </div>
  );
}

// ---------- tools ----------
// The add-tools, shared by the Tools panel and the command bar (S-9).
function toolGroups(doc, add) {
  const W = doc.w;
  const T = (o) => ({ kind: 'text', font: 'display', weight: 700, tracking: -0.03, lineHeight: 0.95, align: 'left', upper: true, color: '#F9FAFB', ...o });
  const groups = [
    ['Text', [
      ['Headline', () => add(T({ name: 'Headline', role: 'headline', text: 'HEADLINE', x: W * 0.06, y: doc.h * 0.35, w: W * 0.6, size: W * 0.08, weight: 750, accent: '#FBBF24' }))],
      ['Impact headline', () => add(T({ name: 'Headline', role: 'headline', text: 'BIG IDEA', font: 'anton', weight: 400, tracking: 0, x: W * 0.06, y: doc.h * 0.3, w: W * 0.6, size: W * 0.11, accent: '#FBBF24', outline: { width: W * 0.004, color: '#0A1438' } }))],
      ['Subtitle', () => add(T({ name: 'Subtitle', text: 'Supporting line', upper: false, font: 'sans', weight: 600, tracking: 0, lineHeight: 1.2, x: W * 0.06, y: doc.h * 0.62, w: W * 0.5, size: W * 0.028 }))],
      ['Label', () => add(T({ name: 'Label', role: 'label', text: 'NEW', font: 'mono', weight: 700, tracking: 0.1, lineHeight: 1.2, color: '#0E1530', bg: '#FBBF24', x: W * 0.06, y: doc.h * 0.12, w: W * 0.12, size: W * 0.02 }))],
      ['Marker text', () => add(T({ name: 'Marker text', text: 'KEY POINT', font: 'archivo-black', weight: 400, tracking: 0, lineHeight: 1.15, color: '#0E1530', marker: '#FBBF24', x: W * 0.06, y: doc.h * 0.7, w: W * 0.5, size: W * 0.04 }))],
    ]],
    ['Shapes', [
      ['Rectangle', () => add({ kind: 'shape', name: 'Rectangle', shape: 'rect', x: W * 0.3, y: doc.h * 0.3, w: W * 0.25, h: doc.h * 0.25, radius: W * 0.01, fill: '#1E3A8A', stroke: '#FBBF24', strokeW: 0 })],
      ['Circle', () => add({ kind: 'shape', name: 'Circle', shape: 'ellipse', x: W * 0.4, y: doc.h * 0.3, w: W * 0.15, h: W * 0.15, fill: null, stroke: '#FBBF24', strokeW: W * 0.006 })],
      ['Arrow', () => add({ kind: 'shape', name: 'Arrow', shape: 'arrow', x: W * 0.4, y: doc.h * 0.45, w: W * 0.18, h: W * 0.06, fill: '#FBBF24' })],
      ['Ring', () => add({ kind: 'shape', name: 'Ring', shape: 'ring', x: W * 0.4, y: doc.h * 0.3, w: W * 0.2, h: W * 0.2, stroke: '#FBBF24', strokeW: W * 0.01, arc: 72 })],
      ['Gradient overlay', () => add({ kind: 'gradient', name: 'Gradient overlay', x: 0, y: doc.h * 0.5, w: W, h: doc.h * 0.5, fill: { type: 'linear', angle: 180, colors: ['rgba(10,20,56,0)', '#0A1438'] } })],
      ['Spotlight', () => add({ kind: 'gradient', name: 'Spotlight', x: 0, y: 0, w: W, h: doc.h, blend: 'soft-light', fill: { type: 'radial', cx: 0.7, cy: 0.45, r: 0.5, colors: ['rgba(249,250,251,.55)', 'rgba(249,250,251,0)'] } })],
    ]],
    ['Elements', [
      ['Code panel', () => add({ kind: 'code', name: 'Code panel', code: 'display: grid;\ngap: 1rem;', x: W * 0.5, y: doc.h * 0.3, w: W * 0.42, h: 0, size: W * 0.018, rot: 0 })],
      ['Before screen', () => add({ kind: 'screen', name: 'Before screen', bad: true, x: W * 0.06, y: doc.h * 0.4, w: W * 0.4, h: doc.h * 0.4 })],
      ['After screen', () => add({ kind: 'screen', name: 'After screen', bad: false, x: W * 0.54, y: doc.h * 0.4, w: W * 0.4, h: doc.h * 0.4 })],
      ['Radar mark', () => add({ kind: 'mark', name: 'Radar mark', x: W * 0.7, y: doc.h * 0.3, w: W * 0.2, h: W * 0.2 })],
      ['Brand corner', () => { const bs = W * (doc.h > doc.w ? 0.07 : 0.034); add({ kind: 'mark', name: 'Brand mark', role: 'brand', x: W * 0.045, y: doc.h - W * 0.04 - bs, w: bs, h: bs }); }],
    ]],
  ];
  return groups;
}

function Tools({ doc, add, assets, addImageFile, addAsset, updateDoc, grabFrame }) {
  const W = doc.w; const fileRef = useRef(null); const bgRef = useRef(null);
  const imgs = Object.entries(assets ?? {}).filter(([id]) => id !== 'cover');
  const groups = toolGroups(doc, add);
  return (
    <div className="space-y-4">
      {groups.map(([g, items]) => (
        <div key={g}>
          <p className="label-mono mb-1.5 text-faint">{g}</p>
          <div className="grid grid-cols-1 gap-1">
            {items.map(([name, fn]) => <button key={name} type="button" onClick={fn} className="rounded-lg px-2 py-1.5 text-left text-sm text-ink hover:bg-navy-50">{name}</button>)}
          </div>
        </div>
      ))}
      <div>
        <p className="label-mono mb-1.5 text-faint">Images</p>
        <div className="grid grid-cols-1 gap-1">
          <button type="button" onClick={() => fileRef.current?.click()} className="rounded-lg px-2 py-1.5 text-left text-sm text-ink hover:bg-navy-50">Image from your computer…</button>
          <button type="button" onClick={() => bgRef.current?.click()} className="rounded-lg px-2 py-1.5 text-left text-sm text-ink hover:bg-navy-50">Background photo…</button>
          {grabFrame && <button type="button" className="rounded-lg px-2 py-1.5 text-left text-sm text-ink hover:bg-navy-50" onClick={async () => {
            const r = await grabFrame([['layer', 'Add as an image'], ['background', 'Use as background']]); if (!r) return;
            if (r.mode === 'background') updateDoc({ bgImage: { asset: r.id, blur: 4, dim: 0.35 } });
            else { const s = Math.min((W * 0.6) / r.a.w, (doc.h * 0.7) / r.a.h); add({ kind: 'image', name: 'Video frame', asset: r.id, x: (W - r.a.w * s) / 2, y: (doc.h - r.a.h * s) / 2, w: r.a.w * s, h: r.a.h * s, fit: 'cover', radius: 0, adjust: { brightness: 100, contrast: 100, saturate: 100, blur: 0 } }); }
          }}>Frame from a video…</button>}
        </div>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) addImageFile(f); }} />
        <input ref={bgRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const id = await addAsset(f); updateDoc({ bgImage: { asset: id, blur: 6, dim: 0.35 } }); toast('Background photo set: blurred and dimmed so text stays readable (Canvas settings to adjust).'); } catch (err) { toast(err.message, 'error'); } }} />
      </div>
      {imgs.length > 0 && (
        <div>
          <p className="label-mono mb-1.5 text-faint">Project images</p>
          <ul className="grid grid-cols-3 gap-1.5">
            {imgs.map(([id, a]) => (
              <li key={id}>
                <button type="button" title={`Add ${a.name}`} onClick={() => { const s = Math.min((W * 0.4) / (a.w || 800), (doc.h * 0.6) / (a.h || 600)); add({ kind: 'image', name: (a.name ?? 'Image').replace(/\.\w+$/, '').slice(0, 30), asset: id, x: W * 0.3, y: doc.h * 0.2, w: (a.w || 800) * s, h: (a.h || 600) * s, fit: 'cover', radius: 0, adjust: { brightness: 100, contrast: 100, saturate: 100, blur: 0 } }); }}
                  className="grid-paper block aspect-square w-full overflow-hidden rounded-md border border-line bg-navy-50 hover:ring-2 hover:ring-electric"><img src={a.src} alt="" className="h-full w-full object-cover" /><span className="sr-only">Add {a.name}</span></button>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs text-faint">Set one as the background in Canvas settings (click an empty part of the canvas).</p>
        </div>
      )}
      <p className="text-xs leading-relaxed text-faint">Face detection, background removal and upscaling run on this device; select a photo layer to use them.</p>
    </div>
  );
}

// ---------- properties ----------
function Section({ title, children, open = true }) {
  return (
    <details open={open} className="group border-t border-line pt-3 first:border-0 first:pt-0">
      <summary className="label-mono mb-2 flex cursor-pointer list-none items-center justify-between text-faint">{title}<span aria-hidden="true" className="transition-transform group-open:rotate-180">▾</span></summary>
      <div className="space-y-3">{children}</div>
    </details>
  );
}

function Properties({ layer: l, update, assets, addAsset, doc, setDoc, vision }) {
  const [live, setLive] = useState(null);
  const L = live && live.id === l.id ? { ...l, ...live.patch } : l;
  // Sliders preview live and commit once on release, so one drag is one undo step.
  const slide = (patch) => { setLive({ id: l.id, patch: { ...(live?.id === l.id ? live.patch : {}), ...patch } }); update(patch, false); };
  const commit = () => { if (live) { update(live.patch, true); setLive(null); } };
  const fileRef = useRef(null);
  const f = fontOf(l.font);
  const words = l.kind === 'text' ? String(l.text ?? '').split(/\s+/).filter(Boolean) : [];
  const accents = Array.isArray(l.accentWords) ? l.accentWords : l.accent ? [words.length - 1] : [];
  return (
    <div className="space-y-4">
      <Labelled label="Name">{(id) => <input id={id} className={inputCls} value={l.name ?? ''} onChange={(e) => update({ name: e.target.value })} />}</Labelled>

      {l.kind === 'text' && <>
        <Section title="Text">
          <Labelled label="Text" hint="Or double-click it on the canvas.">{(id) => <textarea id={id} rows={2} className={inputCls} value={l.text} onChange={(e) => update({ text: e.target.value })} />}</Labelled>
          <div><p className="label-mono mb-1 text-faint">Font</p><FontPicker value={l.font} onChange={(v) => update({ font: v, weight: realWeight(v, l.weight ?? 700), tracking: trackingFor(v, l.tracking) })} /></div>
          <div className="grid grid-cols-2 gap-2">
            <Num label="Size" value={l.size} onChange={(v) => update({ size: Math.max(4, v) })} min={4} suffix="px" />
            {f.w[0] !== f.w[1] ? <Slider label="Weight" value={realWeight(l.font, L.weight ?? 700)} min={f.w[0]} max={f.w[1]} step={f.steps ? 100 : 10} onChange={(v) => slide({ weight: realWeight(l.font, v) })} onCommit={commit} /> : <p className="self-end text-xs text-faint">One weight ({f.w[0]})</p>}
          </div>
          <Slider label="Letter spacing" value={L.tracking ?? 0} min={-0.1} max={0.3} step={0.005} format={(v) => `${v.toFixed(3)} em`} onChange={(v) => slide({ tracking: v })} onCommit={commit} />
          <Slider label="Line height" value={L.lineHeight ?? 1} min={0.8} max={1.8} step={0.01} format={(v) => v.toFixed(2)} onChange={(v) => slide({ lineHeight: v })} onCommit={commit} />
          <Toggle label="Upper case" checked={l.upper} onChange={(v) => update({ upper: v })} />
        </Section>
        <Section title="Colour and emphasis">
          <Swatches label="Colour" value={l.color} onChange={(c) => update({ color: c, gradient: null })} />
          <Toggle label="Gradient fill" hint="From the colour above to a second one." checked={!!l.gradient} onChange={(v) => update({ gradient: v ? [l.color, '#FBBF24'] : null })} />
          {l.gradient && <Swatches label="Gradient to" value={l.gradient[1]} onChange={(c) => update({ gradient: [l.gradient[0], c] })} />}
          <Swatches label="Accent colour" value={l.accent ?? null} allowNone onChange={(c) => update({ accent: c })} />
          {l.accent && words.length > 0 && (
            <div>
              <p className="label-mono mb-1 text-faint">Accent words</p>
              <div className="flex flex-wrap gap-1">{words.map((w, i) => <button key={`${w}-${i}`} type="button" aria-pressed={accents.includes(i)} onClick={() => update({ accentWords: accents.includes(i) ? accents.filter((x) => x !== i) : [...accents, i].sort((a, b) => a - b) })}
                className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${accents.includes(i) ? 'border-navy bg-electric text-ink' : 'border-line text-muted hover:bg-navy-50'}`}>{w}</button>)}</div>
            </div>
          )}
          <Swatches label="Highlighter" value={l.marker ?? null} allowNone onChange={(c) => update({ marker: c })} />
          <Swatches label="Background pill" value={l.bg ?? null} allowNone onChange={(c) => update({ bg: c })} />
        </Section>
        <Section title="Outline and shadow">
          <Toggle label="Hollow (outline only)" checked={!!l.hollow} onChange={(v) => update({ hollow: v, outline: v ? { width: l.outline?.width || l.size * 0.035, color: l.outline?.color ?? l.color } : l.outline })} />
          <Slider label="Outline" value={L.outline?.width ?? 0} min={0} max={Math.max(1, Math.round(l.size * 0.15))} step={0.5} format={(v) => `${v} px`} onChange={(v) => slide({ outline: v ? { width: v, color: l.outline?.color ?? '#0A1438' } : null })} onCommit={commit} />
          {l.outline?.width > 0 && <Swatches label="Outline colour" value={l.outline.color} onChange={(c) => update({ outline: { ...l.outline, color: c } })} />}
          <Toggle label="Shadow" checked={!!l.shadow} onChange={(v) => update({ shadow: v ? { color: 'rgba(10,20,56,.6)', blur: l.size * 0.2, y: l.size * 0.05 } : null })} />
        </Section>
      </>}

      {l.kind === 'image' && <>
        <SmartTools l={l} assets={assets} update={update} doc={doc} setDoc={setDoc} vision={vision} />
        <Section title="Look">
          <div className="grid grid-cols-4 gap-1">{Object.entries(LOOKS).map(([id, x]) => <button key={id} type="button" aria-pressed={(l.look ?? 'natural') === id} onClick={() => update({ look: id === 'natural' ? null : id })} className={`rounded-md border px-1 py-1 text-[0.6875rem] font-semibold ${(l.look ?? 'natural') === id ? 'border-navy bg-navy text-paper' : 'border-line text-ink hover:bg-navy-50'}`}>{x.name}</button>)}</div>
          {[['brightness', 'Brightness', 0, 200], ['contrast', 'Contrast', 0, 200], ['saturate', 'Saturation', 0, 200], ['blur', 'Blur', 0, 20]].map(([key, n, a, b]) => (
            <Slider key={key} label={n} value={(L.adjust ?? {})[key] ?? (key === 'blur' ? 0 : 100)} min={a} max={b} format={(v) => (key === 'blur' ? `${v}` : `${v} %`)} onChange={(v) => slide({ adjust: { ...(L.adjust ?? {}), [key]: v } })} onCommit={commit} />
          ))}
        </Section>
        <Section title="Effects">
          <Toggle label="Drop shadow" checked={!!l.shadow} onChange={(v) => update({ shadow: v ? { color: 'rgba(10,20,56,.55)', blur: l.w * 0.05, y: l.w * 0.015 } : null })} />
          <Slider label="Sticker outline" value={L.sticker?.width ?? 0} min={0} max={Math.round(doc.w * 0.015)} format={(v) => `${v} px`} onChange={(v) => slide({ sticker: v ? { width: v, color: l.sticker?.color ?? '#F9FAFB' } : null })} onCommit={commit} />
          {l.sticker?.width > 0 && <Swatches label="Outline colour" value={l.sticker.color} onChange={(c) => update({ sticker: { ...l.sticker, color: c } })} />}
          <Slider label="Border" value={L.border?.width ?? 0} min={0} max={Math.round(doc.w * 0.02)} onChange={(v) => slide({ border: v ? { width: v, color: l.border?.color ?? '#FBBF24' } : null })} onCommit={commit} />
          {l.border?.width > 0 && <Swatches label="Border colour" value={l.border.color} onChange={(c) => update({ border: { ...l.border, color: c } })} />}
          <Slider label="Corner radius" value={L.radius ?? 0} min={0} max={Math.round(Math.min(l.w, l.h) / 2)} onChange={(v) => slide({ radius: v })} onCommit={commit} />
          <div className="flex gap-4"><Toggle label="Mirror" checked={l.flip} onChange={(v) => update({ flip: v })} /><Toggle label="Flip vertical" checked={l.flipY} onChange={(v) => update({ flipY: v })} /></div>
        </Section>
        <Section title="Crop and fit" open={false}>
          <button type="button" className={btn.small} onClick={() => fileRef.current?.click()}>Replace image…</button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={async (e) => { const fl = e.target.files?.[0]; e.target.value = ''; if (fl) { try { update({ asset: await addAsset(fl) }); } catch (err) { toast(err.message, 'error'); } } }} />
          {!assets?.[l.asset] && <p className="text-xs text-critical">The image file for this layer is missing.</p>}
          <Labelled label="Fit">{(id) => <select id={id} className={inputCls} value={l.fit ?? 'cover'} onChange={(e) => update({ fit: e.target.value })}><option value="cover">Fill the frame (crop)</option><option value="contain">Fit inside the frame</option></select>}</Labelled>
          <div className="grid grid-cols-2 gap-2">
            {[['x', 'Left'], ['y', 'Top'], ['w', 'Width'], ['h', 'Height']].map(([key, n]) => (
              <Slider key={key} label={`Crop ${n.toLowerCase()}`} value={Math.round(((L.crop ?? { x: 0, y: 0, w: 1, h: 1 })[key]) * 100)} min={key === 'w' || key === 'h' ? 10 : 0} max={key === 'w' || key === 'h' ? 100 : 90} format={(v) => `${v} %`}
                onChange={(v) => { const c = { ...(L.crop ?? { x: 0, y: 0, w: 1, h: 1 }), [key]: v / 100 }; c.w = Math.min(c.w, 1 - c.x); c.h = Math.min(c.h, 1 - c.y); slide({ crop: c }); }} onCommit={commit} />
            ))}
            <Slider label="Focus left–right" value={Math.round((L.focusX ?? 0.5) * 100)} min={0} max={100} format={(v) => `${v} %`} onChange={(v) => slide({ focusX: v / 100 })} onCommit={commit} />
            <Slider label="Focus top–bottom" value={Math.round((L.focusY ?? 0.5) * 100)} min={0} max={100} format={(v) => `${v} %`} onChange={(v) => slide({ focusY: v / 100 })} onCommit={commit} />
          </div>
          <Labelled label="Role" hint="A main subject is checked for size by the evaluator.">{(id) => <select id={id} className={inputCls} value={l.role ?? ''} onChange={(e) => update({ role: e.target.value || null })}><option value="">Image</option><option value="subject">Main subject</option></select>}</Labelled>
        </Section>
      </>}

      {l.kind === 'shape' && <Section title="Shape">
        <Labelled label="Shape">{(id) => <select id={id} className={inputCls} value={l.shape} onChange={(e) => update({ shape: e.target.value })}>{['rect', 'ellipse', 'ring', 'arrow'].map((s) => <option key={s} value={s}>{{ rect: 'Rectangle', ellipse: 'Ellipse', ring: 'Ring', arrow: 'Arrow' }[s]}</option>)}</select>}</Labelled>
        {l.shape !== 'ring' && <Swatches label="Fill" value={typeof l.fill === 'string' ? l.fill : null} allowNone onChange={(c) => update({ fill: c })} />}
        <Swatches label="Line colour" value={l.stroke ?? null} allowNone onChange={(c) => update({ stroke: c, strokeW: c ? (l.strokeW || doc.w * 0.004) : 0 })} />
        <Slider label="Line width" value={L.strokeW ?? 0} min={0} max={Math.round(doc.w * 0.03)} onChange={(v) => slide({ strokeW: v })} onCommit={commit} />
        {l.shape === 'rect' && <Slider label="Corner radius" value={L.radius ?? 0} min={0} max={Math.round(Math.min(l.w, l.h) / 2)} onChange={(v) => slide({ radius: v })} onCommit={commit} />}
        {l.shape === 'ring' && <Slider label="Ring filled" value={L.arc ?? 100} min={5} max={100} format={(v) => `${v} %`} onChange={(v) => slide({ arc: v })} onCommit={commit} />}
        <Toggle label="Glow" checked={!!l.glow} onChange={(v) => update({ glow: v ? 'rgba(251,191,36,.35)' : null })} />
      </Section>}

      {l.kind === 'code' && <Section title="Code">
        <Labelled label="Code">{(id) => <textarea id={id} rows={4} className={`${inputCls} font-mono`} value={l.code} onChange={(e) => update({ code: e.target.value })} />}</Labelled>
        <div className="grid grid-cols-2 gap-2">
          <Num label="Font size" value={l.size} min={4} onChange={(v) => update({ size: Math.max(4, v) })} suffix="px" />
          <Num label="Highlight line" value={(l.hot ?? 1) + 1} min={0} onChange={(v) => update({ hot: v - 1 })} />
        </div>
      </Section>}

      {l.kind === 'screen' && <Section title="Screen">
        <Toggle label="Show as the 'before' (problem) screen" checked={l.bad} onChange={(v) => update({ bad: v })} />
        <Labelled label="Screenshot" hint="Without one, a schematic interface is drawn.">{(id) => (
          <select id={id} className={inputCls} value={l.asset ?? ''} onChange={(e) => update({ asset: e.target.value || null })}>
            <option value="">Schematic</option>
            {Object.entries(assets ?? {}).filter(([key]) => key !== 'cover').map(([key, a]) => <option key={key} value={key}>{a.name}</option>)}
          </select>)}</Labelled>
      </Section>}

      {l.kind === 'gradient' && <Section title="Gradient">
        <Swatches label="From" value={l.fill.colors[0]} extra={[['rgba(10,20,56,0)', 'Transparent'], ['rgba(249,250,251,0)', 'Transparent (light)']]} onChange={(c) => update({ fill: { ...l.fill, colors: [c, l.fill.colors[1]] } })} />
        <Swatches label="To" value={l.fill.colors[1]} extra={[['rgba(10,20,56,0)', 'Transparent'], ['rgba(249,250,251,0)', 'Transparent (light)']]} onChange={(c) => update({ fill: { ...l.fill, colors: [l.fill.colors[0], c] } })} />
        <Labelled label="Type">{(id) => <select id={id} className={inputCls} value={l.fill.type} onChange={(e) => update({ fill: { ...l.fill, type: e.target.value } })}><option value="linear">Linear</option><option value="radial">Radial</option></select>}</Labelled>
        {l.fill.type !== 'radial' && <Slider label="Angle" value={L.fill.angle ?? 180} min={0} max={360} format={(v) => `${v}°`} onChange={(v) => slide({ fill: { ...l.fill, angle: v } })} onCommit={commit} />}
      </Section>}

      <Section title="Position, size and blending" open={false}>
        <div className="grid grid-cols-2 gap-2">
          <Num label="X" value={l.x} onChange={(v) => update({ x: v })} suffix="px" />
          <Num label="Y" value={l.y} onChange={(v) => update({ y: v })} suffix="px" />
          <Num label="Width" value={l.w} min={1} onChange={(v) => update({ w: Math.max(1, v) })} suffix="px" />
          {l.kind !== 'text' && l.kind !== 'code' && <Num label="Height" value={l.h} min={1} onChange={(v) => update({ h: Math.max(1, v) })} suffix="px" />}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Slider label="Rotation" value={L.rot ?? 0} min={-180} max={180} format={(v) => `${v}°`} onChange={(v) => slide({ rot: v })} onCommit={commit} />
          <Slider label="Opacity" value={Math.round((L.opacity ?? 1) * 100)} min={0} max={100} format={(v) => `${v} %`} onChange={(v) => slide({ opacity: v / 100 })} onCommit={commit} />
        </div>
        <Labelled label="Blend mode">{(id) => <select id={id} className={inputCls} value={l.blend ?? 'source-over'} onChange={(e) => update({ blend: e.target.value === 'source-over' ? null : e.target.value })}>{BLENDS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>}</Labelled>
      </Section>
    </div>
  );
}

function MultiPanel({ n, align, distribute }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{n} layers selected. Move them together, or line them up:</p>
      <div className="grid grid-cols-3 gap-1.5">{[['left', 'Left'], ['center', 'Centre'], ['right', 'Right'], ['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']].map(([h, t]) => <button key={h} type="button" className={btn.small} onClick={() => align(h)}>{t}</button>)}</div>
      <div className="grid grid-cols-2 gap-1.5"><button type="button" className={btn.small} disabled={n < 3} onClick={() => distribute('x')}>Space across</button><button type="button" className={btn.small} disabled={n < 3} onClick={() => distribute('y')}>Space down</button></div>
      <p className="text-xs text-faint">Spacing needs three or more layers. Shift+click a layer to add or remove it.</p>
    </div>
  );
}

function DocSettings({ doc, updateDoc, assets, kits, setDoc, templates, output }) {
  const [tplName, setTplName] = useState('');
  const [kitSel, setKitSel] = useState('');
  const [kitName, setKitName] = useState('');
  const bg = doc.bg ?? { type: 'solid', colors: ['#0A1438'] };
  const set = (p) => updateDoc({ bg: { ...bg, ...p } });
  const bi = doc.bgImage ?? null;
  const imgs = Object.entries(assets ?? {}).filter(([id]) => id !== 'cover');
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Nothing selected: these settings apply to the whole canvas ({doc.w}×{doc.h} px).</p>
      <Section title="Background">
        <Labelled label="Background">{(id) => <select id={id} className={inputCls} value={bg.type} onChange={(e) => set({ type: e.target.value, colors: e.target.value === 'solid' ? [bg.colors[0]] : [bg.colors[0], bg.colors[1] ?? '#0A1438'] })}><option value="solid">Solid</option><option value="linear">Linear gradient</option><option value="radial">Radial gradient</option></select>}</Labelled>
        <Swatches label={bg.type === 'solid' ? 'Colour' : 'First colour'} value={bg.colors[0]} onChange={(c) => set({ colors: [c, ...bg.colors.slice(1)] })} />
        {bg.type !== 'solid' && <Swatches label="Second colour" value={bg.colors.at(-1)} onChange={(c) => set({ colors: [bg.colors[0], c] })} />}
        {bg.type === 'linear' && <Slider label="Angle" value={bg.angle ?? 135} min={0} max={360} format={(v) => `${v}°`} onChange={(v) => set({ angle: v })} />}
        <Toggle label="Dot grid" checked={doc.dots} onChange={(v) => updateDoc({ dots: v })} />
        <Slider label="Vignette" value={Math.round((doc.vignette ?? 0) * 100)} min={0} max={80} format={(v) => `${v} %`} onChange={(v) => updateDoc({ vignette: v / 100 }, false)} onCommit={() => updateDoc({})} />
      </Section>
      {templates && (
        <Section title="Template" open={false}>
          <div className="flex items-end gap-2">
            <Labelled label="Save this design as a template" className="grow">{(id) => <input id={id} className={inputCls} value={tplName} placeholder="e.g. Split before/after" onChange={(e) => setTplName(e.target.value)} />}</Labelled>
            <button type="button" className={btn.small} disabled={!tplName.trim()} onClick={async () => { try { await templates.save(doc, tplName.trim(), output?.id); setTplName(''); } catch (e) { toast(e.message, 'error'); } }}>Save template</button>
          </div>
          <p className="text-xs text-faint">Keeps every layer and style; photos and screenshots become placeholders. Start new designs from it in Generate, at any size.</p>
          {templates.list.length > 0 && <ul className="space-y-1">{templates.list.map((t) => <li key={t.id} className="flex items-center justify-between gap-2 text-sm"><span className="truncate">{t.name}</span><button type="button" className={btn.danger} onClick={() => templates.remove(t.id)}>Delete<span className="sr-only"> template {t.name}</span></button></li>)}</ul>}
        </Section>
      )}
      {kits && (
        <Section title="Series kit">
          {kits.list.length > 0 && <div className="flex items-end gap-2">
            <Labelled label="Kit" className="grow">{(id) => <select id={id} className={inputCls} value={kitSel} onChange={(e) => setKitSel(e.target.value)}><option value="">Choose a kit…</option>{kits.list.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select>}</Labelled>
            <button type="button" className={btn.small} disabled={!kitSel} onClick={() => { setDoc(applyKit(doc, kits.find(kitSel))); toast('Kit applied: words and layout kept, the look changed.'); }}>Apply</button>
          </div>}
          <div className="flex items-end gap-2">
            <Labelled label="Save this look as a kit" className="grow">{(id) => <input id={id} className={inputCls} value={kitName} placeholder="e.g. CSS LAB look" onChange={(e) => setKitName(e.target.value)} />}</Labelled>
            <button type="button" className={btn.small} disabled={!kitName.trim()} onClick={async () => { try { const k = await kits.save(doc, kitName.trim()); setKitSel(k.id); setKitName(''); } catch (e) { toast(e.message, 'error'); } }}>Save kit</button>
          </div>
          <p className="text-xs text-faint">A kit keeps the background, dot grid, vignette, the headline, sub line and tag styles, and the brand corner. Kits are shared by all projects.</p>
        </Section>
      )}
      <Section title="Background photo">
        <Labelled label="Photo" hint="Replaces the colour background. Blur and dim keep text readable.">{(id) => (
          <select id={id} className={inputCls} value={bi?.asset ?? ''} onChange={(e) => updateDoc({ bgImage: e.target.value ? { asset: e.target.value, blur: bi?.blur ?? 6, dim: bi?.dim ?? 0.35 } : null })}>
            <option value="">None</option>
            {imgs.map(([key, a]) => <option key={key} value={key}>{a.name}</option>)}
          </select>)}</Labelled>
        {imgs.length === 0 && <p className="text-xs text-faint">Add an image first (Tools → Images).</p>}
        {bi && <>
          <Slider label="Blur" value={bi.blur ?? 0} min={0} max={30} onChange={(v) => updateDoc({ bgImage: { ...bi, blur: v } }, false)} onCommit={() => updateDoc({})} />
          <Slider label="Dim" value={Math.round((bi.dim ?? 0) * 100)} min={0} max={90} format={(v) => `${v} %`} onChange={(v) => updateDoc({ bgImage: { ...bi, dim: v / 100 } }, false)} onCommit={() => updateDoc({})} />
          <Labelled label="Look">{(id) => <select id={id} className={inputCls} value={bi.look ?? 'natural'} onChange={(e) => updateDoc({ bgImage: { ...bi, look: e.target.value === 'natural' ? null : e.target.value } })}>{Object.entries(LOOKS).map(([key, x]) => <option key={key} value={key}>{x.name}</option>)}</select>}</Labelled>
          <div className="grid grid-cols-2 gap-2">
            <Slider label="Focus left–right" value={Math.round((bi.focusX ?? 0.5) * 100)} min={0} max={100} format={(v) => `${v} %`} onChange={(v) => updateDoc({ bgImage: { ...bi, focusX: v / 100 } }, false)} onCommit={() => updateDoc({})} />
            <Slider label="Focus top–bottom" value={Math.round((bi.focusY ?? 0.5) * 100)} min={0} max={100} format={(v) => `${v} %`} onChange={(v) => updateDoc({ bgImage: { ...bi, focusY: v / 100 } }, false)} onCommit={() => updateDoc({})} />
          </div>
        </>}
      </Section>
    </div>
  );
}

// ---------- layers (drag to reorder, Shift+click to select several) ----------
function Layers({ doc, ids, setSel, setDoc }) {
  const [dragId, setDragId] = useState(null);
  const [over, setOver] = useState(null);
  const patch = (id, p) => { const d = clone(doc); Object.assign(d.layers.find((l) => l.id === id), p); setDoc(d); };
  const moveTo = (id, target) => {
    if (id === target) return;
    const d = clone(doc); const i = d.layers.findIndex((l) => l.id === id); const [x] = d.layers.splice(i, 1);
    const j = d.layers.findIndex((l) => l.id === target); d.layers.splice(j + 1, 0, x); setDoc(d); // list is top-first, so "drop above" = after in the array
  };
  const step = (id, dir) => { const d = clone(doc); const i = d.layers.findIndex((l) => l.id === id); const j = i + dir; if (j < 0 || j >= d.layers.length) return; const [x] = d.layers.splice(i, 1); d.layers.splice(j, 0, x); setDoc(d); };
  const list = [...doc.layers].reverse();
  if (!list.length) return <p className="text-sm text-muted">No layers yet. Add one from the tools.</p>;
  return (
    <ol className="space-y-1" aria-label="Layers, top first">
      {list.map((l) => {
        const on = ids.includes(l.id);
        return (
          <li key={l.id} draggable onDragStart={(e) => { setDragId(l.id); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => { setDragId(null); setOver(null); }}
            onDragOver={(e) => { if (dragId) { e.preventDefault(); setOver(l.id); } }} onDrop={(e) => { e.preventDefault(); if (dragId) moveTo(dragId, l.id); setDragId(null); setOver(null); }}
            className={`flex items-center gap-1 rounded-lg border px-1.5 py-1 ${on ? 'border-navy bg-navy-50' : 'border-transparent hover:bg-paper'} ${over === l.id && dragId !== l.id ? 'border-t-electric border-t-2' : ''} ${dragId === l.id ? 'opacity-50' : ''}`}>
            <span aria-hidden="true" className="cursor-grab px-0.5 font-mono text-xs text-faint">⋮⋮</span>
            <button type="button" aria-pressed={l.visible !== false} title={l.visible === false ? 'Show' : 'Hide'} onClick={() => patch(l.id, { visible: l.visible === false })} className="grid h-7 w-7 shrink-0 place-items-center rounded text-xs text-muted hover:bg-white">
              {l.visible === false ? '◌' : '●'}<span className="sr-only">{l.visible === false ? `Show ${l.name}` : `Hide ${l.name}`}</span>
            </button>
            <button type="button" onClick={(e) => setSel(e.shiftKey ? (on ? ids.filter((x) => x !== l.id) : [...ids, l.id]) : [l.id])} aria-current={on ? 'true' : undefined} className="min-w-0 grow truncate text-left text-sm text-ink">
              {l.name ?? KIND_NAME[l.kind]} <span className="font-mono text-[0.625rem] text-faint">{KIND_NAME[l.kind]}</span>
            </button>
            <button type="button" aria-pressed={!!l.locked} onClick={() => patch(l.id, { locked: !l.locked })} className={`h-7 shrink-0 rounded px-1.5 text-xs hover:bg-white ${l.locked ? 'font-semibold text-navy' : 'text-faint'}`}>
              <span aria-hidden="true" className="font-mono text-[0.625rem]">{l.locked ? 'Locked' : 'Lock'}</span><span className="sr-only">{l.locked ? `Unlock ${l.name}` : `Lock ${l.name}`}</span>
            </button>
            {on && <>
              <button type="button" onClick={() => step(l.id, 1)} className="grid h-7 w-7 shrink-0 place-items-center rounded text-xs hover:bg-white" title="Bring forward"><span aria-hidden="true">▲</span><span className="sr-only">Bring {l.name} forward</span></button>
              <button type="button" onClick={() => step(l.id, -1)} className="grid h-7 w-7 shrink-0 place-items-center rounded text-xs hover:bg-white" title="Send backward"><span aria-hidden="true">▼</span><span className="sr-only">Send {l.name} backward</span></button>
            </>}
          </li>
        );
      })}
    </ol>
  );
}

// ---------- whole-image adjustments ----------
function Adjust({ doc, updateDoc, images }) {
  const a = { ...DEFAULT_ADJUST, ...doc.adjust };
  const [live, setLive] = useState(null);
  const A = live ?? a;
  const slide = (p) => { const nx = { ...A, ...p }; setLive(nx); updateDoc({ adjust: nx }, false); };
  const commit = () => { if (live) { updateDoc({ adjust: live }, true); setLive(null); } };
  // Auto contrast: measure the luminance spread of the render and stretch it towards the full range.
  const auto = () => {
    const c = drawDoc(document.createElement('canvas'), { ...doc, adjust: DEFAULT_ADJUST }, images, { scale: 320 / doc.w, read: true });
    const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
    const lum = []; for (let i = 0; i < d.length; i += 16) lum.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
    lum.sort((x, y) => x - y);
    const spread = Math.max(1, lum[Math.floor(lum.length * 0.98)] - lum[Math.floor(lum.length * 0.02)]);
    const contrast = Math.round(Math.min(160, Math.max(100, (235 / spread) * 100)));
    updateDoc({ adjust: { ...a, contrast } });
    toast(contrast > 100 ? `Contrast set to ${contrast} % (the image used ${Math.round((spread / 255) * 100)} % of the tonal range).` : 'The image already uses the full tonal range; no change.');
  };
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Applies to the whole thumbnail, including text.</p>
      {[['brightness', 'Brightness', 50, 150, '%'], ['contrast', 'Contrast', 50, 160, '%'], ['saturate', 'Saturation', 0, 200, '%'], ['exposure', 'Exposure', -1, 1, 'EV', 0.05], ['sharpen', 'Sharpness', 0, 100, ''], ['blur', 'Blur', 0, 10, 'px', 0.5]].map(([key, n, mn, mx, u, st]) => (
        <Slider key={key} label={n} value={A[key]} min={mn} max={mx} step={st ?? 1} format={(v) => `${key === 'exposure' && v > 0 ? '+' : ''}${v}${u ? ` ${u}` : ''}`} onChange={(v) => slide({ [key]: v })} onCommit={commit} />
      ))}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={btn.small} onClick={auto}>Auto contrast</button>
        <button type="button" className={btn.small} onClick={() => updateDoc({ adjust: { ...DEFAULT_ADJUST } })}>Reset</button>
      </div>
    </div>
  );
}

// ---------- on-device tools for a photo ----------
function SmartTools({ l, assets, update, doc, setDoc, vision }) {
  const [busy, setBusy] = useState(null);
  const a = assets?.[l.asset];
  if (!a || !vision) return null;
  const faces = a.faces;
  const inDoc = faces?.length ? faces.map((f) => imageBoxToDoc(l, a.w, a.h, f)) : [];
  const covered = facesInDoc(doc, assets).some((f) => doc.layers.some((t) => t.kind === 'text' && t.role !== 'brand' && t.visible !== false && overlaps(t, f.box)));
  const run = async (name, fn) => { setBusy(name); try { await fn(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(null); } };
  const drawn = a.w ? Math.max(l.w / (a.w * (l.crop?.w ?? 1)), l.h / (a.h * (l.crop?.h ?? 1))) : 1;
  return (
    <div className="rounded-xl border border-line bg-paper p-3">
      <p className="label-mono text-faint">Smart tools · on this device</p>
      <p className="mt-1 text-xs text-muted" aria-live="polite">
        {a.facesStatus === 'checking' || busy === 'detect' ? 'Looking for faces…' : faces ? (faces.length ? `${faces.length} face${faces.length === 1 ? '' : 's'} found${inDoc.some((b) => !b) ? ', one is outside this frame' : inDoc.some((b) => b?.cut) ? ', partly cropped' : ''}.` : 'No face found in this image.') : 'Faces not checked yet.'}
        {a.cutoutOf ? ' Background removed.' : ''}
        {a.w ? ` ${a.w}×${a.h} px${drawn > 1.5 ? `, drawn at ${drawn.toFixed(1)}× (soft)` : ''}${a.upscaledFrom ? `, upscaled ×${a.upscaledFrom.factor}` : ''}.` : ''}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {!faces && <button type="button" className={btn.small} disabled={!!busy} onClick={() => run('detect', () => vision.detect(l.asset))}>Find faces</button>}
        {faces?.length > 0 && <button type="button" className={btn.small} disabled={!!busy || (l.fit ?? 'cover') !== 'cover'} onClick={() => update(focusOnFace(l, a.w, a.h, faces[0]))}>Frame the face</button>}
        {!a.cutoutOf && <button type="button" className={btn.small} disabled={!!busy} onClick={() => run('cut', async () => { const id = await vision.cutout(l.asset); if (id) { update({ asset: id, sourceAsset: l.asset, name: `${l.name} (cut out)` }); toast('Background removed on this device. The canvas background now shows behind the person.'); } })}>{busy === 'cut' ? 'Cutting out…' : 'Remove background'}</button>}
        {a.cutoutOf && <button type="button" className={btn.small} onClick={() => update({ asset: a.cutoutOf, sourceAsset: null, name: String(l.name).replace(/ \(cut out\)$/, '') })}>Restore background</button>}
        <button type="button" className={btn.small} disabled={!!busy} onClick={() => run('up', async () => { const id = await vision.upscale(l.asset); if (id) update({ asset: id }); })}>{busy === 'up' ? 'Upscaling…' : 'Upscale (AI)'}</button>
        {covered && <button type="button" className={btn.small} onClick={() => setDoc(clearFaces(doc, assets))}>Move text off faces</button>}
      </div>
    </div>
  );
}
const overlaps = (t, f) => { const b = bounds(t); return b.x < f.x + f.w && f.x < b.x + b.w && b.y < f.y + f.h && f.y < b.y + b.h; };

// ---------- shortcuts ----------
function Shortcuts({ onClose }) {
  const rows = [
    ['Select', 'Click · Shift+click adds · Ctrl+A all · Esc none'], ['Move', 'Drag · arrows (Shift ×10)'], ['Resize', 'Drag a handle · Shift keeps the shape'],
    ['Rotate', 'Drag the round handle · Shift snaps to 15°'], ['Edit text', 'Double-click it · Enter done · Shift+Enter new line · Esc cancel'],
    ['Undo / redo', 'Ctrl+Z · Ctrl+Shift+Z or Ctrl+Y'], ['Copy / cut / paste', 'Ctrl+C · Ctrl+X · Ctrl+V (also pastes an image)'], ['Duplicate', 'Ctrl+D'],
    ['Order', '] forward · [ backward · Shift+] front · Shift+[ back'], ['Delete', 'Delete or Backspace'], ['Zoom', 'Ctrl+wheel · Ctrl++ · Ctrl+− · Ctrl+0 fit'],
    ['Add an image', 'Drop a file on the canvas, or paste it'], ['Commands', 'Ctrl+K or / (type what you want to do)'], ['Focus mode', 'Esc leaves it (with nothing selected)'], ['This list', '?'],
  ];
  return (
    <Modal title="Keyboard shortcuts" eyebrow="Thumbnail Studio" onClose={onClose}>
      <dl className="divide-y divide-line">{rows.map(([k, v]) => <div key={k} className="grid grid-cols-[9rem_1fr] gap-3 py-2 text-sm"><dt className="font-semibold text-ink">{k}</dt><dd className="text-muted">{v}</dd></div>)}</dl>
    </Modal>
  );
}

// ---------- S-7 versions: named snapshots, restore, and a before/after compare slider ----------
function Versions({ versions, doc, images }) {
  const [name, setName] = useState('');
  const [compare, setCompare] = useState(null);
  const when = (at) => new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <div className="space-y-4">
      <div className="flex items-end gap-2">
        <Labelled label="Save this state as a version" className="grow">{(id) => <input id={id} className={inputCls} value={name} placeholder="e.g. before feedback" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { versions.save(name.trim()); setName(''); } }} />}</Labelled>
        <button type="button" className={btn.small} onClick={() => { versions.save(name.trim()); setName(''); toast('Version saved.'); }}>Save version</button>
      </div>
      {versions.list.length ? (
        <ol className="space-y-1.5" aria-label="Versions, newest first">
          {versions.list.map((v) => (
            <li key={v.id} className="rounded-lg border border-line p-2">
              <p className="truncate text-sm font-semibold text-ink">{v.name}</p>
              <p className="font-mono text-[0.625rem] text-faint">{when(v.at)} · {v.doc.layers.length} layers</p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                <button type="button" className={btn.small} onClick={() => setCompare(v)}>Compare</button>
                <button type="button" className={btn.small} onClick={() => versions.restore(v)}>Restore</button>
                <button type="button" className={btn.danger} onClick={() => versions.remove(v.id)}>Delete<span className="sr-only"> {v.name}</span></button>
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="text-sm text-muted">No versions yet. Save one before a big change, then compare or go back to it at any time.</p>}
      <p className="text-xs text-faint">Up to 20 per design, saved with the project.</p>
      {compare && <CompareModal a={compare.doc} aName={compare.name} b={doc} bName="Now" images={images} onClose={() => setCompare(null)} />}
    </div>
  );
}

function CompareModal({ a, aName, b, bName, images, onClose }) {
  const [pos, setPos] = useState(50);
  const ra = useRef(null); const rb = useRef(null);
  useEffect(() => {
    let off = false;
    Promise.all([ensureFonts(a), ensureFonts(b)]).then(() => {
      if (off) return;
      const w = Math.min(960, a.w);
      if (ra.current) drawDoc(ra.current, a, images, { scale: w / a.w });
      if (rb.current) drawDoc(rb.current, b, images, { scale: w / b.w });
    });
    return () => { off = true; };
  }, [a, b, images]);
  return (
    <Modal wide title="Compare versions" eyebrow={`${aName} ← → ${bName}`} onClose={onClose}>
      <div className="relative overflow-hidden rounded-xl bg-abyss" style={{ aspectRatio: `${b.w} / ${b.h}` }}>
        <canvas ref={rb} role="img" aria-label={bName} className="absolute inset-0 h-full w-full" />
        <canvas ref={ra} role="img" aria-label={aName} className="absolute inset-0 h-full w-full" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
        <span aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-electric" style={{ left: `${pos}%` }} />
        <span className="absolute left-2 top-2 rounded bg-ink/80 px-1.5 py-0.5 font-mono text-[0.625rem] text-paper">{aName}</span>
        <span className="absolute right-2 top-2 rounded bg-ink/80 px-1.5 py-0.5 font-mono text-[0.625rem] text-paper">{bName}</span>
      </div>
      <label className="mt-3 block"><span className="label-mono text-faint">Slide to compare</span>
        <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="mt-1 w-full accent-navy" />
      </label>
    </Modal>
  );
}

// ---------- S-9 command bar: type what you want to do ----------
function CommandBar({ commands, onClose }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef(null);
  useEffect(() => { input.current?.focus(); }, []);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = commands.filter(([name, group]) => words.every((w) => `${name} ${group}`.toLowerCase().includes(w))).slice(0, 40);
  const run = (c) => { onClose(); setTimeout(() => c[2](), 0); };
  useEffect(() => { setActive(0); }, [q]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-abyss/50 px-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Studio commands" className="w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-white shadow-lift">
        <input ref={input} role="combobox" aria-expanded="true" aria-controls="studio-cmds" aria-activedescendant={list[active] ? `cmd-${active}` : undefined} aria-label="Type a command"
          value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a command: remove background, anton, align left, zoom…"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(list.length - 1, a + 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
            if (e.key === 'Enter' && list[active]) { e.preventDefault(); run(list[active]); }
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
          }}
          className="w-full border-b border-line px-4 py-3 text-base text-ink outline-none placeholder:text-faint" />
        <ul id="studio-cmds" role="listbox" aria-label="Commands" className="max-h-80 overflow-y-auto p-1.5">
          {list.length ? list.map((c, i) => (
            <li key={`${c[1]}-${c[0]}`} id={`cmd-${i}`} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); run(c); }}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm ${i === active ? 'bg-navy text-paper' : 'text-ink'}`}>
              <span className="truncate">{c[0]}</span><span className={`shrink-0 font-mono text-[0.625rem] ${i === active ? 'text-electric' : 'text-faint'}`}>{c[1]}</span>
            </li>
          )) : <li className="px-3 py-6 text-center text-sm text-muted">No command matches “{q}”.</li>}
        </ul>
        <p className="border-t border-line px-4 py-2 text-[0.6875rem] text-faint">↑ ↓ to choose · Enter to run · Esc to close · opens with Ctrl+K or / in the editor</p>
      </div>
    </div>
  );
}
