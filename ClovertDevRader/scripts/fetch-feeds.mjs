// Fetches every feed in radar/sources.yaml and merges new items into radar/inbox.json.
// Runs locally (owner decision O6). Nothing here becomes content: items wait for
// `npm run triage`, which requires a maturity label (BR-05).
//   npm run feeds                 fetch all
//   npm run feeds -- --days 30    keep a shorter window (default 60)
import { writeFileSync, mkdirSync } from 'node:fs';
import { XMLParser } from 'fast-xml-parser';
import { loadSources, loadInbox, INBOX_PATH, RADAR_DIR } from './lib/records.mjs';

const KEEP_DAYS = Number(process.argv[process.argv.indexOf('--days') + 1]) || 60;
const TIMEOUT_MS = 20_000;
const CONCURRENCY = 4;
const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text' });

const text = (v) => (v == null ? '' : typeof v === 'object' ? text(v['#text'] ?? '') : String(v)).trim();
const list = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);
const strip = (html) => text(html).replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 280);

function atomLink(links) {
  const all = list(links);
  const alt = all.find((l) => !l['@rel'] || l['@rel'] === 'alternate') ?? all[0];
  return alt?.['@href'] ?? text(alt);
}

export function parseFeed(xml) {
  const doc = parser.parse(xml);
  if (doc.rss?.channel) {
    return list(doc.rss.channel.item).map((i) => ({
      title: strip(i.title),
      link: text(i.link) || text(i.guid),
      date: text(i.pubDate) || text(i['dc:date']),
      summary: strip(i.description),
    }));
  }
  if (doc.feed) {
    return list(doc.feed.entry).map((e) => ({
      title: strip(e.title),
      link: atomLink(e.link),
      date: text(e.updated) || text(e.published),
      summary: strip(e.summary ?? e.content),
    }));
  }
  if (doc['rdf:RDF']) {
    return list(doc['rdf:RDF'].item).map((i) => ({ title: strip(i.title), link: text(i.link), date: text(i['dc:date']), summary: strip(i.description) }));
  }
  throw new Error('not an RSS/Atom document');
}

async function fetchSource(src) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(src.feed, { signal: ctrl.signal, headers: { 'User-Agent': 'clovert-dev-radar/0.1 (personal feed reader)', Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseFeed(await res.text());
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const { sources } = loadSources();
  const inbox = loadInbox();
  const known = new Map(inbox.items.map((i) => [i.id, i]));
  const cutoff = Date.now() - KEEP_DAYS * 864e5;
  const status = {};
  let added = 0;

  const queue = sources.filter((s) => s.feed);
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const src = queue.shift();
      try {
        const items = await fetchSource(src);
        let fresh = 0;
        for (const it of items) {
          if (!it.link || !it.title) continue;
          const t = Date.parse(it.date);
          const date = Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10);
          if (date && t < cutoff) continue;
          const id = it.link;
          if (known.has(id)) continue;
          known.set(id, { id, title: it.title, link: it.link, date, summary: it.summary, source: src.id, sourceName: src.name, categories: src.categories, official: !!src.official, state: 'new' });
          fresh++;
        }
        added += fresh;
        status[src.id] = { ok: true, items: items.length, new: fresh, at: new Date().toISOString() };
        console.log(`  ok    ${src.name.padEnd(36)} ${String(items.length).padStart(3)} items, ${fresh} new`);
      } catch (e) {
        status[src.id] = { ok: false, error: e.name === 'AbortError' ? 'timeout' : e.message, at: new Date().toISOString() };
        console.log(`  FAIL  ${src.name.padEnd(36)} ${status[src.id].error}`);
      }
    }
  });
  await Promise.all(workers);

  // Keep triaged/dismissed history inside the window; drop old untouched items.
  const items = [...known.values()]
    .filter((i) => !i.date || Date.parse(i.date) >= cutoff)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const manual = sources.filter((s) => !s.feed).map(({ id, name, site, manual: freq, categories }) => ({ id, name, site, frequency: freq, categories }));

  mkdirSync(RADAR_DIR, { recursive: true });
  writeFileSync(INBOX_PATH, JSON.stringify({ updated: new Date().toISOString(), keepDays: KEEP_DAYS, sources: status, manual, items }, null, 2));
  const untriaged = items.filter((i) => i.state === 'new').length;
  console.log(`\n${added} new item(s). Inbox: ${items.length} total, ${untriaged} untriaged.`);
  console.log(`Manual checks: ${manual.map((m) => `${m.name} (${m.frequency})`).join(', ')}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
