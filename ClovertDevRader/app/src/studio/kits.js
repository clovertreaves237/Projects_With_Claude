// S-2 Series kits: a series' look saved once and applied to every episode, so a channel's thumbnails belong together.
// A kit is settings only (no images): background, dot grid, vignette, and the type styles of the headline, sub line
// and series tag, plus whether the brand corner shows. Applying a kit keeps each design's words and layout and
// re-fits the headline so it never overflows its box.
import { clone, fitSize, textLayout } from './render.js';

const TEXT_KEYS = ['font', 'weight', 'color', 'accent', 'gradient', 'outline', 'shadow', 'tracking', 'upper', 'hollow', 'marker', 'bg', 'lineHeight'];
const pick = (l, keys) => (l ? Object.fromEntries(keys.filter((k) => l[k] !== undefined).map((k) => [k, clone(l[k])])) : null);
export const kitId = (name) => String(name ?? '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60) || `kit-${Date.now().toString(36)}`;

export function captureKit(doc, name, series = '') {
  const by = (role) => doc.layers.find((l) => l.kind === 'text' && l.role === role);
  return {
    id: kitId(name), name, series,
    bg: clone(doc.bg), dots: !!doc.dots, vignette: doc.vignette ?? 0,
    headline: pick(by('headline'), TEXT_KEYS), sub: pick(by('sub'), TEXT_KEYS), tag: pick(by('tag'), TEXT_KEYS),
    brand: doc.layers.some((l) => l.role === 'brand' && l.visible !== false),
    created: new Date().toISOString(),
  };
}

export function applyKit(doc, kit) {
  if (!kit) return doc;
  const d = clone(doc);
  d.bg = clone(kit.bg ?? d.bg); d.dots = !!kit.dots; d.vignette = kit.vignette ?? 0;
  for (const l of d.layers) {
    if (l.kind !== 'text') { if (l.role === 'brand') l.visible = kit.brand !== false; continue; }
    const style = l.role === 'headline' ? kit.headline : l.role === 'sub' ? kit.sub : l.role === 'tag' ? kit.tag : null;
    if (l.role === 'brand') { l.visible = kit.brand !== false; continue; }
    if (!style) continue;
    Object.assign(l, clone(style));
    if (l.role === 'headline') {
      // Same box, new face: the largest size that still fits on the lines it had (at most three).
      const lines = Math.min(3, Math.max(1, textLayout(doc.layers.find((x) => x.id === l.id)).lines.length));
      l.size = fitSize(l.text, l.w, lines, l.size * 1.2, Math.max(8, l.size * 0.5), l);
    }
  }
  return d;
}
