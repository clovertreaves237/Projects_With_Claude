// Shared search: accent- and case-insensitive, every word must match (in any order),
// word starts rank above mid-word hits, and a small fuzzy fallback catches typos like "flexbx".
export const norm = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
export const tokens = (q) => norm(q).split(/[\s,/]+/).filter(Boolean);

// Characters of `t` appear in order in `hay`, without long gaps (cheap typo tolerance).
function fuzzy(hay, t) {
  if (t.length < 4) return false;
  let i = 0; let gap = 0;
  for (const ch of hay) {
    if (ch === t[i]) { i++; gap = 0; if (i === t.length) return true; }
    else if (i > 0 && ++gap > 2) { i = 0; gap = 0; }
  }
  return false;
}

// Plain filter for page-level search boxes.
export function matches(text, q) {
  const ts = tokens(q);
  if (!ts.length) return true;
  const hay = norm(text);
  return ts.every((t) => hay.includes(t) || hay.split(/\W+/).some((w) => fuzzy(w, t)));
}

// Ranked score for the command palette. Fields: title (strong), sub (medium), keywords (weak).
export function score(item, q) {
  const ts = tokens(q);
  if (!ts.length) return 0;
  const title = norm(item.title);
  const sub = norm(item.sub);
  const kw = norm(item.keywords);
  const words = title.split(/[^a-z0-9]+/);
  let total = 0;
  for (const t of ts) {
    let s = 0;
    if (words.some((w) => w.startsWith(t))) s = 6;
    else if (title.includes(t)) s = 4;
    else if (sub.includes(t)) s = 2.5;
    else if (kw.includes(t)) s = 1.5;
    else if (words.some((w) => fuzzy(w, t))) s = 1;
    if (!s) return 0;
    total += s;
  }
  const whole = norm(q).trim();
  if (title === whole) total += 12;
  else if (title.startsWith(whole)) total += 6;
  return total + (item.boost ?? 0);
}

// Split text into [text, isMatch] parts for highlighting.
export function highlight(text, q) {
  const s = String(text ?? '');
  const ts = tokens(q).filter((t) => t.length > 0);
  if (!ts.length) return [[s, false]];
  const n = norm(s);
  const marks = new Array(s.length).fill(false);
  for (const t of ts) {
    let i = n.indexOf(t);
    while (i !== -1) { for (let k = i; k < i + t.length && k < s.length; k++) marks[k] = true; i = n.indexOf(t, i + t.length); }
  }
  const out = [];
  for (let i = 0; i < s.length; i++) {
    if (out.length && out.at(-1)[1] === marks[i]) out.at(-1)[0] += s[i];
    else out.push([s[i], marks[i]]);
  }
  return out;
}
