// Weekly Radar triage (ARCHITECTURE.md §6.3). Walks untriaged inbox items, newest first.
// Keeping an item REQUIRES one maturity label and writes records/radar/<date>-<slug>.md (BR-05, IR-04).
//   npm run triage                 all untriaged
//   npm run triage -- --cat B      only items whose source covers category B
//   npm run triage -- --limit 15   stop after 15 items
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { stdin, stdout } from 'node:process';
import * as yaml from 'js-yaml';
import { loadInbox, loadValues, INBOX_PATH, RECORDS_DIR, slugify } from './lib/records.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : undefined; };
const V = loadValues();
const inbox = loadInbox();
const cat = arg('--cat')?.toUpperCase();
const limit = Number(arg('--limit')) || Infinity;
const queue = inbox.items.filter((i) => i.state === 'new' && (!cat || i.categories?.includes(cat))).slice(0, limit);

const save = () => writeFileSync(INBOX_PATH, JSON.stringify(inbox, null, 2));
// Line-queue reader: works both interactively and with piped input.
const rl = createInterface({ input: stdin, terminal: false });
const lines = [];
let waiting = null;
let closed = false;
rl.on('line', (l) => (waiting ? (waiting(l), (waiting = null)) : lines.push(l)));
rl.on('close', () => { closed = true; if (waiting) waiting(null); });
const ask = (prompt) => {
  stdout.write(prompt);
  if (lines.length) { const l = lines.shift(); if (!stdin.isTTY) stdout.write(`${l}\n`); return Promise.resolve(l); }
  if (closed) { stdout.write('\n'); return Promise.resolve(null); }
  return new Promise((r) => (waiting = r));
};

async function choose(prompt, allowed, def) {
  for (;;) {
    const ans = await ask(`${prompt}${def ? ` [${def}]` : ''}: `);
    if (ans === null) return allowed.includes('q') ? 'q' : def ?? allowed[0];
    const a = ans.trim() || def;
    if (allowed.includes(a)) return a;
    console.log(`  → choose one of: ${allowed.join(', ')}`);
  }
}

console.log(`\nClovert Dev Radar triage: ${queue.length} untriaged item(s)${cat ? ` in category ${cat}` : ''}.`);
console.log('Importance test: does it change how I build in my current domains? Is it stable or close to stable? Would my audience act on it this year? Two yeses → keep.\n');

let kept = 0;
for (const [n, item] of queue.entries()) {
  console.log(`\n[${n + 1}/${queue.length}] ${item.date ?? 'no date'} · ${item.sourceName}${item.official ? ' (official)' : ''}`);
  console.log(`  ${item.title}`);
  if (item.summary) console.log(`  ${item.summary.slice(0, 200)}`);
  console.log(`  ${item.link}`);
  const action = await choose('  (k)eep  (d)ismiss  (s)kip  (q)uit', ['k', 'd', 's', 'q'], 's');
  if (action === 'q') break;
  if (action === 's') continue;
  if (action === 'd') { item.state = 'dismissed'; save(); continue; }

  console.log('  Open the ORIGINAL source before labelling. Experimental or proposed ≠ established (IR-05).');
  const category = await choose(`  category ${V.category.map((c) => `${c}=${V.category_names[c]}`).join(' · ')}\n  category`, V.category, item.categories?.[0]);
  V.maturity.forEach((m, i) => console.log(`    ${i + 1}. ${V.maturity_names[m]}`));
  const mIdx = await choose('  maturity (1–8)', V.maturity.map((_, i) => String(i + 1)));
  const maturity = V.maturity[Number(mIdx) - 1];
  const relevance = Number(await choose('  relevance 1 low · 2 medium · 3 high', ['1', '2', '3'], '2'));
  const experiment = ((await ask('  practical experiment (optional): ')) ?? '').trim();
  const content = ((await ask('  content opportunity (optional, e.g. DEVELOPER INSIGHTS short): ')) ?? '').trim();
  const topics = ((await ask('  related topic slugs, comma-separated (optional): ')) ?? '').split(',').map((s) => s.trim()).filter(Boolean);

  const date = item.date ?? new Date().toISOString().slice(0, 10);
  let slug = `${date}-${slugify(item.title)}`;
  const dir = join(RECORDS_DIR, 'radar');
  mkdirSync(dir, { recursive: true });
  for (let i = 2; existsSync(join(dir, `${slug}.md`)); i++) slug = `${date}-${slugify(item.title)}-${i}`;
  const fm = { type: 'update', title: item.title, source_url: item.link, source: item.sourceName, category, date, maturity, relevance, experiment: experiment || null, content_opportunity: content || null, topics };
  writeFileSync(join(dir, `${slug}.md`), `---\n${yaml.dump(fm, { lineWidth: -1 })}---\n# ${item.title}\n\n${item.summary ?? ''}\n\n## Why it matters\n\n## Verification notes\n`);
  item.state = 'triaged';
  item.record = slug;
  save();
  kept++;
  console.log(`  ✓ saved records/radar/${slug}.md`);
}
rl.close();
console.log(`\nDone. ${kept} kept. Remaining untriaged: ${inbox.items.filter((i) => i.state === 'new').length}.`);
