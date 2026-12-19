// P-08: save a record without reformatting it. Only the front-matter keys whose values changed are rewritten;
// every other line (order, quoting, folded strings, blank lines, comments) stays byte-for-byte as it was.
// An inline comment on a changed scalar line ("status: idea   # idea | scripting | …") is kept. New keys go at the
// end of the front matter. The result is parsed again and must give exactly the intended data; if it does not
// (an unusual layout), the caller falls back to a full rewrite, so a save is never wrong, only sometimes reformatted.
import * as yaml from 'js-yaml';

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
// '' and null mean the same here (the API stores empty answers as null), and dates compare as YYYY-MM-DD.
const norm = (v) => (v === '' ? null : JSON.parse(JSON.stringify(v ?? null, (k, x) => (x instanceof Date ? x.toISOString().slice(0, 10) : x))));

// → the new file text, or null when it cannot be patched safely.
export function patchFrontmatter(raw, before, after) {
  const m = /^(---\r?\n)([\s\S]*?)(\r?\n---\r?\n?)([\s\S]*)$/.exec(raw);
  if (!m) return null;
  const eol = m[1].includes('\r') ? '\r\n' : '\n';
  const lines = m[2].split(/\r?\n/);
  const isKey = (l) => /^[A-Za-z_][\w-]*\s*:/.test(l);
  const keyOf = (l) => l.match(/^([A-Za-z_][\w-]*)\s*:/)?.[1];
  for (const k of Object.keys(after)) {
    if (same(norm(before[k]), norm(after[k]))) continue;
    const dumped = yaml.dump({ [k]: after[k] ?? null }, { lineWidth: -1, noRefs: true }).replace(/\n$/, '').split('\n');
    const i = lines.findIndex((l) => keyOf(l) === k);
    if (i < 0) { lines.push(...dumped); continue; }
    // The key's block: its line plus indented lines, column-0 list items and blank lines, up to the next key or comment.
    let j = i + 1;
    while (j < lines.length && !isKey(lines[j]) && !/^#/.test(lines[j]) && (lines[j] === '' || /^[\s-]/.test(lines[j]))) j++;
    while (j > i + 1 && lines[j - 1].trim() === '') j--; // leave trailing blank lines in place
    // Keep a trailing comment when the old and new values are both one-line scalars.
    const comment = j === i + 1 && dumped.length === 1 ? lines[i].match(/^[^#'"]*?(\s+#.*)$/)?.[1] ?? '' : '';
    lines.splice(i, j - i, ...(comment ? [dumped[0] + comment] : dumped));
  }
  const text = `${m[1]}${lines.join(eol)}${m[3]}${m[4]}`;
  let parsed;
  try { parsed = yaml.load(lines.join('\n')) ?? {}; } catch { return null; }
  for (const k of new Set([...Object.keys(parsed), ...Object.keys(after)])) if (!same(norm(parsed[k]), norm(after[k] ?? (k in after ? null : parsed[k])))) return null;
  return text;
}
