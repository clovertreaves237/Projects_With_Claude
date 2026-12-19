// S-6 Smart reframe: turn a finished design into another size by re-laying it out, not by shrinking it.
// The layers are sorted into roles: background (full-canvas gradients and shapes, the accent band), text (series tag,
// headline, sub line), brand corner, and the visual group (everything else: screens, code, photos, shapes, labels,
// numbers). Text is re-set for the new width; the visual group is scaled as one block into the space left, so its
// parts keep their relationships; a detected face is kept inside the platform's crop.
import { clone, fitSize, textLayout, bounds, facesInDoc } from './render.js';

const isBg = (l, d) => (l.kind === 'gradient' || l.kind === 'shape') && l.w >= d.w * 0.9 && l.h >= d.h * 0.9;
const scaleLayer = (l, s, ox, oy, b) => {
  const n = { ...clone(l), x: ox + (l.x - b.x) * s, y: oy + (l.y - b.y) * s, w: l.w * s };
  if (l.h != null) n.h = l.h * s;
  for (const k of ['size', 'strokeW', 'radius']) if (l[k] != null) n[k] = l[k] * s;
  if (l.outline?.width) n.outline = { ...l.outline, width: l.outline.width * s };
  if (l.border?.width) n.border = { ...l.border, width: l.border.width * s };
  if (l.sticker?.width) n.sticker = { ...l.sticker, width: l.sticker.width * s };
  return n;
};

export function reframe(doc, out, assets) {
  const W = out.w; const H = out.h; const vertical = H / W > 1.2;
  const crop = out.crop ? { y0: out.crop.y * H, y1: (out.crop.y + out.crop.h) * H } : { y0: 0, y1: H };
  const m = W * (vertical ? 0.07 : 0.045);
  const k = W / doc.w;
  const d = { ...clone(doc), w: W, h: H, layers: [] };
  const role = (r) => doc.layers.filter((l) => l.kind === 'text' && l.role === r && l.visible !== false);
  const used = new Set();
  const take = (ls) => { ls.forEach((l) => used.add(l.id)); return ls; };

  // Background: stretched to the new canvas; the accent band stays a full-height strip.
  for (const l of doc.layers) {
    if (isBg(l, doc)) { used.add(l.id); d.layers.push({ ...clone(l), x: 0, y: 0, w: W, h: H }); }
    else if (l.name === 'Accent band') { used.add(l.id); d.layers.push({ ...clone(l), x: 0, y: 0, w: l.w * k * (vertical ? 1.6 : 1), h: H }); }
  }
  const tag = take(role('tag'))[0]; const head = take(role('headline'))[0]; const sub = take(role('sub'))[0];
  const brand = take(doc.layers.filter((l) => l.role === 'brand'));
  const underline = take(doc.layers.filter((l) => l.kind === 'shape' && l.name === 'Underline'));
  const visual = doc.layers.filter((l) => !used.has(l.id) && l.visible !== false);
  const textCol = vertical ? { x: m, w: W - m * 2 } : { x: m, w: W * (visual.length ? 0.5 : 0.7) - m };

  let y = vertical ? crop.y0 + m * 0.6 : m * 0.9;
  if (tag) { const t = { ...clone(tag), x: textCol.x, y, w: textCol.w, size: W * (vertical ? 0.034 : 0.0155) }; d.layers.push(t); y += textLayout(t).height + (vertical ? m * 0.9 : 0); }
  let headBox = null;
  if (head) {
    const max = vertical ? W * 0.15 : (visual.length ? W * 0.085 : W * 0.11);
    const size = fitSize(head.text, textCol.w, 3, max, W * 0.03, head);
    const h = { ...clone(head), x: textCol.x, w: textCol.w, size, ...(head.outline?.width ? { outline: { ...head.outline, width: size * 0.05 } } : {}) };
    const hh = textLayout(h).height;
    const subH = sub ? W * (vertical ? 0.034 : 0.017) * 1.4 + W * 0.02 : 0;
    h.y = vertical ? y + m * 0.4 : Math.max(y + W * 0.03, (H - hh - subH) / 2);
    d.layers.push(h); headBox = { y: h.y, h: hh };
    y = h.y + hh;
  }
  for (const u of underline) d.layers.push({ ...clone(u), x: textCol.x, y: y + W * 0.006, w: W * (vertical ? 0.3 : 0.16), h: W * 0.008 });
  if (sub) { const s = { ...clone(sub), x: textCol.x, y: y + W * 0.018, w: textCol.w, size: W * (vertical ? 0.034 : 0.017) }; d.layers.push(s); y = s.y + textLayout(s).height; }

  // Brand corner: same place as the templates put it.
  const bs = W * (vertical ? 0.07 : 0.034);
  const by = (vertical ? crop.y1 - m * 0.5 : H - m * 0.8) - bs;
  const mark = brand.find((l) => l.kind === 'mark'); const word = brand.find((l) => l.kind === 'text');
  if (mark) d.layers.push({ ...clone(mark), x: m, y: by, w: bs, h: bs });
  if (word) d.layers.push({ ...clone(word), x: m + bs * 1.25, y: by + bs * 0.18, w: W * 0.4, size: bs * 0.62 });

  // Visual group: one block, scaled to fit the area left, centred; faces kept inside the crop.
  if (visual.length) {
    const b = (() => { const bs2 = visual.map(bounds); const x = Math.min(...bs2.map((q) => q.x)); const yy = Math.min(...bs2.map((q) => q.y)); return { x, y: yy, w: Math.max(...bs2.map((q) => q.x + q.w)) - x, h: Math.max(...bs2.map((q) => q.y + q.h)) - yy }; })();
    const area = vertical
      ? { x: m, y: y + W * 0.06, w: W - m * 2, h: by - W * 0.04 - (y + W * 0.06) }
      : { x: W * 0.54, y: m, w: W * 0.46 - m, h: H - m * 2 };
    const subject = visual.some((l) => l.role === 'subject');
    // Side-by-side panels (before/after screens, two photos) become a stack on a tall canvas, each at full width.
    const majors = visual.filter((l) => ['screen', 'image', 'code'].includes(l.kind) || (l.kind === 'shape' && l.w > b.w * 0.3 && l.h > b.h * 0.25)).sort((p, q) => p.x - q.x);
    const sideBySide = majors.length >= 2 && majors.length <= 4 && majors.every((l, i) => i === 0 || l.x >= majors[i - 1].x + majors[i - 1].w * 0.8);
    if (vertical && b.w / b.h > 1.4 && sideBySide && !subject) {
      const cols = majors.map((mj) => ({ mj, items: [] }));
      for (const l of visual) { const cx = bounds(l).x + bounds(l).w / 2; const col = cols.reduce((best, c) => (Math.abs(c.mj.x + c.mj.w / 2 - cx) < Math.abs(best.mj.x + best.mj.w / 2 - cx) ? c : best)); col.items.push(l); }
      const gb = cols.map((c) => { const bs2 = c.items.map(bounds); const x = Math.min(...bs2.map((q) => q.x)); const yy = Math.min(...bs2.map((q) => q.y)); return { x, y: yy, w: Math.max(...bs2.map((q) => q.x + q.w)) - x, h: Math.max(...bs2.map((q) => q.y + q.h)) - yy }; });
      const gap = W * 0.06;
      const sumH = gb.reduce((t, g) => t + g.h * (area.w / g.w), 0);
      const fit = Math.min(1, (area.h - gap * (cols.length - 1)) / sumH);
      let yy = area.y + (area.h - (sumH * fit + gap * (cols.length - 1))) / 2;
      cols.forEach((c, i) => {
        const sc = (area.w / gb[i].w) * fit; const ox = area.x + (area.w - gb[i].w * sc) / 2;
        for (const l of c.items) d.layers.push(scaleLayer(l, sc, ox, yy, gb[i]));
        yy += gb[i].h * sc + gap;
      });
    } else {
      // A person photo stands on the bottom edge (no floating torso); everything else is centred.
      const s = Math.min(area.w / b.w, area.h / b.h);
      const ox = area.x + (area.w - b.w * s) / 2;
      const oy = subject ? area.y + area.h - b.h * s + (vertical ? 0 : m) : area.y + (area.h - b.h * s) / 2;
      for (const l of visual) d.layers.push(scaleLayer(l, s, ox, oy, b));
    }
    const faces = facesInDoc(d, assets);
    for (const f of faces) {
      const shift = f.box.y < crop.y0 ? crop.y0 - f.box.y : f.box.y + f.box.h > crop.y1 ? crop.y1 - (f.box.y + f.box.h) : 0;
      if (shift) for (const l of d.layers) if (visual.some((v) => v.id === l.id)) l.y += shift;
    }
  }
  // Keep the original stacking order.
  const order = new Map(doc.layers.map((l, i) => [l.id, i]));
  d.layers.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  if (headBox) d.reframedFrom = { w: doc.w, h: doc.h };
  return d;
}
