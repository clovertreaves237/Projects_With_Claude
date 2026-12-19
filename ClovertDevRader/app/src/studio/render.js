// Thumbnail Studio renderer: a thumbnail is a *document* of layers (JSON) drawn with Canvas 2D.
// "Generate" (option A, approved 2026-12-18) builds a document from a concept, a style and an output size, using the
// brand template's layouts. It is rendered locally; it is not AI image generation, and the UI says so.
// The same document is what the editor changes, the evaluator measures and the export draws, so the exported file
// is always the edited image.
import { markSvg } from '../../../brand/mark.mjs';

// Fonts the canvas can use. The first three are the site's; the rest are self-hosted for the Studio only
// (studio/fonts.js, all SIL Open Font Licence, from Fontsource). `w` is the real weight range: static fonts are
// never asked for a weight they don't have (the browser would fake a smeared bold).
export const FONT_LIST = [
  { id: 'display', label: 'Bricolage Grotesque', family: '"Bricolage Grotesque Variable"', cat: 'Brand', w: [200, 800] },
  { id: 'sans', label: 'Public Sans', family: '"Public Sans Variable"', cat: 'Brand', w: [100, 900] },
  { id: 'mono', label: 'JetBrains Mono', family: '"JetBrains Mono Variable"', cat: 'Brand', w: [100, 800] },
  { id: 'anton', label: 'Anton', family: '"Anton"', cat: 'Impact', w: [400, 400] },
  { id: 'bebas', label: 'Bebas Neue', family: '"Bebas Neue"', cat: 'Impact', w: [400, 400] },
  { id: 'archivo-black', label: 'Archivo Black', family: '"Archivo Black"', cat: 'Impact', w: [400, 400] },
  { id: 'oswald', label: 'Oswald', family: '"Oswald Variable"', cat: 'Condensed', w: [200, 700] },
  { id: 'montserrat', label: 'Montserrat', family: '"Montserrat Variable"', cat: 'Sans', w: [100, 900] },
  { id: 'poppins', label: 'Poppins', family: '"Poppins"', cat: 'Sans', w: [400, 900], steps: [400, 600, 700, 800, 900] },
  { id: 'inter', label: 'Inter', family: '"Inter Variable"', cat: 'Sans', w: [100, 900] },
  { id: 'space-grotesk', label: 'Space Grotesk', family: '"Space Grotesk Variable"', cat: 'Sans', w: [300, 700] },
  { id: 'playfair', label: 'Playfair Display', family: '"Playfair Display Variable"', cat: 'Serif', w: [400, 900] },
  { id: 'roboto-slab', label: 'Roboto Slab', family: '"Roboto Slab Variable"', cat: 'Serif', w: [100, 900] },
];
const FALLBACK = { mono: 'Consolas, monospace', playfair: 'Georgia, serif', 'roboto-slab': 'Georgia, serif' };
export const FONTS = Object.fromEntries(FONT_LIST.map((f) => [f.id, `${f.family}, ${FALLBACK[f.id] ?? '"Segoe UI", system-ui, sans-serif'}`]));
export const fontOf = (id) => FONT_LIST.find((f) => f.id === id) ?? FONT_LIST[0];
// The weight a font can really draw: clamped to its range, snapped to its static steps.
export function realWeight(id, w = 700) {
  const f = fontOf(id); const c = Math.min(f.w[1], Math.max(f.w[0], w));
  return f.steps ? f.steps.reduce((a, b) => (Math.abs(b - c) < Math.abs(a - c) ? b : a)) : c;
}
// Loads every font + weight a document uses (fonts are fetched only when a design needs them).
export function ensureFonts(doc) {
  const want = new Set();
  for (const l of doc?.layers ?? []) if (l.kind === 'text' && l.visible !== false) want.add(`${realWeight(l.font, l.weight ?? 700)} 40px ${FONTS[l.font] ?? FONTS.display}`);
  return Promise.all([...want].map((f) => document.fonts.load(f).catch(() => null)));
}
// Brand palette (index.css) plus the two signal colours the existing thumbnail template uses for ✕ / ✓.
export const PALETTE = [
  ['#F9FAFB', 'Paper'], ['#0E1530', 'Ink'], ['#FBBF24', 'Electric'], ['#1E3A8A', 'Navy'], ['#13265F', 'Navy 900'],
  ['#0A1438', 'Abyss'], ['#111E4C', 'Abyss 2'], ['#DCE4F6', 'Navy 100'], ['#4A5672', 'Muted'], ['#F87171', 'Signal red'], ['#34D399', 'Signal green'],
];

let fontsReady;
export function loadFonts() {
  fontsReady ??= Promise.all([
    document.fonts.load(`700 40px ${FONTS.display}`), document.fonts.load(`600 40px ${FONTS.sans}`), document.fonts.load(`500 40px ${FONTS.mono}`),
  ]).catch(() => null);
  return fontsReady;
}

// ---------- images ----------
const cache = new Map();
export function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (cache.has(src)) return cache.get(src);
  const p = new Promise((resolve) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => resolve(null); i.src = src; });
  cache.set(src, p);
  return p;
}
const MARK_SRC = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markSvg({ id: 'studio' }))}`;
// Resolves every image a document needs: { [assetId]: HTMLImageElement, __mark }.
export async function loadDocImages(doc, assets = {}) {
  const ids = [...new Set([...doc.layers.filter((l) => (l.kind === 'image' || l.kind === 'screen') && l.asset).map((l) => l.asset), doc.bgImage?.asset].filter(Boolean))];
  const out = { __mark: await loadImage(MARK_SRC) };
  await Promise.all(ids.map(async (id) => { out[id] = await loadImage(assets[id]?.src); }));
  return out;
}

// ---------- ids and helpers ----------
let n = 0;
export const uid = (p = 'l') => `${p}${Date.now().toString(36)}${(n++).toString(36)}`;
const clone = (x) => JSON.parse(JSON.stringify(x));
export { clone };

let measureCtx;
const mctx = () => (measureCtx ??= document.createElement('canvas').getContext('2d'));
const supportsSpacing = () => 'letterSpacing' in mctx();

function setFont(ctx, l) {
  ctx.font = `${l.italic ? 'italic ' : ''}${realWeight(l.font, l.weight ?? 700)} ${l.size}px ${FONTS[l.font] ?? FONTS.display}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(l.tracking ?? 0) * l.size}px`;
}
const textOf = (l) => (l.upper ? String(l.text ?? '').toUpperCase() : String(l.text ?? ''));

// Wraps a text layer into lines inside its width. Returns lines with widths, line height and total height.
export function textLayout(l, ctx = mctx()) {
  setFont(ctx, l);
  const extra = supportsSpacing() ? 0 : (l.tracking ?? 0) * l.size;
  const w = (s) => ctx.measureText(s).width + extra * s.length;
  const lines = [];
  for (const para of textOf(l).split('\n')) {
    let cur = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && w(next) > l.w) { lines.push(cur); cur = word; } else cur = next;
    }
    lines.push(cur);
  }
  const lineH = l.size * (l.lineHeight ?? 1);
  return { lines: lines.map((t) => ({ t, w: w(t) })), lineH, height: lines.length * lineH, width: Math.max(0, ...lines.map((t) => w(t))), measure: w };
}

// Largest size (≤ max) at which `text` fits in `maxW` on at most `maxLines` lines without breaking a word.
export function fitSize(text, maxW, maxLines, max, min, base) {
  for (let s = max; s >= min; s -= Math.max(1, s * 0.04)) {
    const l = { ...base, text, size: s, w: maxW };
    const lay = textLayout(l);
    if (lay.lines.length <= maxLines && lay.width <= maxW + 0.5) return Math.floor(s);
  }
  return Math.floor(min);
}

// Bounds of a layer in document pixels (text uses its measured height).
export const codeHeight = (l) => { const n = String(l.code ?? '').split('\n').length; return l.size * 1.1 * 2 + l.size * 1.4 + n * l.size * 1.55; };
export function bounds(l) {
  if (l.kind === 'code') return { x: l.x, y: l.y, w: l.w, h: codeHeight(l) };
  if (l.kind === 'text') { const lay = textLayout(l); return { x: l.x, y: l.y, w: l.w, h: Math.max(lay.height, l.size), ink: lay }; }
  return { x: l.x, y: l.y, w: l.w, h: l.h };
}
// Where the glyphs actually are (for contrast sampling and safe-area checks): narrower than the box when left/right aligned.
export function inkBounds(l) {
  if (l.kind !== 'text') return bounds(l);
  const lay = textLayout(l);
  const w = Math.min(l.w, lay.width);
  const x = l.align === 'center' ? l.x + (l.w - w) / 2 : l.align === 'right' ? l.x + l.w - w : l.x;
  return { x, y: l.y, w, h: lay.height };
}

// ---------- drawing ----------
function rrect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r || 0, w / 2, h / 2));
  ctx.beginPath(); ctx.moveTo(x + rr, y); ctx.arcTo(x + w, y, x + w, y + h, rr); ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr); ctx.arcTo(x, y, x + w, y, rr); ctx.closePath();
}

function paintFill(ctx, f, x, y, w, h) {
  if (!f || f.type === 'solid') return f?.colors?.[0] ?? f;
  const c = f.colors ?? ['#1E3A8A', '#0A1438'];
  let g;
  if (f.type === 'radial') {
    const cx = x + w * (f.cx ?? 0.5); const cy = y + h * (f.cy ?? 0.5);
    g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(w, h) * (f.r ?? 0.85));
  } else {
    const a = ((f.angle ?? 135) - 90) * (Math.PI / 180); const len = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a));
    const cx = x + w / 2; const cy = y + h / 2;
    g = ctx.createLinearGradient(cx - (Math.cos(a) * len) / 2, cy - (Math.sin(a) * len) / 2, cx + (Math.cos(a) * len) / 2, cy + (Math.sin(a) * len) / 2);
  }
  c.forEach((col, i) => g.addColorStop(f.stops?.[i] ?? (c.length === 1 ? 0 : i / (c.length - 1)), col));
  return g;
}

// Which words get the accent colour: the chosen word numbers, or (older designs) the last word.
export function accentSet(l, count) {
  if (!l.accent) return new Set();
  if (Array.isArray(l.accentWords)) return new Set(l.accentWords);
  return new Set([count - 1]);
}
// The colour a text layer reads as (for contrast): its fill, the middle of a gradient, or the outline when hollow.
export function textColor(l) {
  if (l.hollow) return l.outline?.color ?? l.color;
  return l.gradient?.[0] ?? l.color;
}

function drawText(ctx, l) {
  const lay = textLayout(l, ctx);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  if (l.bg) {
    const ib = inkBounds(l); const p = l.size * 0.3;
    ctx.fillStyle = l.bg; rrect(ctx, ib.x - p, ib.y - p * 0.5, ib.w + p * 2, ib.h + p, l.size * 0.25); ctx.fill();
  }
  const lineX = (line) => (l.align === 'center' ? l.x + (l.w - line.w) / 2 : l.align === 'right' ? l.x + l.w - line.w : l.x);
  // Highlighter marker: a band behind each line, like a pen stroke under the words.
  if (l.marker) {
    ctx.fillStyle = l.marker;
    lay.lines.forEach((line, i) => { const y = l.y + i * lay.lineH; const p = l.size * 0.12; rrect(ctx, lineX(line) - p, y + lay.lineH * 0.18, line.w + p * 2, lay.lineH * 0.72, l.size * 0.08); ctx.fill(); });
  }
  const all = lay.lines.map((x) => x.t).join(' ').split(' ');
  const accents = accentSet(l, all.length);
  let grad = null;
  if (l.gradient?.length === 2) { grad = ctx.createLinearGradient(0, l.y, 0, l.y + lay.height); grad.addColorStop(0, l.gradient[0]); grad.addColorStop(1, l.gradient[1]); }
  let wi = 0;
  lay.lines.forEach((line, i) => {
    const y = l.y + i * lay.lineH + lay.lineH / 2;
    let x = lineX(line);
    const ws = line.t.split(' ');
    ws.forEach((word, k) => {
      const piece = k < ws.length - 1 ? `${word} ` : word;
      const color = accents.has(wi) ? l.accent : (grad ?? l.color);
      if (l.shadow) { ctx.shadowColor = l.shadow.color ?? 'rgba(0,0,0,.5)'; ctx.shadowBlur = l.shadow.blur ?? l.size * 0.2; ctx.shadowOffsetY = l.shadow.y ?? l.size * 0.05; }
      const ow = l.outline?.width || (l.hollow ? l.size * 0.035 : 0);
      if (ow) {
        ctx.lineJoin = 'round'; ctx.strokeStyle = l.hollow && accents.has(wi) ? l.accent : (l.outline?.color ?? '#0A1438'); ctx.lineWidth = l.hollow ? ow : ow * 2;
        ctx.strokeText(piece, x, y);
        ctx.shadowColor = 'transparent';
      }
      if (!l.hollow) { ctx.fillStyle = color; ctx.fillText(piece, x, y); }
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      x += lay.measure(piece);
      wi += 1;
    });
  });
}

// Photo "looks": named filter recipes for one-click colour grading (applied before the per-image adjustments).
export const LOOKS = {
  natural: { name: 'Natural', f: '' },
  vivid: { name: 'Vivid', f: 'saturate(135%) contrast(108%)' },
  punchy: { name: 'Punchy', f: 'contrast(125%) saturate(120%) brightness(103%)' },
  cinematic: { name: 'Cinematic', f: 'contrast(118%) saturate(80%) sepia(12%)' },
  mono: { name: 'Mono', f: 'grayscale(100%) contrast(115%)' },
  warm: { name: 'Warm', f: 'sepia(25%) saturate(115%)' },
  cool: { name: 'Cool', f: 'hue-rotate(-12deg) saturate(110%) brightness(102%)' },
  fade: { name: 'Faded', f: 'contrast(85%) brightness(108%) saturate(85%)' },
};
export const BLENDS = [['source-over', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['soft-light', 'Soft light'], ['luminosity', 'Luminosity']];

const imgFilter = (l, scale = 1) => {
  const a = l.adjust ?? {};
  const look = LOOKS[l.look]?.f ?? '';
  const adj = `brightness(${a.brightness ?? 100}%) contrast(${a.contrast ?? 100}%) saturate(${a.saturate ?? 100}%) blur(${(a.blur ?? 0) * (l.w / 400) * scale}px)`;
  return `${look} ${adj}`.trim();
};

// The image as it appears in its frame (crop, fit, focus, mirror, filters) on its own canvas at `sc` px per doc px.
function frameCanvas(img, l, sc) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(l.w * sc)); c.height = Math.max(1, Math.round(l.h * sc));
  const x = c.getContext('2d');
  const cr = l.crop ?? { x: 0, y: 0, w: 1, h: 1 };
  let sx = img.naturalWidth * cr.x; let sy = img.naturalHeight * cr.y; let sw = img.naturalWidth * cr.w; let sh = img.naturalHeight * cr.h;
  let dx = 0; let dy = 0; let dw = c.width; let dh = c.height;
  if ((l.fit ?? 'cover') === 'cover') {
    const boxR = l.w / l.h; const srcR = sw / sh;
    if (srcR > boxR) { const nw = sh * boxR; sx += (sw - nw) * (l.focusX ?? 0.5); sw = nw; } else { const nh = sw / boxR; sy += (sh - nh) * (l.focusY ?? 0.5); sh = nh; }
  } else { const s = Math.min(c.width / sw, c.height / sh); dw = sw * s; dh = sh * s; dx = (c.width - dw) / 2; dy = (c.height - dh) / 2; }
  if (l.flip || l.flipY) { x.translate(l.flip ? c.width : 0, l.flipY ? c.height : 0); x.scale(l.flip ? -1 : 1, l.flipY ? -1 : 1); }
  if ('filter' in x) x.filter = imgFilter(l, sc);
  x.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  if (l.radius) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in'; x.fillStyle = '#000'; rrect(x, 0, 0, c.width, c.height, l.radius * sc); x.fill(); }
  return c;
}

// Sticker outline: the image's own silhouette, grown by `width` in `color`, drawn behind it (great on cutouts).
function stickered(frame, width, color) {
  const p = Math.max(1, Math.round(width)); const out = document.createElement('canvas'); out.width = frame.width + p * 2; out.height = frame.height + p * 2;
  const sil = document.createElement('canvas'); sil.width = frame.width; sil.height = frame.height;
  const s = sil.getContext('2d'); s.drawImage(frame, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = color; s.fillRect(0, 0, sil.width, sil.height);
  const o = out.getContext('2d');
  const steps = Math.max(16, Math.min(48, p * 2));
  for (let i = 0; i < steps; i++) { const a = (i / steps) * Math.PI * 2; o.drawImage(sil, p + Math.cos(a) * p, p + Math.sin(a) * p); }
  o.drawImage(frame, p, p);
  return out;
}

function drawImage(ctx, l, img) {
  if (!img) {
    ctx.save(); rrect(ctx, l.x, l.y, l.w, l.h, l.radius ?? 0); ctx.clip();
    ctx.fillStyle = 'rgba(249,250,251,.08)'; ctx.fillRect(l.x, l.y, l.w, l.h);
    ctx.fillStyle = 'rgba(249,250,251,.6)'; ctx.font = `600 ${Math.max(12, l.w * 0.05)}px ${FONTS.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Image missing', l.x + l.w / 2, l.y + l.h / 2);
    ctx.restore(); return;
  }
  const sc = Math.max(0.05, Math.abs(ctx.getTransform().a));
  let frame = frameCanvas(img, l, sc);
  let ox = 0;
  if (l.sticker?.width) { frame = stickered(frame, l.sticker.width * sc, l.sticker.color ?? '#F9FAFB'); ox = l.sticker.width; }
  ctx.save();
  if (l.shadow) { ctx.shadowColor = l.shadow.color ?? 'rgba(10,20,56,.55)'; ctx.shadowBlur = (l.shadow.blur ?? l.w * 0.04) * sc; ctx.shadowOffsetY = (l.shadow.y ?? l.w * 0.015) * sc; }
  ctx.drawImage(frame, l.x - ox, l.y - ox, l.w + ox * 2, l.h + ox * 2);
  ctx.restore();
  if (l.border?.width) { ctx.strokeStyle = l.border.color; ctx.lineWidth = l.border.width; rrect(ctx, l.x, l.y, l.w, l.h, l.radius ?? 0); ctx.stroke(); }
}

function drawShape(ctx, l) {
  ctx.save();
  if (l.glow) { ctx.shadowColor = l.glow; ctx.shadowBlur = Math.min(l.w, l.h) * 0.25; }
  const fill = l.fill ? paintFill(ctx, l.fill, l.x, l.y, l.w, l.h) : null;
  if (l.shape === 'ellipse') { ctx.beginPath(); ctx.ellipse(l.x + l.w / 2, l.y + l.h / 2, l.w / 2, l.h / 2, 0, 0, Math.PI * 2); }
  else if (l.shape === 'ring') {
    ctx.beginPath(); const r = Math.min(l.w, l.h) / 2 - (l.strokeW ?? 8) / 2; const from = -Math.PI / 2;
    ctx.arc(l.x + l.w / 2, l.y + l.h / 2, r, from, from + (Math.PI * 2 * (l.arc ?? 100)) / 100);
    ctx.lineCap = 'round'; ctx.strokeStyle = l.stroke ?? '#FBBF24'; ctx.lineWidth = l.strokeW ?? 8; ctx.stroke(); ctx.restore(); return;
  } else if (l.shape === 'arrow') {
    const x1 = l.x; const y1 = l.y + l.h / 2; const x2 = l.x + l.w; const hw = Math.min(l.h / 2, l.w * 0.3);
    ctx.beginPath(); ctx.moveTo(x1, y1 - l.h * 0.12); ctx.lineTo(x2 - hw, y1 - l.h * 0.12); ctx.lineTo(x2 - hw, l.y); ctx.lineTo(x2, y1);
    ctx.lineTo(x2 - hw, l.y + l.h); ctx.lineTo(x2 - hw, y1 + l.h * 0.12); ctx.lineTo(x1, y1 + l.h * 0.12); ctx.closePath();
  } else rrect(ctx, l.x, l.y, l.w, l.h, l.radius ?? 0);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.shadowColor = 'transparent';
  if (l.stroke && l.strokeW) { ctx.strokeStyle = l.stroke; ctx.lineWidth = l.strokeW; ctx.stroke(); }
  ctx.restore();
}

function drawCode(ctx, l) {
  const lines = String(l.code ?? '').split('\n');
  const p = l.size * 1.1; const lh = l.size * 1.55;
  const h = codeHeight(l);
  ctx.save();
  if (l.rot) { ctx.translate(l.x + l.w / 2, l.y + h / 2); ctx.rotate((l.rot * Math.PI) / 180); ctx.translate(-(l.x + l.w / 2), -(l.y + h / 2)); }
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = l.size * 2; ctx.shadowOffsetY = l.size * 0.6;
  ctx.fillStyle = 'rgba(6,13,41,.92)'; rrect(ctx, l.x, l.y, l.w, h, l.size * 0.6); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(249,250,251,.15)'; ctx.lineWidth = Math.max(1, l.size * 0.06); ctx.stroke();
  ['#F87171', '#FBBF24', '#34D399'].forEach((c, i) => { ctx.fillStyle = c; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(l.x + p + i * l.size * 0.9, l.y + p + l.size * 0.25, l.size * 0.28, 0, Math.PI * 2); ctx.fill(); });
  ctx.globalAlpha = 1;
  ctx.font = `500 ${l.size}px ${FONTS.mono}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.textBaseline = 'middle';
  const hot = l.hot ?? (lines.length > 2 ? 1 : 0);
  lines.forEach((t, i) => {
    const y = l.y + p + l.size * 1.4 + i * lh;
    if (i === hot) { ctx.fillStyle = 'rgba(251,191,36,.15)'; rrect(ctx, l.x + p * 0.6, y, l.w - p * 1.2, lh, l.size * 0.25); ctx.fill(); }
    ctx.fillStyle = i === hot ? '#FBBF24' : 'rgba(249,250,251,.85)';
    ctx.fillText(t || ' ', l.x + p, y + lh / 2);
  });
  ctx.restore();
}

function drawScreen(ctx, l, img) {
  const r = l.w * 0.035; const dark = l.dark !== false;
  ctx.save();
  if (!l.bad) { ctx.shadowColor = 'rgba(251,191,36,.3)'; ctx.shadowBlur = l.w * 0.12; }
  ctx.fillStyle = dark ? (l.bad ? 'rgba(249,250,251,.06)' : 'rgba(249,250,251,.09)') : (l.bad ? '#EEF2FB' : '#DCE4F6');
  rrect(ctx, l.x, l.y, l.w, l.h, r); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = l.bad ? (dark ? 'rgba(249,250,251,.15)' : 'rgba(14,21,48,.2)') : '#FBBF24'; ctx.lineWidth = l.bad ? Math.max(1, l.w * 0.003) : l.w * 0.009; ctx.stroke();
  ctx.save(); rrect(ctx, l.x, l.y, l.w, l.h, r); ctx.clip();
  if (img) { const s = Math.max(l.w / img.naturalWidth, l.h / img.naturalHeight); ctx.drawImage(img, l.x, l.y, img.naturalWidth * s, img.naturalHeight * s); }
  else {
    // Schematic dashboard: even and calm when good, uneven and grey when not.
    const pad = l.w * 0.05; const c = dark ? (l.bad ? 'rgba(249,250,251,.25)' : 'rgba(249,250,251,.7)') : (l.bad ? 'rgba(14,21,48,.2)' : 'rgba(30,58,138,.55)');
    const a = l.bad ? c : '#FBBF24';
    ctx.fillStyle = dark ? 'rgba(249,250,251,.15)' : 'rgba(30,58,138,.12)'; ctx.fillRect(l.x + pad, l.y + pad, l.w * 0.16, l.h - pad * 2);
    const cx = l.x + pad * 1.6 + l.w * 0.16; const cw = l.w - (cx - l.x) - pad;
    ctx.fillStyle = c; rrect(ctx, cx, l.y + pad, cw * (l.bad ? 0.7 : 0.45), l.h * (l.bad ? 0.09 : 0.07), 3); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const bw = (cw - pad) / 3; const bh = l.h * (l.bad ? 0.14 + i * 0.05 : 0.18);
      ctx.fillStyle = i === 0 ? a : c; ctx.globalAlpha = l.bad ? 0.55 + i * 0.1 : 0.9;
      rrect(ctx, cx + i * (bw + pad / 2), l.y + pad + l.h * 0.15 + (l.bad ? i * l.h * 0.03 : 0), bw, bh, 3); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = dark ? 'rgba(249,250,251,.18)' : 'rgba(30,58,138,.1)';
    rrect(ctx, cx, l.y + l.h * 0.45, cw, l.h * 0.45, 3); ctx.fill();
  }
  ctx.restore();
  // ✓ / ✕ badge
  const b = l.w * 0.09; const bx = l.x + l.w - b * 1.3; const by = l.y + l.h - b * 1.3;
  ctx.fillStyle = l.bad ? '#F87171' : '#FBBF24'; ctx.beginPath(); ctx.arc(bx + b / 2, by + b / 2, b / 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0E1530'; ctx.font = `800 ${b * 0.55}px ${FONTS.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(l.bad ? '✕' : '✓', bx + b / 2, by + b / 2 + b * 0.03);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawLayer(ctx, l, images) {
  if (l.visible === false) return;
  ctx.save();
  ctx.globalAlpha = l.opacity ?? 1;
  if (l.blend && l.blend !== 'source-over') ctx.globalCompositeOperation = l.blend;
  if (l.rot && l.kind !== 'code') { const b = bounds(l); ctx.translate(b.x + b.w / 2, b.y + b.h / 2); ctx.rotate((l.rot * Math.PI) / 180); ctx.translate(-(b.x + b.w / 2), -(b.y + b.h / 2)); }
  if (l.kind === 'text') drawText(ctx, l);
  else if (l.kind === 'image') drawImage(ctx, l, images?.[l.asset]);
  else if (l.kind === 'shape') drawShape(ctx, l);
  else if (l.kind === 'gradient') { ctx.fillStyle = paintFill(ctx, l.fill, l.x, l.y, l.w, l.h); ctx.fillRect(l.x, l.y, l.w, l.h); }
  else if (l.kind === 'code') drawCode(ctx, l);
  else if (l.kind === 'screen') drawScreen(ctx, l, images?.[l.asset]);
  else if (l.kind === 'mark' && images?.__mark) ctx.drawImage(images.__mark, l.x, l.y, l.w, l.h);
  ctx.restore();
}

// Background: colour or gradient, then an optional photo (background replacement: blur and dim keep text readable),
// the dot grid, and a vignette that darkens the edges to pull the eye inwards.
export function drawBackground(ctx, doc, images) {
  ctx.fillStyle = paintFill(ctx, doc.bg, 0, 0, doc.w, doc.h); ctx.fillRect(0, 0, doc.w, doc.h);
  const bi = doc.bgImage; const img = bi?.asset && images?.[bi.asset];
  if (img) {
    const l = { x: -doc.w * 0.02, y: -doc.h * 0.02, w: doc.w * 1.04, h: doc.h * 1.04, fit: 'cover', focusX: bi.focusX ?? 0.5, focusY: bi.focusY ?? 0.5, look: bi.look, adjust: { blur: bi.blur ?? 0 } };
    drawImage(ctx, l, img);
    if (bi.dim) { ctx.fillStyle = `rgba(10,20,56,${bi.dim})`; ctx.fillRect(0, 0, doc.w, doc.h); }
  }
  if (doc.dots) {
    const s = doc.w * 0.022; ctx.fillStyle = doc.bg?.colors?.[0] === '#F9FAFB' ? 'rgba(14,21,48,.08)' : 'rgba(249,250,251,.08)';
    for (let y = s / 2; y < doc.h; y += s) for (let x = s / 2; x < doc.w; x += s) { ctx.beginPath(); ctx.arc(x, y, Math.max(1, doc.w / 1280), 0, Math.PI * 2); ctx.fill(); }
  }
  if (doc.vignette) {
    const g = ctx.createRadialGradient(doc.w / 2, doc.h / 2, Math.min(doc.w, doc.h) * 0.35, doc.w / 2, doc.h / 2, Math.hypot(doc.w, doc.h) * 0.6);
    g.addColorStop(0, 'rgba(10,20,56,0)'); g.addColorStop(1, `rgba(10,20,56,${doc.vignette})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, doc.w, doc.h);
  }
}

// Exposure (stops) and sharpening are pixel operations; brightness/contrast/saturation/blur use ctx.filter.
function pixelOps(ctx, w, h, a) {
  if (!a || (!a.exposure && !a.sharpen && 'filter' in ctx)) return;
  const img = ctx.getImageData(0, 0, w, h); const d = img.data;
  const noFilter = !('filter' in ctx);
  if (a.exposure || noFilter) {
    const k = 2 ** (a.exposure ?? 0); const br = (a.brightness ?? 100) / 100; const ct = (a.contrast ?? 100) / 100; const sat = (a.saturate ?? 100) / 100;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i] * k; let g = d[i + 1] * k; let b = d[i + 2] * k;
      if (noFilter) {
        r *= br; g *= br; b *= br;
        r = (r - 128) * ct + 128; g = (g - 128) * ct + 128; b = (b - 128) * ct + 128;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b; r = lum + (r - lum) * sat; g = lum + (g - lum) * sat; b = lum + (b - lum) * sat;
      }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
  }
  if (a.sharpen) {
    // Unsharp kernel [0 -k 0; -k 1+4k -k; 0 -k 0], k from 0–100 → 0–1.
    const k = a.sharpen / 100; const src = new Uint8ClampedArray(d);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) d[i + c] = src[i + c] * (1 + 4 * k) - k * (src[i - 4 + c] + src[i + 4 + c] + src[i - w * 4 + c] + src[i + w * 4 + c]);
    }
  }
  ctx.putImageData(img, 0, 0);
}

// Draws a document onto a canvas at `scale` (canvas size = doc size × scale).
// opts: transparent (no background), only (one layer id), skip (layer id to leave out), adjust (apply global adjustments, default true).
export function drawDoc(canvas, doc, images, opts = {}) {
  const scale = opts.scale ?? 1;
  canvas.width = Math.max(1, Math.round(doc.w * scale)); canvas.height = Math.max(1, Math.round(doc.h * scale));
  if (!(scale > 0)) return canvas; // a hidden or collapsed preview: nothing to draw
  const ctx = canvas.getContext('2d', { willReadFrequently: !!opts.read });
  const a = opts.adjust === false ? null : doc.adjust;
  const filtered = a && 'filter' in ctx && (a.brightness !== 100 || a.contrast !== 100 || a.saturate !== 100 || a.blur);
  // Layers are drawn on a work canvas when a global filter applies, then composited through the filter.
  const work = filtered ? document.createElement('canvas') : canvas;
  if (filtered) { work.width = canvas.width; work.height = canvas.height; }
  const w = work.getContext('2d');
  w.setTransform(scale, 0, 0, scale, 0, 0);
  w.clearRect(0, 0, doc.w, doc.h);
  if (!opts.transparent && !opts.only) drawBackground(w, doc, images);
  for (const l of doc.layers) {
    if (opts.only && l.id !== opts.only) continue;
    if (opts.skip && (l.id === opts.skip || opts.skipKinds?.includes(l.kind))) continue;
    drawLayer(w, l, images);
  }
  if (filtered) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.filter = `brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturate}%) blur(${(a.blur ?? 0) * scale * (doc.w / 1280)}px)`;
    ctx.drawImage(work, 0, 0); ctx.filter = 'none';
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (a) pixelOps(ctx, canvas.width, canvas.height, a);
  return canvas;
}

// ---------- building a document from a concept ----------
export const DEFAULT_ADJUST = { brightness: 100, contrast: 100, saturate: 100, blur: 0, exposure: 0, sharpen: 0 };

const T = (o) => ({ id: uid(), kind: 'text', font: 'display', weight: 700, tracking: -0.03, lineHeight: 0.95, align: 'left', upper: true, opacity: 1, visible: true, ...o });

// concept: from concepts.js · style: STYLES entry · out: platform output · ctx: { category, photo (asset id), screen (asset id) }
export function buildDoc(concept, style, out, ctx = {}) {
  const W = out.w; const H = out.h; const vertical = H > W;
  const crop = out.crop ? { y0: out.crop.y * H, y1: (out.crop.y + out.crop.h) * H } : { y0: 0, y1: H };
  const m = W * (vertical ? 0.07 : 0.045);
  const dark = style.bg.colors[0] !== '#F9FAFB';
  const text = style.text; const accent = style.accent;
  const base = { font: 'display', weight: style.weight, tracking: -0.035, lineHeight: 0.95, upper: true };
  const fx = { outline: style.outline ? { width: W * 0.004, color: '#0A1438' } : null, shadow: style.glow ? { color: 'rgba(10,20,56,.6)', blur: W * 0.012, y: W * 0.003 } : null };
  const layers = [];
  const headline = (x, y, w, maxLines, max) => {
    const size = fitSize(concept.headline, w, maxLines, max, W * 0.03, base);
    const l = T({ name: 'Headline', role: 'headline', text: concept.headline, x, y, w, size, weight: style.weight, color: text, accent, ...fx });
    layers.push(l);
    return { l, h: textLayout(l).height };
  };
  const subline = (x, y, w, size) => {
    if (!concept.sub) return 0;
    const l = T({ name: 'Sub line', role: 'sub', text: concept.sub, x, y, w, size, font: 'mono', weight: 600, tracking: 0.12, lineHeight: 1.25, color: dark ? 'rgba(249,250,251,.78)' : '#4A5672' });
    layers.push(l); return textLayout(l).height;
  };

  if (style.band) layers.push({ id: uid(), kind: 'shape', name: 'Accent band', shape: 'rect', x: 0, y: 0, w: W * (vertical ? 0.03 : 0.018), h: H, fill: style.band, opacity: 1, visible: true });
  if (ctx.category) layers.push(T({ name: 'Series tag', role: 'tag', text: ctx.category, x: m, y: vertical ? crop.y0 + m * 0.6 : m * 0.9, w: W - m * 2, size: W * (vertical ? 0.034 : 0.0155), font: 'mono', weight: 600, tracking: 0.2, lineHeight: 1.2, color: dark ? '#FBBF24' : '#1E3A8A' }));

  const top = vertical ? crop.y0 + m * 1.8 : m;
  const bottom = vertical ? crop.y1 - m * 1.6 : H - m;
  const layout = concept.layout;

  if (vertical) {
    const hl = headline(m, top, W - m * 2, 3, W * 0.15);
    let y = top + hl.h + W * 0.03;
    y += subline(m, y, W - m * 2, W * 0.034) + W * 0.06;
    const area = { x: m, y, w: W - m * 2, h: bottom - y - W * 0.08 };
    if (layout === 'split') {
      const gap = W * 0.05; const hh = (area.h - gap) / 2;
      layers.push({ id: uid(), kind: 'screen', name: 'Before screen', bad: true, dark, x: area.x, y: area.y, w: area.w, h: hh, opacity: 1, visible: true });
      layers.push({ id: uid(), kind: 'screen', name: 'After screen', bad: false, dark, asset: ctx.screen ?? null, x: area.x, y: area.y + hh + gap, w: area.w, h: hh, opacity: 1, visible: true });
      labelPill(layers, concept.left_label, area.x + W * 0.03, area.y - W * 0.03, W * 0.036, true);
      labelPill(layers, concept.right_label, area.x + W * 0.03, area.y + hh + gap - W * 0.03, W * 0.036, false);
    } else if (layout === 'code' && concept.code) {
      const size = Math.min(W * 0.042, (area.w * 0.9) / (Math.max(...concept.code.split('\n').map((s) => s.length), 10) * 0.6 + 2));
      layers.push({ id: uid(), kind: 'code', name: 'Code panel', code: concept.code, x: area.x, y: area.y + area.h * 0.1, w: area.w, h: area.h * 0.6, size, rot: 0, opacity: 1, visible: true });
    } else if (layout === 'number' && concept.number) {
      const d = Math.min(area.w, area.h) * 0.85;
      layers.push({ id: uid(), kind: 'shape', name: 'Ring', shape: 'ring', x: W / 2 - d / 2, y: area.y + (area.h - d) / 2, w: d, h: d, stroke: accent, strokeW: d * 0.05, arc: 72, opacity: 1, visible: true });
      layers.push(T({ name: 'Number', role: 'number', text: concept.number, x: W / 2 - d / 2, y: area.y + area.h / 2 - d * 0.16, w: d, size: fitSize(concept.number, d * 0.7, 1, d * 0.32, W * 0.05, base), align: 'center', color: accent, weight: 780 }));
    } else if (layout === 'breakdown') {
      blocks(layers, concept.items ?? [], area, W, dark, accent, true);
    } else if (layout === 'photo' && ctx.photo) {
      const cut = ctx.cutout && ctx.assets?.[ctx.cutout];
      if (cut?.w) layers.push(personLayer(cut, ctx.cutout, { x: 0, y: area.y, w: W, h: crop.y1 - area.y }, 'center'));
      else layers.push(facing({ id: uid(), kind: 'image', name: 'Photo', role: 'subject', asset: ctx.photo, x: area.x, y: area.y, w: area.w, h: area.h, radius: W * 0.04, fit: 'cover', opacity: 1, visible: true, adjust: { brightness: 100, contrast: 100, saturate: 100, blur: 0 } }, ctx));
    } else {
      const d = Math.min(area.w, area.h) * 0.75;
      layers.push({ id: uid(), kind: 'mark', name: 'Radar mark', x: W / 2 - d / 2, y: area.y + (area.h - d) / 2, w: d, h: d, opacity: 0.95, visible: true });
    }
  } else {
    const colW = (f) => W * f - m;
    if (layout === 'split') {
      const hl = headline(m, top + W * 0.03, W - m * 2, 1, W * 0.074);
      const y = top + W * 0.03 + hl.h + W * 0.012;
      const sh = subline(m, y, W - m * 2, W * 0.017);
      const sy = y + sh + W * 0.045; const gap = W * 0.024; const sw = (W - m * 2 - gap) / 2; const shh = Math.max(H * 0.25, bottom - sy - W * 0.05);
      layers.push({ id: uid(), kind: 'screen', name: 'Before screen', bad: true, dark, x: m, y: sy, w: sw, h: shh, opacity: 1, visible: true });
      layers.push({ id: uid(), kind: 'screen', name: 'After screen', bad: false, dark, asset: ctx.screen ?? null, x: m + sw + gap, y: sy, w: sw, h: shh, opacity: 1, visible: true });
      labelPill(layers, concept.left_label, m + W * 0.014, sy - W * 0.013, W * 0.015, true);
      labelPill(layers, concept.right_label, m + sw + gap + W * 0.014, sy - W * 0.013, W * 0.015, false);
    } else {
      const left = layout === 'number' ? W * 0.49 : m;
      const w = layout === 'number' ? W - left - m : layout === 'big-text' ? colW(0.6) : colW(0.48);
      const hlSize = fitSize(concept.headline, w, 3, layout === 'big-text' ? W * 0.11 : W * 0.08, W * 0.03, base);
      const probe = textLayout({ ...base, text: concept.headline, size: hlSize, w });
      const block = probe.height + (concept.sub ? W * 0.05 : 0);
      const y0 = Math.max(top + W * 0.04, (H - block) / 2);
      const hl = headline(left, y0, w, 3, hlSize);
      subline(left, y0 + hl.h + W * 0.018, w, W * 0.017);
      const rx = W * 0.54; const rw = W - rx - m;
      if (layout === 'code' && concept.code) {
        const size = Math.min(W * 0.0195, (rw * 0.92) / (Math.max(...concept.code.split('\n').map((s) => s.length), 10) * 0.6 + 2));
        const lines = concept.code.split('\n').length; const ph = size * 1.1 * 2 + size * 1.4 + lines * size * 1.55;
        layers.push({ id: uid(), kind: 'code', name: 'Code panel', code: concept.code, x: rx, y: (H - ph) / 2, w: rw, h: ph, size, rot: -1.5, opacity: 1, visible: true });
      } else if (layout === 'number' && concept.number) {
        const d = W * 0.38;
        layers.push({ id: uid(), kind: 'shape', name: 'Ring', shape: 'ring', x: W * 0.05, y: (H - d) / 2, w: d, h: d, stroke: accent, strokeW: d * 0.05, arc: 72, opacity: 1, visible: true, glow: style.glow ? 'rgba(251,191,36,.35)' : null });
        layers.push(T({ name: 'Number', role: 'number', text: concept.number, x: W * 0.05, y: H / 2 - d * 0.17, w: d, size: fitSize(concept.number, d * 0.72, 1, d * 0.34, W * 0.04, base), align: 'center', color: accent, weight: 780 }));
      } else if (layout === 'breakdown') {
        blocks(layers, concept.items ?? [], { x: rx, y: H * 0.2, w: rw, h: H * 0.6 }, W, dark, accent, false);
      } else if (layout === 'photo' && ctx.photo && ctx.cutout && ctx.assets?.[ctx.cutout]?.w) {
        layers.push(personLayer(ctx.assets[ctx.cutout], ctx.cutout, { x: W * 0.55, y: H * 0.06, w: W * 0.45 - m * 0.5, h: H * 0.94 }));
        layers.push({ id: uid(), kind: 'shape', name: 'Underline', shape: 'rect', x: left, y: y0 + hl.h + W * 0.006, w: W * 0.16, h: W * 0.008, radius: W * 0.004, fill: accent, opacity: 1, visible: true });
      } else if (layout === 'photo' && ctx.photo) {
        layers.push(facing({ id: uid(), kind: 'image', name: 'Photo', role: 'subject', asset: ctx.photo, x: W * 0.62, y: 0, w: W * 0.38, h: H, radius: 0, fit: 'cover', opacity: 1, visible: true, adjust: { brightness: 100, contrast: 100, saturate: 100, blur: 0 } }, ctx));
        layers.push({ id: uid(), kind: 'gradient', name: 'Photo blend', x: W * 0.55, y: 0, w: W * 0.2, h: H, fill: { type: 'linear', angle: 90, colors: [dark ? '#0A1438' : '#F9FAFB', dark ? 'rgba(10,20,56,0)' : 'rgba(249,250,251,0)'] }, opacity: 1, visible: true });
        layers.push({ id: uid(), kind: 'shape', name: 'Underline', shape: 'rect', x: left, y: y0 + hl.h + W * 0.006, w: W * 0.16, h: W * 0.008, radius: W * 0.004, fill: accent, opacity: 1, visible: true });
      } else {
        const d = W * 0.3;
        layers.push({ id: uid(), kind: 'mark', name: 'Radar mark', x: W - m - d * 0.95, y: (H - d) / 2, w: d, h: d, opacity: 0.92, visible: true });
      }
    }
  }

  // Brand corner (the brand kit): mark + wordmark, bottom-left.
  const bs = W * (vertical ? 0.07 : 0.034);
  const by = (vertical ? crop.y1 - m * 0.5 : H - m * 0.8) - bs;
  layers.push({ id: uid(), kind: 'mark', name: 'Brand mark', role: 'brand', x: m, y: by, w: bs, h: bs, opacity: 1, visible: true });
  layers.push(T({ name: 'Wordmark', role: 'brand', text: 'CLOVERT.', x: m + bs * 1.25, y: by + bs * 0.18, w: W * 0.4, size: bs * 0.62, weight: 700, tracking: -0.01, color: text, accent: dark ? '#FBBF24' : '#1E3A8A', lineHeight: 1 }));

  return { w: W, h: H, bg: clone(style.bg), dots: style.dots, adjust: { ...DEFAULT_ADJUST }, layers };
}

// A photo layer framed on the largest detected face (when face detection has run on that photo).
function facing(l, ctx) { const a = ctx.assets?.[l.asset]; return a?.faces?.length && a.w ? { ...l, ...focusOnFace(l, a.w, a.h, a.faces[0]) } : l; }

function labelPill(layers, text, x, y, size, bad) {
  if (!text) return;
  layers.push(T({ name: `${bad ? 'Before' : 'After'} label`, role: 'label', text, x, y, w: size * text.length * 0.9 + size, size, font: 'mono', weight: 700, tracking: 0.1, lineHeight: 1.2, color: '#0E1530', bg: bad ? 'rgba(249,250,251,.92)' : '#FBBF24' }));
}

function blocks(layers, items, area, W, dark, accent, vertical) {
  const list = items.length ? items : ['IDEA', 'PARTS', 'RESULT'];
  const gap = W * (vertical ? 0.04 : 0.018); const h = (area.h - gap * (list.length - 1)) / list.length;
  list.forEach((t, i) => {
    const y = area.y + i * (h + gap);
    layers.push({ id: uid(), kind: 'shape', name: `Block ${i + 1}`, shape: 'rect', x: area.x, y, w: area.w, h, radius: W * 0.012, fill: i === 0 ? accent : (dark ? 'rgba(249,250,251,.06)' : '#EEF2FB'), stroke: i === 0 ? null : (dark ? 'rgba(249,250,251,.35)' : '#1E3A8A'), strokeW: W * 0.002, opacity: 1, visible: true });
    const size = Math.min(h * 0.32, W * (vertical ? 0.05 : 0.024));
    layers.push(T({ name: `Block ${i + 1} label`, role: 'label', text: `${i + 1}  ${t}`, x: area.x + W * 0.02, y: y + h / 2 - size * 0.6, w: area.w - W * 0.04, size, font: 'mono', weight: 700, tracking: 0.04, lineHeight: 1.2, color: i === 0 ? '#0E1530' : (dark ? '#F9FAFB' : '#0E1530') }));
  });
}

// A blank document (Edit → "Start blank").
export function blankDoc(out) {
  return { w: out.w, h: out.h, bg: { type: 'radial', colors: ['#1E3A8A', '#13265F', '#0A1438'], cx: 0.15, cy: 0.2 }, dots: true, adjust: { ...DEFAULT_ADJUST }, layers: [] };
}

// Resize a document to another output by scaling positions (used by the evaluator's "Fix size" action).
export function resizeDoc(doc, w, h) {
  const sx = w / doc.w; const sy = h / doc.h; const s = Math.min(sx, sy);
  return { ...clone(doc), w, h, layers: doc.layers.map((l) => ({ ...clone(l), x: l.x * sx, y: l.y * sy, w: l.w * (l.kind === 'text' ? sx : s), h: l.h == null ? l.h : l.h * s, ...(l.size ? { size: l.size * s } : {}), ...(l.strokeW ? { strokeW: l.strokeW * s } : {}) })) };
}

// Unified design across platforms: the same composition, scaled uniformly and centred in another output's canvas
// (the background fills the rest). Text, shapes and images keep their proportions to each other.
export function fitDoc(doc, w, h) {
  const s = Math.min(w / doc.w, h / doc.h); const ox = (w - doc.w * s) / 2; const oy = (h - doc.h * s) / 2;
  const k = (l, key) => (l[key] == null ? l[key] : l[key] * s);
  return {
    ...clone(doc), w, h,
    layers: doc.layers.map((l) => ({
      ...clone(l), x: l.x * s + ox, y: l.y * s + oy, w: l.w * s, h: k(l, 'h'), size: k(l, 'size'), strokeW: k(l, 'strokeW'), radius: k(l, 'radius'),
      ...(l.outline ? { outline: { ...l.outline, width: l.outline.width * s } } : {}),
      ...(l.border ? { border: { ...l.border, width: l.border.width * s } } : {}),
      ...(l.name === 'Accent band' ? { y: 0, h, x: 0 } : {}),
    })),
  };
}

// ---------- face-aware geometry (faces come from studio/vision.js as fractions of the source image) ----------
// The part of the source an image layer shows, and how it maps onto the layer: mirrors drawImage above.
function sourceRect(l, nw, nh) {
  const c = l.crop ?? { x: 0, y: 0, w: 1, h: 1 };
  let sx = nw * c.x; let sy = nh * c.y; let sw = nw * c.w; let sh = nh * c.h;
  if ((l.fit ?? 'cover') === 'cover') {
    const boxR = l.w / l.h; const srcR = sw / sh;
    if (srcR > boxR) { const n2 = sh * boxR; sx += (sw - n2) * (l.focusX ?? 0.5); sw = n2; } else { const n2 = sw / boxR; sy += (sh - n2) * (l.focusY ?? 0.5); sh = n2; }
    return { sx, sy, sw, sh, dx: l.x, dy: l.y, dw: l.w, dh: l.h };
  }
  const s = Math.min(l.w / sw, l.h / sh);
  return { sx, sy, sw, sh, dx: l.x + (l.w - sw * s) / 2, dy: l.y + (l.h - sh * s) / 2, dw: sw * s, dh: sh * s };
}
// A box of the source image (fractions) → document pixels, clipped to what the layer shows. null when not visible.
export function imageBoxToDoc(l, nw, nh, box) {
  const r = sourceRect(l, nw, nh);
  const kx = r.dw / r.sw; const ky = r.dh / r.sh;
  let x = r.dx + (box.x * nw - r.sx) * kx; const y = r.dy + (box.y * nh - r.sy) * ky;
  const w = box.w * nw * kx; const h = box.h * nh * ky;
  if (l.flip) x = l.x + l.w - (x - l.x) - w;
  const full = { x, y, w, h };
  const cx = Math.max(x, r.dx); const cy = Math.max(y, r.dy);
  const vis = { x: cx, y: cy, w: Math.min(x + w, r.dx + r.dw) - cx, h: Math.min(y + h, r.dy + r.dh) - cy };
  return vis.w > 0 && vis.h > 0 ? { ...vis, full, cut: vis.w * vis.h < w * h * 0.9 } : null;
}
// Focus point that centres a face in a cover-cropped layer (keeps it fully in view when the crop allows).
export function focusOnFace(l, nw, nh, face) {
  const c = l.crop ?? { x: 0, y: 0, w: 1, h: 1 };
  const sw = nw * c.w; const sh = nh * c.h; const boxR = l.w / l.h;
  const fx = (face.x + face.w / 2) * nw - nw * c.x; const fy = (face.y + face.h / 2.4) * nh - nh * c.y; // eyes sit above the box centre
  if (sw / sh > boxR) { const n2 = sh * boxR; const slack = sw - n2; return { focusX: slack ? Math.min(1, Math.max(0, (fx - n2 / 2) / slack)) : 0.5, focusY: l.focusY ?? 0.5 }; }
  const n2 = sw / boxR; const slack = sh - n2; return { focusX: l.focusX ?? 0.5, focusY: slack ? Math.min(1, Math.max(0, (fy - n2 / 2.6) / slack)) : 0.5 };
}
// Face boxes of every visible image layer, in document pixels: [{ layer, box, cut, face }].
export function facesInDoc(doc, assets) {
  const out = [];
  for (const l of doc.layers) {
    if (l.kind !== 'image' || l.visible === false) continue;
    const a = assets?.[l.asset];
    if (!a?.faces?.length || !a.w) continue;
    for (const f of a.faces) { const b = imageBoxToDoc(l, a.w, a.h, f); if (b) out.push({ layer: l, box: b, cut: b.cut, face: f }); }
  }
  return out;
}
// Smart positioning: moves each text layer that covers a face to the side of the canvas with more room.
export function clearFaces(doc, assets) {
  const faces = facesInDoc(doc, assets).map((f) => f.box);
  if (!faces.length) return doc;
  const d = clone(doc); const m = d.w * 0.045;
  const hit = (b) => faces.some((f) => b.x < f.x + f.w && f.x < b.x + b.w && b.y < f.y + f.h && f.y < b.y + b.h);
  for (const l of d.layers) {
    if (l.kind !== 'text' || l.role === 'brand' || l.visible === false || !hit(inkBounds(l))) continue;
    const left = Math.min(...faces.map((f) => f.x)) - m; const right = d.w - Math.max(...faces.map((f) => f.x + f.w)) - m;
    if (left >= right) { const w = Math.max(d.w * 0.2, left - m); const s = Math.min(1, w / Math.max(1, inkBounds(l).w)); l.x = m; l.w = w; if (s < 1) l.size *= s; }
    else { const x0 = Math.max(...faces.map((f) => f.x + f.w)) + m; const w = Math.max(d.w * 0.2, d.w - x0 - m); const s = Math.min(1, w / Math.max(1, inkBounds(l).w)); l.x = x0; l.w = w; if (s < 1) l.size *= s; }
  }
  return d;
}
// A cut-out person as a layer that stands on the bottom of `area`, right-aligned (or centred), cropped to the person.
export function personLayer(cut, assetId, area, align = 'right') {
  const b = cut.box ?? { x: 0, y: 0, w: 1, h: 1 }; const pad = 0.03;
  const crop = { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), w: 0, h: 0 };
  crop.w = Math.min(1 - crop.x, b.w + pad * 2); crop.h = Math.min(1 - crop.y, b.h + pad); // the bottom edge stays where the photo ends
  const ar = (crop.w * cut.w) / (crop.h * cut.h);
  let h = area.h; let w = h * ar;
  if (w > area.w) { w = area.w; h = w / ar; }
  const x = align === 'center' ? area.x + (area.w - w) / 2 : area.x + area.w - w;
  return { id: uid(), kind: 'image', name: 'Person (cut out)', role: 'subject', asset: assetId, x, y: area.y + area.h - h, w, h, crop, fit: 'cover', radius: 0, opacity: 1, visible: true, adjust: { brightness: 100, contrast: 100, saturate: 100, blur: 0 } };
}
