// Shared loading helpers for records/ (Markdown + YAML frontmatter).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import * as yaml from 'js-yaml';

// CLOVERT_ROOT lets the automated tests run against a temporary copy of the project.
export const ROOT = process.env.CLOVERT_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const RECORDS_DIR = join(ROOT, 'records');
export const RADAR_DIR = join(ROOT, 'radar');
export const INBOX_PATH = join(RADAR_DIR, 'inbox.json');

export function loadValues() {
  return yaml.load(readFileSync(join(ROOT, 'schema', 'values.yaml'), 'utf8'));
}

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') || name === '_templates') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (name.endsWith('.md')) out.push(full);
  }
  return out;
}

// Returns [{ slug, type, file, data, body, raw }]
export function loadRecords() {
  return walk(RECORDS_DIR).map((file) => {
    const raw = readFileSync(file, 'utf8');
    let parsed;
    try {
      parsed = matter(raw);
    } catch (err) {
      return { slug: basename(file, '.md'), type: null, file: rel(file), data: {}, body: '', raw, parseError: err.message };
    }
    // gray-matter turns unquoted dates into Date objects; normalise to YYYY-MM-DD strings.
    const data = JSON.parse(JSON.stringify(parsed.data, (k, v) => v), (k, v) =>
      typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/.test(v) ? v.slice(0, 10) : v);
    return { slug: basename(file, '.md'), type: data.type ?? null, file: rel(file), data, body: parsed.content.trim(), raw };
  });
}

export function loadInbox() {
  if (!existsSync(INBOX_PATH)) return { updated: null, sources: {}, items: [] };
  return JSON.parse(readFileSync(INBOX_PATH, 'utf8'));
}

export function loadSources() {
  return yaml.load(readFileSync(join(RADAR_DIR, 'sources.yaml'), 'utf8'));
}

export const rel = (p) => relative(ROOT, p).replaceAll('\\', '/');

export function slugify(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60);
}
