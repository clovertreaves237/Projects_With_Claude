// Thumbnail Studio project storage (approved 2026-12-18). Under `npm run dev` projects are files in studio/<slug>/
// (scripts/lib/studio-api.mjs). In the static build there is no server, so projects live in this browser's
// IndexedDB instead; the library says which one is in use. Images are kept apart from project.json as assets.
//
// In memory a project carries assets as { [id]: { src, name, type, file? } } where src is a data: URL (new or
// browser-stored) or the server URL of the saved file.

const DB = 'clovert-studio'; const STORE = 'projects'; const KITS = 'kits'; const TEMPLATES = 'templates'; const HISTORY = 'history';
const idb = () => new Promise((resolve, reject) => {
  const r = indexedDB.open(DB, 3);
  r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'slug' }); if (!db.objectStoreNames.contains(KITS)) db.createObjectStore(KITS, { keyPath: 'id' }); if (!db.objectStoreNames.contains(TEMPLATES)) db.createObjectStore(TEMPLATES, { keyPath: 'id' }); if (!db.objectStoreNames.contains(HISTORY)) db.createObjectStore(HISTORY, { keyPath: 'key' }); };
  r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
});
const tx = async (mode, fn, store = STORE) => { const db = await idb(); return new Promise((resolve, reject) => { const t = db.transaction(store, mode); const s = t.objectStore(store); const req = fn(s); t.oncomplete = () => resolve(req?.result); t.onerror = () => reject(t.error); }); };

async function call(method, path, body) {
  const r = await fetch(`./api/studio${path}`, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
  return j;
}
async function kitCall(method, path, body, kind = 'kits') {
  const r = await fetch(`./api/studio-${kind}${path}`, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
  return j;
}
// Undo history (P-18): kept in this browser for every project, whichever store holds the project itself.
// Key: <slug>:<design id>; at most 30 steps each way, so it stays small.
const historyApi = {
  async loadHistory(slug) { try { const all = (await tx('readonly', (s) => s.getAll(), HISTORY)) ?? []; return Object.fromEntries(all.filter((h) => h.key.startsWith(`${slug}:`)).map((h) => [h.key.slice(slug.length + 1), { past: h.past ?? [], future: h.future ?? [] }])); } catch { return {}; } },
  async saveHistory(slug, hist) { try { await tx('readwrite', (s) => { let last; for (const [id, h] of Object.entries(hist)) last = s.put({ key: `${slug}:${id}`, past: h.past.slice(-30), future: h.future.slice(-30) }); return last; }, HISTORY); } catch { /* storage full or blocked: undo still works for this session */ } },
  async clearHistory(slug) { try { const all = (await tx('readonly', (s) => s.getAll(), HISTORY)) ?? []; await tx('readwrite', (s) => { let last; for (const h of all) if (h.key.startsWith(`${slug}:`)) last = s.delete(h.key); return last; }, HISTORY); } catch { /* nothing to clear */ } },
};
const assetUrl = (slug, file) => `./api/studio/${slug}/assets/${file}`;

export const slugify = (s) => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60).replace(/-+$/, '') || `thumb-${Date.now().toString(36)}`;

export function makeStore(server) {
  if (server) return {
    kind: 'files',
    where: (slug) => `studio/${slug}/`,
    async list() { return (await call('GET', '')).projects; },
    async load(slug) {
      const { project } = await call('GET', `/${slug}`);
      const assets = Object.fromEntries(Object.entries(project.assets ?? {}).map(([id, a]) => [id, { ...a, src: assetUrl(slug, a.file) }]));
      return { ...project, assets };
    },
    async exists(slug) { return (await call('GET', '')).projects.some((x) => x.slug === slug); },
    async save(p) {
      const assets = {};
      const pending = [];
      for (const [id, a] of Object.entries(p.assets ?? {})) {
        if (a.src?.startsWith('data:')) pending.push([id, a]);
        else { const { src, ...meta } = a; assets[id] = meta; } // name, type, file, size, faces, cutout box…
      }
      // project.json first (the asset route needs the folder), then the new images, then project.json with their file names.
      const meta = { ...p, assets };
      await call('PUT', `/${p.slug}`, meta);
      for (const [id, a] of pending) {
        const { file } = await call('POST', `/${p.slug}/assets`, { id, dataUrl: a.src });
        const { src, ...meta } = a; assets[id] = { ...meta, file };
      }
      const { project } = await call('PUT', `/${p.slug}`, { ...p, assets });
      return { ...project, assets: Object.fromEntries(Object.entries(assets).map(([id, a]) => [id, { ...a, src: assetUrl(p.slug, a.file) }])) };
    },
    async remove(slug) { await call('DELETE', `/${slug}`, {}); },
    async duplicate(slug) { return (await call('POST', `/${slug}/duplicate`, {})).slug; },
    async saveExport(slug, file, dataUrl) { return call('POST', `/${slug}/exports`, { file, dataUrl }); },
    async listKits() { return (await kitCall('GET', '')).kits; },
    async saveKit(k) { return (await kitCall('PUT', `/${k.id}`, k)).kit; },
    async removeKit(id) { await kitCall('DELETE', `/${id}`, {}); },
    async listTemplates() { return (await kitCall('GET', '', undefined, 'templates')).templates; },
    async saveTemplate(t) { return (await kitCall('PUT', `/${t.id}`, t, 'templates')).template; },
    async removeTemplate(id) { await kitCall('DELETE', `/${id}`, {}, 'templates'); },
    ...historyApi,
  };
  return {
    kind: 'browser',
    where: () => 'this browser (IndexedDB)',
    async list() {
      const all = (await tx('readonly', (s) => s.getAll())) ?? [];
      return all.map((p) => ({ slug: p.slug, title: p.title, video_title: p.brief?.title, category: p.brief?.category ?? '', platforms: p.brief?.platforms ?? [], variations: p.variations?.length ?? 0, exports: p.exports?.length ?? 0, created: p.created, modified: p.modified, cover: p.cover ? 'inline' : null, coverSrc: p.assets?.cover?.src ?? null, video: p.video ?? null, demo: !!p.demo }))
        .sort((a, b) => String(b.modified).localeCompare(String(a.modified)));
    },
    async load(slug) { const p = await tx('readonly', (s) => s.get(slug)); if (!p) throw new Error(`No studio project called ${slug}`); return p; },
    async exists(slug) { return !!(await tx('readonly', (s) => s.get(slug))); },
    async save(p) { const now = new Date().toISOString(); const out = { ...p, created: p.created ?? now, modified: now }; await tx('readwrite', (s) => s.put(out)); return out; },
    async remove(slug) { await tx('readwrite', (s) => s.delete(slug)); },
    async duplicate(slug) {
      const p = await this.load(slug); let copy = `${slug.replace(/-copy(-\d+)?$/, '')}-copy`;
      for (let i = 2; await this.exists(copy); i++) copy = `${slug.replace(/-copy(-\d+)?$/, '')}-copy-${i}`;
      const now = new Date().toISOString();
      await tx('readwrite', (s) => s.put({ ...p, slug: copy, title: `${p.title} (copy)`, created: now, modified: now, exports: [], demo: false }));
      return copy;
    },
    async saveExport() { return null; },
    async listKits() { return ((await tx('readonly', (s) => s.getAll(), KITS)) ?? []).sort((a, b) => String(a.name).localeCompare(String(b.name))); },
    async saveKit(k) { const out = { ...k, modified: new Date().toISOString() }; await tx('readwrite', (s) => s.put(out), KITS); return out; },
    async removeKit(id) { await tx('readwrite', (s) => s.delete(id), KITS); },
    async listTemplates() { return ((await tx('readonly', (s) => s.getAll(), TEMPLATES)) ?? []).sort((a, b) => String(a.name).localeCompare(String(b.name))); },
    async saveTemplate(t) { const out = { ...t, modified: new Date().toISOString() }; await tx('readwrite', (s) => s.put(out), TEMPLATES); return out; },
    async removeTemplate(id) { await tx('readwrite', (s) => s.delete(id), TEMPLATES); },
    ...historyApi,
  };
}
