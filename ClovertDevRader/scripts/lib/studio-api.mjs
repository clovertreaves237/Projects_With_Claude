// Thumbnail Studio storage, for `npm run dev` only (called from records-api.mjs). Approved 2026-12-18:
// local files, no backend, no database.
//
//   studio/<project>/project.json     the project: brief, concepts, variations (layer documents), evaluations, export log
//   studio/<project>/assets/<id>.ext  images the user added (photos, screenshots, references) and cover.jpg
//   studio/<project>/exports/<file>   exported thumbnails (git-ignored: they can be re-exported at any time)
//
//   GET    /api/studio                          → { projects: [summary] }
//   GET    /api/studio/<slug>                   → { project }
//   PUT    /api/studio/<slug>                   save project.json (no image data inside; images are assets)
//   DELETE /api/studio/<slug>                   delete the project folder
//   POST   /api/studio/<slug>/duplicate         copy the folder → { slug }
//   POST   /api/studio/<slug>/assets            { id, dataUrl } → { file }
//   GET    /api/studio/<slug>/assets/<file>     the image
//   POST   /api/studio/<slug>/exports           { file, dataUrl } → { file, bytes }
//   GET    /api/studio-kits                     → { kits }      series kits (S-2), studio/_kits/<id>.json
//   PUT    /api/studio-kits/<id> · DELETE /api/studio-kits/<id>
//   GET    /api/studio-templates · PUT|DELETE /api/studio-templates/<id>   saved designs (P-18), studio/_templates/
//
// Same safety rules as the records API: JSON bodies only, same-origin writes, slugs and file names restricted.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './records.mjs';

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
const STUDIO = () => join(ROOT, 'studio');
const slugOk = (s) => /^[a-z0-9-]{1,80}$/.test(s);
const fileOk = (s) => /^[a-z0-9][a-z0-9._-]{0,120}$/i.test(s) && !s.includes('..');
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', json: 'application/json', zip: 'application/zip' };
const MAX_PROJECT = 2_000_000;
const MAX_IMAGE = 15_000_000;

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new HttpError(400, 'Body is not valid JSON')); } });
    req.on('error', reject);
  });
}

// data:image/png;base64,... → { ext, buf }. Only the three web image types are accepted.
function decodeImage(dataUrl) {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl ?? ''));
  if (!m) throw new HttpError(422, 'dataUrl must be a base64 PNG, JPEG or WebP image');
  return { ext: m[1] === 'jpeg' ? 'jpg' : m[1], buf: Buffer.from(m[2], 'base64') };
}

const projectDir = (slug) => { if (!slugOk(slug)) throw new HttpError(422, 'Bad project name'); return join(STUDIO(), slug); };
const readProject = (slug) => {
  const f = join(projectDir(slug), 'project.json');
  if (!existsSync(f)) throw new HttpError(404, `No studio project called ${slug}`);
  return JSON.parse(readFileSync(f, 'utf8'));
};

function summary(p) {
  return {
    slug: p.slug, title: p.title, video_title: p.brief?.title ?? '', platforms: p.brief?.platforms ?? [],
    variations: (p.variations ?? []).length, exports: (p.exports ?? []).length, created: p.created, modified: p.modified,
    cover: p.assets?.cover?.file ?? null, video: p.video ?? null, demo: !!p.demo, category: p.brief?.category ?? '',
  };
}

// Returns null when the path is not a studio route, else { status, body } or { status, raw, type }.
// Series kits (S-2): small JSON files, one per kit.
const KITS = () => join(STUDIO(), '_kits');
async function handleKits(req, url) {
  const m = url.pathname.match(/^\/api\/studio-kits(?:\/([a-z0-9-]+))?$/);
  if (!m) return null;
  const id = m[1];
  if (req.method === 'GET' && !id) {
    if (!existsSync(KITS())) return { status: 200, body: { ok: true, kits: [] } };
    const kits = readdirSync(KITS()).filter((f) => f.endsWith('.json')).map((f) => { try { return JSON.parse(readFileSync(join(KITS(), f), 'utf8')); } catch { return null; } }).filter(Boolean)
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    return { status: 200, body: { ok: true, kits } };
  }
  if (!id || !slugOk(id)) throw new HttpError(422, 'Bad kit id');
  if (req.method === 'PUT') {
    const k = await readBody(req, 100_000);
    if (typeof k !== 'object' || !k || JSON.stringify(k).includes('data:')) throw new HttpError(422, 'A kit is settings only (no images)');
    mkdirSync(KITS(), { recursive: true });
    const out = { ...k, id, name: String(k.name ?? id).slice(0, 80), modified: new Date().toISOString() };
    writeFileSync(join(KITS(), `${id}.json`), `${JSON.stringify(out, null, 2)}\n`);
    return { status: 200, body: { ok: true, kit: out } };
  }
  if (req.method === 'DELETE') { rmSync(join(KITS(), `${id}.json`), { force: true }); return { status: 200, body: { ok: true } }; }
  throw new HttpError(405, 'Method not allowed');
}

// Templates (P-18): a saved design (layers, no photos) plus one small JPEG preview for the picker.
const TPL = () => join(STUDIO(), '_templates');
async function handleTemplates(req, url) {
  const m = url.pathname.match(/^\/api\/studio-templates(?:\/([a-z0-9-]+))?$/);
  if (!m) return null;
  const id = m[1];
  if (req.method === 'GET' && !id) {
    if (!existsSync(TPL())) return { status: 200, body: { ok: true, templates: [] } };
    const templates = readdirSync(TPL()).filter((f) => f.endsWith('.json')).map((f) => { try { return JSON.parse(readFileSync(join(TPL(), f), 'utf8')); } catch { return null; } }).filter(Boolean)
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    return { status: 200, body: { ok: true, templates } };
  }
  if (!id || !slugOk(id)) throw new HttpError(422, 'Bad template id');
  if (req.method === 'PUT') {
    const t = await readBody(req, 400_000);
    if (typeof t !== 'object' || !t || !t.doc) throw new HttpError(422, 'A template needs a doc');
    const { preview, ...rest } = t;
    if (JSON.stringify(rest).includes('data:')) throw new HttpError(422, 'Templates keep no photos (only the preview image)');
    if (preview && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(preview)) throw new HttpError(422, 'The preview must be a JPEG data URL');
    mkdirSync(TPL(), { recursive: true });
    const out = { ...rest, preview: preview ?? null, id, name: String(t.name ?? id).slice(0, 80), modified: new Date().toISOString() };
    writeFileSync(join(TPL(), `${id}.json`), `${JSON.stringify(out, null, 2)}\n`);
    return { status: 200, body: { ok: true, template: out } };
  }
  if (req.method === 'DELETE') { rmSync(join(TPL(), `${id}.json`), { force: true }); return { status: 200, body: { ok: true } }; }
  throw new HttpError(405, 'Method not allowed');
}

export async function handleStudio(req, url) {
  if (url.pathname.startsWith('/api/studio-kits')) return handleKits(req, url);
  if (url.pathname.startsWith('/api/studio-templates')) return handleTemplates(req, url);
  const m = url.pathname.match(/^\/api\/studio(?:\/([a-z0-9-]+))?(?:\/(duplicate|assets|exports|media))?(?:\/([^/]+))?$/);
  if (!m) return null;
  const [, slug, sub, file] = m;

  if (req.method === 'GET') {
    if (!slug) {
      if (!existsSync(STUDIO())) return { status: 200, body: { ok: true, projects: [] } };
      const projects = readdirSync(STUDIO(), { withFileTypes: true })
        .filter((d) => d.isDirectory() && slugOk(d.name) && existsSync(join(STUDIO(), d.name, 'project.json')))
        .map((d) => { try { return summary(readProject(d.name)); } catch { return null; } })
        .filter(Boolean).sort((a, b) => String(b.modified).localeCompare(String(a.modified)));
      return { status: 200, body: { ok: true, projects } };
    }
    if (!sub) return { status: 200, body: { ok: true, project: readProject(slug) } };
    if ((sub === 'assets' || sub === 'exports') && file) {
      if (!fileOk(file)) throw new HttpError(422, 'Bad file name');
      const f = join(projectDir(slug), sub, file);
      if (!existsSync(f)) throw new HttpError(404, 'No such file');
      return { status: 200, raw: readFileSync(f), type: TYPES[file.split('.').pop().toLowerCase()] ?? 'application/octet-stream' };
    }
    throw new HttpError(404, 'Unknown studio endpoint');
  }

  // Writes: same-origin JSON only (checked by the caller before it gets here).
  if (!slug) throw new HttpError(405, 'Method not allowed');
  const dir = projectDir(slug);

  if (req.method === 'PUT' && !sub) {
    const p = await readBody(req, MAX_PROJECT);
    if (typeof p !== 'object' || Array.isArray(p) || !p) throw new HttpError(422, 'Send a project object');
    if (JSON.stringify(p).includes('data:image/')) throw new HttpError(422, 'Images go to /assets, not inside project.json');
    const now = new Date().toISOString();
    const before = existsSync(join(dir, 'project.json')) ? readProject(slug) : null;
    const out = { ...p, slug, title: String(p.title ?? slug).slice(0, 200), created: before?.created ?? p.created ?? now, modified: now };
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'project.json'), `${JSON.stringify(out, null, 2)}\n`);
    return { status: 200, body: { ok: true, project: out } };
  }
  if (req.method === 'DELETE' && !sub) {
    if (!existsSync(dir)) throw new HttpError(404, `No studio project called ${slug}`);
    rmSync(dir, { recursive: true, force: true });
    return { status: 200, body: { ok: true } };
  }
  if (req.method === 'POST' && sub === 'duplicate') {
    const p = readProject(slug);
    let copy = `${slug.replace(/-copy(-\d+)?$/, '')}-copy`.slice(0, 74);
    for (let i = 2; existsSync(join(STUDIO(), copy)); i++) copy = `${slug.replace(/-copy(-\d+)?$/, '')}-copy-${i}`.slice(0, 80);
    cpSync(dir, join(STUDIO(), copy), { recursive: true, filter: (src) => !src.includes(`${join(dir, 'exports')}`) });
    const now = new Date().toISOString();
    const out = { ...p, slug: copy, title: `${p.title} (copy)`, created: now, modified: now, exports: [], demo: false };
    writeFileSync(join(STUDIO(), copy, 'project.json'), `${JSON.stringify(out, null, 2)}\n`);
    return { status: 201, body: { ok: true, slug: copy } };
  }
  // S-8: export packs saved into the repo's media/thumbnails/ (beside npm run thumbs output), for the video record.
  if (req.method === 'POST' && sub === 'media') {
    const body = await readBody(req, MAX_IMAGE * 1.4);
    const { ext, buf } = decodeImage(body.dataUrl);
    const name = String(body.file ?? '').toLowerCase();
    const extOk = ext === 'jpg' ? /\.jpe?g$/.test(name) : name.endsWith(`.${ext}`);
    if (!fileOk(name) || !extOk) throw new HttpError(422, `File name must be safe and end in .${ext}`);
    mkdirSync(join(ROOT, 'media', 'thumbnails'), { recursive: true });
    writeFileSync(join(ROOT, 'media', 'thumbnails', name), buf);
    return { status: 201, body: { ok: true, path: `media/thumbnails/${name}`, bytes: buf.length } };
  }
  if (req.method === 'POST' && (sub === 'assets' || sub === 'exports')) {
    if (!existsSync(join(dir, 'project.json'))) throw new HttpError(404, 'Save the project before adding files');
    const body = await readBody(req, MAX_IMAGE * 1.4);
    const { ext, buf } = decodeImage(body.dataUrl);
    if (buf.length > MAX_IMAGE) throw new HttpError(413, 'Image larger than 15 MB');
    let name;
    if (sub === 'assets') {
      if (!slugOk(String(body.id ?? ''))) throw new HttpError(422, 'Asset id must be [a-z0-9-]');
      name = `${body.id}.${ext}`;
    } else {
      name = String(body.file ?? '');
      if (!fileOk(name) || !name.toLowerCase().endsWith(`.${ext}`) && !(ext === 'jpg' && /\.jpe?g$/i.test(name))) throw new HttpError(422, `Export file name must be safe and end in .${ext}`);
    }
    mkdirSync(join(dir, sub), { recursive: true });
    writeFileSync(join(dir, sub, name), buf);
    return { status: 201, body: { ok: true, file: name, bytes: buf.length } };
  }
  throw new HttpError(405, 'Method not allowed');
}
