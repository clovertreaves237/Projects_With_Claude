// Thumbnail evaluator. Every check says how it was decided:
//   measured       computed from the document or the rendered pixels (size, contrast, positions, file size)
//   rule-based     an estimate from written rules (headline wording vs the brief); not an AI judgement
//   spec           compared with schema/platforms.json; flagged when that platform's spec is unverified
// Status: pass · warn (needs improvement) · fail · na (not applicable / nothing to check).
// Scores: per category, pass = 1, warn = 0.5, fail = 0, averaged over the checks that ran. The overall score is the
// mean of the categories, and it is never 100 unless every check that ran passed.
import { drawDoc, inkBounds, bounds, textLayout, clone, facesInDoc, clearFaces, focusOnFace, textColor } from './render.js';
import { keyTerms } from './concepts.js';
import { docSaliency, attentionOnKey } from './saliency.js';
import { CVD, simulateRgb, colourDistance } from './cvd.js';
import SPEC from '../../../schema/platforms.json';

export const CONV = SPEC.conventions;
export const CATEGORIES = [
  ['technical', 'Technical compliance'], ['visual', 'Visual quality'], ['content', 'Content relevance'], ['platform', 'Platform suitability'],
];
export const STATUS_NAME = { pass: 'Pass', warn: 'Needs improvement', fail: 'Fail', na: 'Not applicable' };

// ---------- colour ----------
export function parseColor(c) {
  const s = String(c ?? '').trim();
  let m = /^#([0-9a-f]{6})$/i.exec(s);
  if (m) { const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]; }
  m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) return [...m[1]].map((h) => parseInt(h + h, 16)).concat(1);
  m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) { const p = m[1].split(',').map((x) => parseFloat(x)); return [p[0], p[1], p[2], p[3] ?? 1]; }
  return [255, 255, 255, 1];
}
const lin = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const blend = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3]));

// ---------- helpers ----------
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (a, r) => a.x >= r.x - 0.5 && a.y >= r.y - 0.5 && a.x + a.w <= r.x + r.w + 0.5 && a.y + a.h <= r.y + r.h + 0.5;
const visible = (doc) => doc.layers.filter((l) => l.visible !== false && (l.opacity ?? 1) > 0.05);
const isText = (l) => l.kind === 'text' && String(l.text ?? '').trim();
const essential = (l) => isText(l) || l.kind === 'mark' || l.role === 'subject' || l.kind === 'code';
const words = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
const pct = (x) => `${Math.round(x * 100)} %`;

export function findOutput(id) {
  for (const p of SPEC.platforms) { const o = p.outputs.find((x) => x.id === id); if (o) return { platform: p, output: o }; }
  return null;
}

// Contrast of one text layer against what is actually behind it: the document is rendered without that layer and
// the pixels under the glyph box are sampled. Other text is left out too: text over text is the overlap check's job. Returns the 10th-percentile ratio (the hard part of the background).
function textContrast(doc, images, l) {
  const scale = Math.min(1, 640 / doc.w);
  const c = drawDoc(document.createElement('canvas'), doc, images, { scale, skip: l.id, skipKinds: ['text'], read: true });
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const b = inkBounds(l);
  const x = Math.max(0, Math.floor(b.x * scale)); const y = Math.max(0, Math.floor(b.y * scale));
  const w = Math.min(c.width - x, Math.ceil(b.w * scale)); const h = Math.min(c.height - y, Math.ceil(b.h * scale));
  if (w < 1 || h < 1) return null;
  const d = ctx.getImageData(x, y, w, h).data;
  const fg = parseColor(textColor(l));
  const step = Math.max(1, Math.floor((w * h) / 4000)) * 4;
  const ratios = [];
  let acc = [0, 0, 0]; let n = 0;
  for (let i = 0; i < d.length; i += step) {
    const bg = [d[i], d[i + 1], d[i + 2]];
    acc = acc.map((v, k) => v + bg[k]); n += 1;
    ratios.push(ratio(blend(fg, bg), bg));
  }
  if (l.bg) { const p = parseColor(l.bg); return { worst: ratio(blend(fg, p), p), median: ratio(blend(fg, p), p), bg: p }; }
  ratios.sort((a, b2) => a - b2);
  return { worst: ratios[Math.floor(ratios.length * 0.1)] ?? 21, median: ratios[Math.floor(ratios.length / 2)] ?? 21, bg: acc.map((v) => v / n) };
}

// ---------- the evaluation ----------
// v: variation { doc, output } · ctx: { brief, topic, images, format, blob (the encoded file, for its size) }
export function evaluate(v, ctx) {
  const doc = v.doc;
  const found = findOutput(v.output);
  const out = found?.output; const platform = found?.platform;
  const checks = [];
  const add = (c) => checks.push({ basis: 'measured', ...c });
  const W = doc.w; const H = doc.h;
  const vis = visible(doc);
  const texts = vis.filter(isText);
  const headline = texts.find((l) => l.role === 'headline') ?? [...texts].sort((a, b) => b.size - a.size)[0];
  const unverified = platform?.status !== 'official';
  const specBasis = platform?.status === 'convention' ? 'Studio convention' : platform?.status === 'partial' ? 'spec (partly official)' : unverified ? 'spec (unverified)' : 'spec (official)';

  // A. Technical compliance
  if (out) {
    add({ id: 'dims', cat: 'technical', name: 'Dimensions', basis: specBasis,
      status: W === out.w && H === out.h ? 'pass' : 'fail',
      detail: `${W}×${H} px; ${platform.name} ${out.name} expects ${out.w}×${out.h} px.`,
      fix: W === out.w && H === out.h ? null : { label: `Resize to ${out.w}×${out.h}`, type: 'resize', w: out.w, h: out.h } });
    const [rw, rh] = out.ratio.split(':').map(Number);
    const ar = W / H; const want = rw / rh;
    add({ id: 'ratio', cat: 'technical', name: 'Aspect ratio', basis: specBasis,
      status: Math.abs(ar - want) / want < 0.01 ? 'pass' : 'fail', detail: `${ar.toFixed(3)} (${out.ratio} = ${want.toFixed(3)}).`,
      fix: Math.abs(ar - want) / want < 0.01 ? null : { label: `Resize to ${out.w}×${out.h}`, type: 'resize', w: out.w, h: out.h } });
    const fmt = ctx.format ?? 'jpg';
    add({ id: 'format', cat: 'technical', name: 'File format', basis: specBasis,
      status: out.formats.includes(fmt) ? 'pass' : 'fail',
      detail: `Exporting as ${fmt.toUpperCase()}; accepted: ${out.formats.map((f) => f.toUpperCase()).join(', ')}.`,
      fix: out.formats.includes(fmt) ? null : { label: `Export as ${out.formats[0].toUpperCase()}`, type: 'format', format: out.formats[0] } });
    if (out.max_bytes && ctx.blob) {
      const ok = ctx.blob.size <= out.max_bytes;
      add({ id: 'bytes', cat: 'technical', name: 'File size', basis: specBasis, status: ok ? 'pass' : 'fail',
        detail: `${(ctx.blob.size / 1048576).toFixed(2)} MB as ${fmt.toUpperCase()}; limit ${(out.max_bytes / 1048576).toFixed(0)} MB.`,
        fix: ok ? null : { label: 'Export as JPG at quality 85', type: 'format', format: 'jpg', quality: 0.85 } });
    } else add({ id: 'bytes', cat: 'technical', name: 'File size', status: 'na', basis: specBasis,
      detail: out.max_bytes ? 'Encode the image to measure it.' : `No published file-size limit found for ${platform.name}. ${ctx.blob ? `This file: ${(ctx.blob.size / 1048576).toFixed(2)} MB.` : ''}` });
    const minW = out.min_w ?? out.w;
    add({ id: 'resolution', cat: 'technical', name: 'Resolution', basis: specBasis, status: W >= minW ? 'pass' : 'fail',
      detail: `Width ${W} px; minimum ${minW} px.` });
  }
  const clipped = vis.filter(essential).filter((l) => !inside(inkBounds(l), { x: 0, y: 0, w: W, h: H }));
  add({ id: 'canvas', cat: 'technical', name: 'Nothing cut off at the edges', status: clipped.length ? 'fail' : 'pass',
    detail: clipped.length ? `${clipped.map((l) => l.name).join(', ')} extends past the canvas edge.` : 'Every text, mark and subject layer is fully inside the canvas.',
    layer: clipped[0]?.id, fix: clipped.length ? { label: 'Move inside the canvas', type: 'doc', apply: (d) => moveInside(d, clipped.map((l) => l.id), { x: 0, y: 0, w: d.w, h: d.h }) } : null });

  // B. Visual quality
  for (const l of texts.filter((t) => t.role !== 'brand')) {
    const c = textContrast(doc, ctx.images, l);
    if (!c) continue;
    const outlined = !l.hollow && l.outline?.width >= l.size * 0.035 && ratio(parseColor(l.outline.color), parseColor(textColor(l))) >= 4.5;
    const st = c.worst >= 4.5 || outlined ? 'pass' : c.worst >= 3 ? 'warn' : 'fail';
    const best = ratio([249, 250, 251], c.bg) >= ratio([14, 21, 48], c.bg) ? '#F9FAFB' : '#0E1530';
    add({ id: `contrast-${l.id}`, cat: 'visual', name: `Text contrast · ${l.name}`, status: st, layer: l.id,
      detail: `${c.worst.toFixed(1)}:1 against the hardest 10 % of its background (median ${c.median.toFixed(1)}:1)${outlined ? '; the outline separates it' : ''}. Target 4.5:1 (WCAG text contrast, used as the readability bar).`,
      fix: st === 'pass' ? null : { label: `Set text to ${best === '#F9FAFB' ? 'paper' : 'ink'} and add an outline`, type: 'doc', apply: (d) => patchLayer(d, l.id, { color: best, outline: { width: l.size * 0.05, color: best === '#F9FAFB' ? '#0A1438' : '#F9FAFB' } }) } });
  }
  if (headline) {
    const others = texts.filter((l) => l !== headline && l.role !== 'number' && l.role !== 'brand');
    const next = Math.max(0, ...others.map((l) => l.size));
    const r = next ? headline.size / next : 99;
    add({ id: 'hierarchy', cat: 'visual', name: 'Visual hierarchy', status: r >= 1.6 ? 'pass' : r >= 1.25 ? 'warn' : 'fail', layer: headline.id,
      detail: next ? `Headline is ${r.toFixed(1)}× the next largest text. One dominant element reads first at small size (target ≥ 1.6×).` : 'Only one text element.',
      fix: r >= 1.6 ? null : { label: 'Enlarge the headline', type: 'doc', apply: (d) => patchLayer(d, headline.id, { size: Math.ceil(next * 1.7) }) } });
  }
  const margin = W * CONV.margin;
  const safe = { x: margin, y: margin, w: W - margin * 2, h: H - margin * 2 };
  const tight = texts.filter((l) => l.role !== 'brand' && !inside(inkBounds(l), safe));
  add({ id: 'margins', cat: 'visual', name: 'Spacing from the edges', status: tight.length ? 'warn' : 'pass', basis: 'measured · Studio convention',
    detail: tight.length ? `${tight.map((l) => l.name).join(', ')} sits closer than ${pct(CONV.margin)} of the width to an edge.` : `All text keeps at least ${pct(CONV.margin)} of the width from the edges.`,
    layer: tight[0]?.id, fix: tight.length ? { label: 'Move inside the margin', type: 'doc', apply: (d) => moveInside(d, tight.map((l) => l.id), { x: d.w * CONV.margin, y: d.w * CONV.margin, w: d.w * (1 - 2 * CONV.margin), h: d.h - d.w * CONV.margin * 2 }) } : null });
  const elements = vis.filter((l) => l.kind !== 'gradient' && l.name !== 'Accent band');
  const wordCount = texts.filter((l) => l.role !== 'brand').reduce((s, l) => s + words(l.text).length, 0);
  const clutter = elements.length <= CONV.max_layers && wordCount <= 12 ? 'pass' : elements.length <= CONV.max_layers + 4 && wordCount <= 18 ? 'warn' : 'fail';
  add({ id: 'clutter', cat: 'visual', name: 'Clutter', status: clutter, basis: 'measured · Studio convention',
    detail: `${elements.length} visible elements (aim ≤ ${CONV.max_layers}) and ${wordCount} words outside the brand corner (aim ≤ 12).` });
  const clashes = [];
  texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => { if (overlap(inkBounds(a), inkBounds(b))) clashes.push([a, b]); }));
  add({ id: 'overlap', cat: 'visual', name: 'Text overlap', status: clashes.length ? 'fail' : 'pass',
    detail: clashes.length ? clashes.map(([a, b]) => `${a.name} overlaps ${b.name}`).join('; ') : 'No two text elements overlap.', layer: clashes[0]?.[0].id });
  const lefts = [...new Set(texts.filter((l) => (l.align ?? 'left') === 'left' && l.role !== 'label').map((l) => Math.round(l.x / (W * 0.006))))];
  add({ id: 'align', cat: 'visual', name: 'Alignment', status: lefts.length <= 2 ? 'pass' : lefts.length === 3 ? 'warn' : 'fail',
    detail: `${lefts.length} different left edges among left-aligned text (aim ≤ 2).` });
  const imgs = vis.filter((l) => l.kind === 'image');
  if (imgs.length) {
    const worst = imgs.map((l) => {
      const im = ctx.images?.[l.asset];
      if (!im) return { l, f: Infinity };
      return { l, f: l.w / (im.naturalWidth * (l.crop?.w ?? 1)), g: l.h / (im.naturalHeight * (l.crop?.h ?? 1)) };
    }).map((x) => ({ ...x, up: Math.max(x.f, x.g ?? 0) })).sort((a, b) => b.up - a.up)[0];
    add({ id: 'image-quality', cat: 'visual', name: 'Image quality', status: worst.up === Infinity ? 'fail' : worst.up <= 1.5 ? 'pass' : worst.up <= 2.5 ? 'warn' : 'fail', layer: worst.l.id,
      detail: worst.up === Infinity ? `${worst.l.name}: the image file is missing.` : `${worst.l.name} is drawn at ${worst.up.toFixed(1)}× its pixels (above 1.5× it softens, above 2.5× it pixelates). Use a larger source image, or upscale it on this device.`,
      fix: worst.up > 1.5 && worst.up !== Infinity ? { label: `Upscale ×${worst.up > 2.2 ? 4 : 2} on this device`, type: 'upscale', layer: worst.l.id, asset: worst.l.asset, factor: worst.up > 2.2 ? 4 : 2 } : null });
    const subj = imgs.find((l) => l.role === 'subject');
    if (subj) { const a = (subj.w * subj.h) / (W * H); add({ id: 'subject', cat: 'visual', name: 'Subject visibility', status: a >= 0.12 ? 'pass' : a >= 0.06 ? 'warn' : 'fail', layer: subj.id, detail: `The subject covers ${pct(a)} of the frame (aim ≥ 12 %).` }); }
  }

  // Faces (found on the device by MediaPipe when the image was added): kept clear of text and fully in frame.
  const faces = facesInDoc(doc, ctx.assets);
  if (faces.length) {
    const basis = 'measured · on-device face detection';
    const covered = faces.filter((f) => texts.some((t) => t.role !== 'brand' && overlap(inkBounds(t), f.box)));
    add({ id: 'face-text', cat: 'visual', name: 'Faces clear of text', basis, status: covered.length ? 'fail' : 'pass', layer: covered[0]?.layer.id,
      detail: covered.length ? `Text covers ${covered.length === 1 ? 'a face' : `${covered.length} faces`}. A face is the first thing people look at; text over it hides both.` : `${faces.length} face${faces.length === 1 ? '' : 's'}, none covered by text.`,
      fix: covered.length ? { label: 'Move text off the face', type: 'doc', apply: (d) => clearFaces(d, ctx.assets) } : null });
    const cut = faces.filter((f) => f.cut);
    const cutLayer = cut[0]?.layer;
    const a = cutLayer && ctx.assets[cutLayer.asset];
    add({ id: 'face-crop', cat: 'visual', name: 'Faces fully in frame', basis, status: cut.length ? 'fail' : 'pass', layer: cutLayer?.id,
      detail: cut.length ? 'A face is cut by the edge of its frame.' : 'Every detected face is fully visible.',
      fix: cut.length && (cutLayer.fit ?? 'cover') === 'cover' ? { label: 'Frame the face', type: 'doc', apply: (d) => patchLayer(d, cutLayer.id, focusOnFace(cutLayer, a.w, a.h, cut[0].face)) } : null });
    const big = Math.max(...faces.map((f) => f.box.h / H));
    add({ id: 'face-size', cat: 'platform', name: 'Face size at a glance', basis: 'measured · Studio convention', status: big >= 0.2 ? 'pass' : big >= 0.1 ? 'warn' : 'fail', layer: faces[0].layer.id,
      detail: `The largest face is ${pct(big)} of the height (aim ≥ 20 %: a face reads in a feed only when it is large).` });
  }

  // S-3 attention: where eyes are likely to land first (spectral-residual saliency, an estimate).
  try {
    const share = attentionOnKey(doc, docSaliency(doc, ctx.images), ctx.assets);
    if (share !== null) add({ id: 'attention', cat: 'visual', name: 'Attention lands on the message', basis: 'estimate · spectral-residual saliency', status: share >= 0.4 ? 'pass' : share >= 0.2 ? 'warn' : 'fail',
      detail: `${pct(share)} of the strongest attention falls on the headline, faces or main subject (aim ≥ 40 %). Turn on the attention map to see what competes: bright details, busy textures or high-contrast edges elsewhere. An estimate of where eyes land first, not eye tracking.` });
  } catch { /* no canvas (tests) */ }

  // S-4 colour vision: accent words must stay distinct for people with a colour-vision deficiency.
  const accented = texts.filter((l) => l.accent && l.accent !== l.color && !l.gradient);
  if (accented.length) {
    const lost = [];
    for (const l of accented) for (const t of ['protanopia', 'deuteranopia', 'tritanopia']) {
      const a = simulateRgb(parseColor(l.accent), t); const b = simulateRgb(parseColor(l.color), t);
      if (colourDistance(a, b) < 60 && ratio(a, b) < 1.5) lost.push(`${l.name} under ${CVD[t].name.split(' (')[0].toLowerCase()}`);
    }
    add({ id: 'cvd', cat: 'visual', name: 'Accent visible to colour-blind viewers', basis: 'measured · colour-vision simulation (Machado 2009)', status: lost.length ? 'warn' : 'pass', layer: accented[0].id,
      detail: lost.length ? `The accent words blend into the rest of the text for: ${lost.join(', ')}. Make the accent lighter or darker, not only a different hue.` : 'Accent words stay distinct under protanopia, deuteranopia and tritanopia simulations.' });
  }

  // C. Content relevance (rule-based estimates, not an AI judgement)
  const brief = ctx.brief ?? {};
  if (headline) {
    const terms = new Set(keyTerms(brief, ctx.topic).flatMap((t) => t.split(' ')).concat(words(ctx.topic?.name)));
    const hw = words(headline.text);
    const shared = hw.filter((w) => terms.has(w));
    add({ id: 'relevance', cat: 'content', name: 'Headline names the topic', basis: 'rule-based', status: shared.length ? 'pass' : 'fail', layer: headline.id,
      detail: shared.length ? `Shares "${shared.join(', ')}" with the title / topic.` : 'No word of the headline appears in the video title, topic or what it teaches.' });
    const n = hw.length;
    add({ id: 'wording', cat: 'content', name: 'Headline length', basis: 'rule-based · Studio convention', status: n <= CONV.headline_words ? 'pass' : n <= 6 ? 'warn' : 'fail', layer: headline.id,
      detail: `${n} words (aim ≤ ${CONV.headline_words}, from the video template).`,
      fix: n <= CONV.headline_words ? null : { label: `Keep the first ${CONV.headline_words} words`, type: 'doc', apply: (d) => patchLayer(d, headline.id, { text: String(headline.text).split(/\s+/).slice(0, CONV.headline_words).join(' ') }) } });
    const bait = /(shocking|insane|unbelievable|you won'?t believe|secret|nobody tells|destroy|!!+|100 ?%)/i.exec(texts.map((l) => l.text).join(' '));
    const nums = (headline.text.match(/\d+/g) ?? []).filter((x) => !`${brief.title} ${brief.teach}`.includes(x));
    add({ id: 'honest', cat: 'content', name: 'Not misleading', basis: 'rule-based', status: bait || nums.length ? 'warn' : 'pass', layer: headline.id,
      detail: bait ? `"${bait[0]}" reads as clickbait; the topic record warns against promises the video doesn't deliver.` : nums.length ? `The headline claims ${nums.join(', ')}, which the title and brief don't mention.` : 'No clickbait wording, and every number is in the brief.' });
  }
  // S-5 title pairing: the thumbnail should add to the title, not repeat it; and the title must fit a feed.
  if (headline && brief.title) {
    const STOPW = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'how', 'why', 'what', 'is', 'it', 'your', 'you']);
    const hw = words(headline.text).filter((w) => !STOPW.has(w)); const tw = new Set(words(brief.title));
    const same = hw.filter((w) => tw.has(w)).length / Math.max(1, hw.length);
    add({ id: 'pair', cat: 'content', name: 'Thumbnail adds to the title', basis: 'rule-based', status: hw.length >= 2 && same >= 0.75 ? 'warn' : 'pass', layer: headline.id,
      detail: hw.length >= 2 && same >= 0.75 ? `${Math.round(same * 100)} % of the headline's words are already in the title. Viewers read both: let the thumbnail add something (a result, a number, a contrast).` : `The headline adds words the title doesn't use (${Math.round((1 - same) * 100)} % new).` });
    const n = brief.title.length;
    add({ id: 'title-length', cat: 'content', name: 'Title length', basis: 'rule-based · YouTube allows 100 characters; feeds show about 70', status: n <= 70 ? 'pass' : n <= 100 ? 'warn' : 'fail',
      detail: n <= 70 ? `${n} characters: shown in full in most feeds.` : n <= 100 ? `${n} characters: feeds will cut it after about 70.` : `${n} characters: over YouTube's 100-character limit.` });
  }
  if (brief.category) {
    const tag = texts.find((l) => l.role === 'tag');
    add({ id: 'series', cat: 'content', name: 'Series / category shown', basis: 'rule-based', status: tag ? 'pass' : 'warn',
      detail: tag ? `Tagged "${tag.text}".` : `The brief names "${brief.category}" but no series tag is on the thumbnail.` });
  }

  // D. Platform suitability
  if (out) {
    const vert = out.h > out.w;
    add({ id: 'orientation', cat: 'platform', name: 'Orientation', basis: specBasis, status: (H > W) === vert ? 'pass' : 'fail', detail: `${platform.name} ${out.name} is ${vert ? 'vertical' : 'landscape'}; this design is ${H > W ? 'vertical' : 'landscape'}.` });
    const zones = [];
    if (out.crop) zones.push({ ...out.crop, kind: 'crop' });
    const bad = [];
    for (const l of vis.filter(essential)) {
      const b = inkBounds(l);
      if (out.crop && !inside(b, { x: out.crop.x * W, y: out.crop.y * H, w: out.crop.w * W, h: out.crop.h * H })) bad.push(`${l.name} falls outside the ${out.crop.name}`);
      for (const a of out.avoid ?? []) if (l.role !== 'brand' && overlap(b, { x: a.x * W, y: a.y * H, w: a.w * W, h: a.h * H })) bad.push(`${l.name} sits under the ${a.name}`);
    }
    for (const f of faces) {
      if (out.crop && !inside(f.box, { x: out.crop.x * W, y: out.crop.y * H, w: out.crop.w * W, h: out.crop.h * H })) bad.push(`a face falls outside the ${out.crop.name}`);
      for (const a of out.avoid ?? []) if (overlap(f.box, { x: a.x * W, y: a.y * H, w: a.w * W, h: a.h * H })) bad.push(`a face sits under the ${a.name}`);
    }
    add({ id: 'crop', cat: 'platform', name: 'Crops and overlays', basis: out.crop ? specBasis : 'measured · Studio convention', status: bad.length ? 'warn' : 'pass',
      detail: bad.length ? bad.join('; ') : out.crop || out.avoid?.length ? 'Key elements stay clear of the crop and overlay zones.' : 'No crop or overlay zones defined for this output.' });
    const pw = vert ? CONV.small_preview_width.vertical : CONV.small_preview_width.landscape;
    if (headline) {
      const px = headline.size * (pw / W);
      add({ id: 'small', cat: 'platform', name: `Readable at ${pw} px wide`, basis: 'measured · Studio convention', status: px >= CONV.min_text_px_at_small_preview ? 'pass' : px >= CONV.min_text_px_at_small_preview * 0.75 ? 'warn' : 'fail', layer: headline.id,
        detail: `At ${pw} px wide the headline is ${px.toFixed(1)} px tall (aim ≥ ${CONV.min_text_px_at_small_preview} px).`,
        fix: px >= CONV.min_text_px_at_small_preview ? null : { label: 'Enlarge the headline to the minimum', type: 'doc', apply: (d) => patchLayer(d, headline.id, { size: Math.ceil((CONV.min_text_px_at_small_preview * W) / pw) }) } });
    }
    add({ id: 'spec', cat: 'platform', name: 'Platform spec verified', basis: specBasis, status: unverified ? 'warn' : 'pass',
      detail: platform.status === 'partial' ? `Partly official: ${platform.name}'s own documentation sets the file size and asks for the video's aspect ratio; the pixel size follows common practice. Check the preview in ${platform.name} before publishing.` : platform.status === 'convention' ? `${out.name} is a common post size the Studio offers, not a platform rule: check the size where you post it.` : unverified ? `${platform.name}'s numbers come from third-party guides (no official page found). Confirm in ${platform.name}'s own editor before publishing.` : `Checked against ${platform.source}.` });
  }

  // Scores
  const score = (cat) => {
    const ran = checks.filter((c) => c.cat === cat && c.status !== 'na');
    if (!ran.length) return null;
    return Math.round((100 * ran.reduce((s, c) => s + (c.status === 'pass' ? 1 : c.status === 'warn' ? 0.5 : 0), 0)) / ran.length);
  };
  const scores = Object.fromEntries(CATEGORIES.map(([k]) => [k, score(k)]));
  const vals = Object.values(scores).filter((x) => x !== null);
  const allPass = checks.every((c) => c.status === 'pass' || c.status === 'na');
  let overall = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
  if (!allPass) overall = Math.min(overall, 99);
  const verdict = checks.some((c) => c.status === 'fail') ? 'fail' : checks.some((c) => c.status === 'warn') ? 'warn' : 'pass';
  return { at: new Date().toISOString(), output: v.output, format: ctx.format, bytes: ctx.blob?.size ?? null, overall, scores, verdict, checks };
}

// ---------- fixes ----------
export function patchLayer(doc, id, patch) { const d = clone(doc); const l = d.layers.find((x) => x.id === id); if (l) Object.assign(l, patch); return d; }
export function moveInside(doc, ids, r) {
  const d = clone(doc);
  for (const l of d.layers.filter((x) => ids.includes(x.id))) {
    const b = l.kind === 'text' ? { ...inkBounds(l), dx: inkBounds(l).x - l.x } : { ...bounds(l), dx: 0 };
    if (l.kind === 'text' && b.w > r.w) { l.w = r.w; l.x = r.x; }
    else { if (b.x < r.x) l.x += r.x - b.x; if (b.x + b.w > r.x + r.w) l.x -= b.x + b.w - (r.x + r.w); }
    const h = l.kind === 'text' ? textLayout(l).height : b.h;
    if (l.y < r.y) l.y = r.y; if (l.y + h > r.y + r.h) l.y = r.y + r.h - h;
  }
  return d;
}

// Results stored in the project drop the fix functions (they are rebuilt on the next run).
export const storable = (res) => res && ({ ...res, checks: res.checks.map(({ fix, ...c }) => ({ ...c, fixable: !!fix, fixLabel: fix?.label ?? null })) });
