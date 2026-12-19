// S-12 Alt text: a plain description of a design, written by rules from its layers (no AI). For platforms that accept
// alt text on images, accessible posts, or the description of a published thumbnail. Editable before use.
import { PALETTE, bounds, fontOf } from './render.js';

const colourName = (c) => PALETTE.find(([v]) => v.toLowerCase() === String(c ?? '').toLowerCase())?.[1]?.toLowerCase() ?? null;
const where = (b, doc) => {
  const cx = (b.x + b.w / 2) / doc.w; const cy = (b.y + b.h / 2) / doc.h;
  const h = cx < 0.38 ? 'left' : cx > 0.62 ? 'right' : 'centre'; const v = cy < 0.38 ? 'top' : cy > 0.62 ? 'bottom' : 'middle';
  return h === 'centre' && v === 'middle' ? 'in the centre' : v === 'middle' ? `on the ${h}` : h === 'centre' ? `at the ${v}` : `at the ${v} ${h}`;
};
const bgName = (doc) => {
  if (doc.bgImage?.asset) return 'a blurred photo background';
  const c = colourName(doc.bg?.colors?.[0]);
  return `a ${doc.bg?.type === 'solid' ? '' : 'gradient '}${c ?? 'dark'} background`.replace('  ', ' ');
};

export function altText(doc, { title, assets } = {}) {
  const vis = doc.layers.filter((l) => l.visible !== false);
  const head = vis.find((l) => l.kind === 'text' && l.role === 'headline');
  const sub = vis.find((l) => l.kind === 'text' && l.role === 'sub');
  const tag = vis.find((l) => l.kind === 'text' && l.role === 'tag');
  const parts = [];
  parts.push(title ? `Thumbnail for “${title}”.` : 'Video thumbnail.');
  if (head) {
    const words = String(head.text).trim(); const col = colourName(head.color);
    const acc = head.accent && colourName(head.accent);
    parts.push(`Large ${fontOf(head.font).cat === 'Impact' ? 'bold ' : ''}headline “${words}”${col ? ` in ${col}` : ''}${acc ? `, with ${Array.isArray(head.accentWords) && head.accentWords.length > 1 ? 'key words' : 'the key word'} in ${acc}` : ''}, ${where(bounds(head), doc)}, on ${bgName(doc)}.`);
  } else parts.push(`On ${bgName(doc)}.`);
  if (sub?.text) parts.push(`Below it: “${String(sub.text).trim()}”.`);
  const person = vis.find((l) => l.kind === 'image' && (l.role === 'subject' || assets?.[l.asset]?.faces?.length));
  if (person) parts.push(`A photo of a person ${where(bounds(person), doc)}${assets?.[person.asset]?.cutoutOf ? ', cut out from its background' : ''}.`);
  const screens = vis.filter((l) => l.kind === 'screen');
  if (screens.length >= 2) parts.push('Two interface screens: a “before” screen marked with a cross and an “after” screen marked with a tick and an electric outline.');
  else if (screens.length) parts.push(`An interface screen ${where(bounds(screens[0]), doc)}.`);
  const code = vis.find((l) => l.kind === 'code');
  if (code) parts.push(`A code panel ${where(bounds(code), doc)} showing: ${String(code.code).split('\n').map((s) => s.trim()).filter(Boolean).join(' ')}`.replace(/\s+$/, '') + '.');
  const number = vis.find((l) => l.kind === 'text' && l.role === 'number');
  if (number) parts.push(`A large number “${number.text}” in a ring ${where(bounds(number), doc)}.`);
  const otherImg = vis.filter((l) => l.kind === 'image' && l !== person);
  if (otherImg.length) parts.push(`${otherImg.length === 1 ? 'An image' : `${otherImg.length} images`} ${where(bounds(otherImg[0]), doc)}.`);
  if (vis.some((l) => l.kind === 'mark' && l.role !== 'brand')) parts.push('The Clovert radar mark.');
  if (tag?.text) parts.push(`Series tag “${String(tag.text).trim()}” at the top.`);
  if (vis.some((l) => l.role === 'brand')) parts.push('Clovert brand mark in the corner.');
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}
