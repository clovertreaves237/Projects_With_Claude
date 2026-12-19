// Thumbnail Studio end-to-end check in the installed Chrome: brief → concepts → generate → edit → evaluate → export,
// then storage, reopen, duplicate/delete and phone layouts. Real workflow only: no fixtures, nothing faked.
//   npm run dev               (in another terminal)
//   npm run test:studio       → screenshots and downloads in audit/studio/; exits 1 on any failure
//   MODE=unified npm run test:studio
// It creates studio/understanding-css-grid-layout/ and deletes it at the end; it refuses to run if that folder exists.
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, readFileSync, existsSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = process.argv[2] ?? join(import.meta.dirname, '..');
const OUT = process.argv[3] ?? join(ROOT, 'audit', 'studio');
mkdirSync(OUT, { recursive: true });
if (existsSync(join(ROOT, 'studio', 'understanding-css-grid-layout'))) { console.error('studio/understanding-css-grid-layout/ exists: move it first (this test creates and deletes that project).'); process.exit(2); }
process.env.AVATAR ??= join(ROOT, 'app', 'public', 'creators', readdirSync(join(ROOT, 'app', 'public', 'creators')).find((f) => f.endsWith('.jpg')));
const require = createRequire(join(ROOT, 'package.json'));
const puppeteer = require('puppeteer-core');
const BASE = 'http://localhost:5173/';
const DL = join(OUT, 'downloads'); rmSync(DL, { recursive: true, force: true }); mkdirSync(DL, { recursive: true });
const log = (...a) => console.log(...a);
const fail = []; const ok = (cond, msg) => { log(cond ? '  ✓' : '  ✗', msg); if (!cond) fail.push(msg); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function imageSize(buf) {
  if (buf.slice(1, 4).toString() === 'PNG') return { type: 'png', w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2; while (i < buf.length) { if (buf[i] !== 0xff) { i++; continue; } const m = buf[i + 1]; const len = buf.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return { type: 'jpg', h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) }; i += 2 + len; }
  }
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return { type: 'webp' };
  return null;
}
async function waitFile(pred, ms = 15000) { const t = Date.now(); while (Date.now() - t < ms) { const f = readdirSync(DL).filter((x) => !x.endsWith('.crdownload')).find(pred); if (f) { await wait(300); return join(DL, f); } await wait(200); } return null; }

const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
page.on('console', (m) => { if (m.type() === 'error' && !/^INFO: Created TensorFlow Lite/.test(m.text())) errors.push(`console: ${m.text()}`); });
const cdp = await page.createCDPSession();
await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
await page.setViewport({ width: 1440, height: 900 });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('clovert.welcomed', '1'); } catch {} });

const byText = async (sel, text) => { const h = await page.evaluateHandle((s, t) => [...document.querySelectorAll(s)].find((e) => (e.textContent.trim().startsWith(t) || (s.includes('Stages') && e.textContent.includes(t))) && !e.disabled), sel, text); return h.asElement(); };
const click = async (sel, text) => { const el = await byText(sel, text); if (!el) throw new Error(`No ${sel} "${text}"`); await el.click(); await wait(250); };
const fieldByLabel = async (label) => page.evaluateHandle((l) => { const lab = [...document.querySelectorAll('label')].find((x) => x.textContent.trim().startsWith(l)); return lab?.htmlFor ? document.getElementById(lab.htmlFor) : lab?.querySelector('input,select,textarea'); }, label).then((h) => h.asElement());
const type = async (label, text) => { const el = await fieldByLabel(label); await el.click({ clickCount: 3 }); await el.type(text); };
const shot = (name) => page.screenshot({ path: join(OUT, `${name}.png`) });

log('1. Library');
await page.goto(`${BASE}#/studio`, { waitUntil: 'networkidle0' });
await page.waitForSelector('h1'); await shot('01-library');
ok((await page.$eval('h1', (e) => e.textContent)).includes('Thumbnail Studio'), 'Library opens');

log('2. Brief');
await click('a', 'New project');
await page.waitForFunction(() => location.hash === '#/studio/new');
await type('Video title', 'Understanding CSS Grid Layout');
const topicSel = await fieldByLabel('Topic'); await topicSel.select('css-grid');
await type('Industry, series or category', 'CSS LAB');
await type('What the video teaches', 'How grid tracks and areas replace float hacks');
await type('Target audience', 'Junior front-end developers');
await page.evaluate(() => [...document.querySelectorAll('label')].find((l) => l.textContent.includes('Reel cover'))?.querySelector('input').click());
const photoInput = await page.evaluateHandle(() => [...document.querySelectorAll('div')].find((d) => d.firstElementChild?.textContent === 'Creator or subject photo')?.querySelector('input[type=file]'));
await photoInput.asElement().uploadFile(process.env.AVATAR); await wait(800);
ok(await page.evaluate(() => [...document.images].some((i) => i.alt.startsWith('Creator or subject photo'))), 'Photo added in the brief');
// MediaPipe, on the device: face detection runs when the photo is added; then the person is cut out.
await page.waitForFunction(() => /face(s)? found|No face found|unavailable/.test(document.body.textContent), { timeout: 60000 });
const faceText = await page.evaluate(() => [...document.querySelectorAll('p')].find((p) => /face(s)? found|No face found|unavailable/.test(p.textContent))?.textContent);
log('   faces:', faceText);
ok(/1 face found/.test(faceText ?? ''), 'MediaPipe found the face in the creator photo');
await click('button', 'Cut out the person');
await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.includes('Use the full photo')), { timeout: 60000 });
ok(await page.evaluate(() => [...document.images].some((i) => i.alt.includes('person cut out'))), 'MediaPipe cut the person out of the photo');
if (process.env.MODE === 'unified') await page.evaluate(() => [...document.querySelectorAll('label')].find((l) => l.textContent.includes('Unified design'))?.querySelector('input').click());
await wait(200); await shot('02-brief');
await click('button', 'See concepts');
await page.waitForFunction(() => /\/studio\/understanding-css-grid-layout/.test(location.hash), { timeout: 8000 });
ok(true, 'Project saved and named understanding-css-grid-layout');
await wait(800); await shot('03-concepts');
const concepts = await page.$$eval('[role="radiogroup"][aria-label="Concepts"] > div', (d) => d.map((x) => x.querySelector('input[type=text], input:not([type])')?.value ?? x.querySelectorAll('input')[1]?.value));
log('   headlines:', concepts.join(' | '));
ok(concepts.length >= 6, `${concepts.length} concepts (with Presenter, from the photo)`);
ok(concepts.some((h) => /GRID/.test(h)), 'Concept headlines name the topic');

log('3. Generate');
await click('button', 'Use this concept');
await click('button', 'Generate');
await wait(1500); await shot('04-generate');
const designs = await page.$$eval('canvas[aria-label*="design for"]', (c) => c.length);
ok(designs === 8, `${designs} designs rendered (4 styles × 2 outputs)`);
const painted = await page.$eval('canvas[aria-label*="design for"]', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = new Set(); for (let i = 0; i < d.length; i += 400) s.add(`${d[i]},${d[i + 1]},${d[i + 2]}`); return s.size; });
ok(painted > 20, `Canvas has real pixels (${painted} distinct colours sampled)`);

log('4. Edit');
await click('button', 'Edit');
await page.waitForSelector('[data-editor] canvas');
await wait(600); await shot('05-editor');
// Select the headline via the layers panel, then drag it on the canvas.
await click('[role="tab"]', 'Layers');
await click('ol[aria-label="Layers, top first"] button', 'Headline');
const box = await page.$eval('[data-editor] .outline-electric', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
const docBefore = await page.evaluate(() => document.querySelector('[data-editor] canvas').getAttribute('aria-label'));
await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.mouse.move(box.x + 40, box.y + 30, { steps: 8 }); await page.mouse.up();
await wait(300);
const undoEnabled = await page.$$eval('button', (b) => b.some((x) => x.textContent.includes('Undo') && !x.disabled));
ok(undoEnabled, 'Dragging the headline created an undo step');
await click('[role="tab"]', 'Text');
const ta = await fieldByLabel('Text'); await ta.evaluate((e) => { e.focus(); e.select(); }); await ta.type('GRID, FIXED');
await wait(400);
const before = await page.$eval('[data-editor] canvas', (c) => c.toDataURL().length);
await click('[role="tab"]', 'Adjust');
await page.$eval('input[type=range]', (r) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(r, 130); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); r.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); });
await wait(500);
const after = await page.$eval('[data-editor] canvas', (c) => c.toDataURL().length);
ok(before !== after, 'Brightness change re-rendered the canvas');
await shot('06-edited');

log('4b. Advanced editing');
const layerBtn = (name) => page.evaluateHandle((n) => [...document.querySelectorAll('ol[aria-label="Layers, top first"] li')].map((li) => li.querySelectorAll('button')[1]).find((b) => b?.textContent.startsWith(n)), name).then((h) => h.asElement());
await click('[role="tab"]', 'Layers');
await (await layerBtn('Headline')).click(); await wait(200);
// Font picker: choose Anton (an Impact face) for the headline.
await click('[role="tab"]', 'Text');
await click('button[aria-haspopup="true"]', 'Bricolage');
await click('[role="group"][aria-label="Fonts"] button', 'Anton'); await wait(600);
ok(await page.evaluate(() => [...document.querySelectorAll('button[aria-haspopup="true"]')].some((b) => b.textContent.startsWith('Anton'))), 'Font picker switched the headline to Anton');
// Type on the canvas: double-click the headline, replace the words, Enter.
const hb = await page.$eval('[data-editor] .outline-electric', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width * 0.3, y: r.y + r.height / 2 }; });
await page.mouse.click(hb.x, hb.y, { count: 2, delay: 30 }); await wait(300);
const inline = await page.$('textarea[aria-label^="Edit "]');
ok(!!inline, 'Double-click opens text editing on the canvas');
if (inline) { await inline.evaluate((e) => e.select()); await inline.type('GRID DONE'); await page.keyboard.press('Enter'); await wait(400); }
// Live score chip in the context bar.
await page.waitForFunction(() => [...document.querySelectorAll('[role="toolbar"] button')].some((b) => /Score \d+/.test(b.textContent)), { timeout: 15000 });
ok(true, `Live score: ${await page.evaluate(() => [...document.querySelectorAll('[role="toolbar"] button')].find((b) => /Score \d+/.test(b.textContent))?.textContent)}`);
// Multi-select (Shift+click in the layers list) and align left.
await click('[role="tab"]', 'Layers');
await (await layerBtn('Headline')).click(); await page.keyboard.down('Shift'); await (await layerBtn('Sub line')).click(); await page.keyboard.up('Shift'); await wait(300);
ok(await page.evaluate(() => [...document.querySelectorAll('[role="toolbar"] button')].some((b) => b.textContent === 'Align left')), 'Shift+click selects two layers; align tools appear');
await click('[role="toolbar"] button', 'Align left'); await wait(300);
// Copy and paste, then undo.
const countLayers = () => page.$$eval('ol[aria-label="Layers, top first"] li', (l) => l.length);
const n0 = await countLayers();
await page.focus('[data-editor] canvas').catch(() => {}); await page.evaluate(() => document.querySelector('[data-editor]').setAttribute('tabindex', '-1'));
await page.evaluate(() => document.querySelector('[data-editor]').focus());
await page.keyboard.down('Control'); await page.keyboard.press('c'); await page.keyboard.up('Control'); await wait(200);
await page.evaluate(() => { const e = new Event('paste', { bubbles: true }); e.clipboardData = { files: [] }; document.querySelector('[data-editor]').dispatchEvent(e); }); await wait(400);
const n1 = await countLayers();
ok(n1 === n0 + 2, `Copy and paste added the two selected layers (${n0} → ${n1})`);
await page.keyboard.down('Control'); await page.keyboard.press('z'); await page.keyboard.up('Control'); await wait(400);
ok(await countLayers() === n0, 'Undo removed the pasted layers');
// Zoom, shortcuts sheet, focus mode.
await page.click('button[aria-label="Zoom in"]'); await wait(300);
ok(await page.evaluate(() => [...document.querySelectorAll('[role="group"][aria-label="Zoom"] button')].some((b) => b.textContent.includes('150'))), 'Zoom in to 150 %');
await click('[role="group"][aria-label="Zoom"] button', '150'); await wait(200);
await click('[role="toolbar"] button', 'Shortcuts'); await wait(300);
ok(await page.evaluate(() => document.querySelector('[role="dialog"]')?.textContent.includes('Keyboard shortcuts')), 'Shortcut sheet opens');
await page.keyboard.press('Escape'); await wait(300);
await click('[role="toolbar"] button', 'Focus mode'); await wait(500);
ok(!!(await page.$('[aria-label="Focus mode editor"].fixed')), 'Focus mode fills the window');
await shot('06b-focus-mode');
await click('[role="toolbar"] button', 'Exit focus'); await wait(300);

log('5. Evaluate');
await click('button', 'Evaluate');
await click('button', 'Run the checks');
await page.waitForFunction(() => document.body.textContent.includes('/100'), { timeout: 15000 });
await wait(300); await shot('07-evaluate');
const score = await page.evaluate(() => { const p = [...document.querySelectorAll('p')].find((x) => x.textContent.includes('/100')); return p?.textContent; });
log('   overall:', score);
const groups = await page.$$eval('h3.label-mono', (h) => h.map((x) => x.textContent));
log('   groups:', groups.join(' · '));
ok(!/100\/100/.test(score) || !groups.some((g) => /Fail|Needs/.test(g)), '100 only when nothing failed');
// Open the first non-pass check and apply its fix if it has one.
const firstIssue = await page.evaluateHandle(() => [...document.querySelectorAll('button[aria-expanded]')].find((b) => /Fail|Needs improvement/.test(b.textContent)));
if (firstIssue.asElement()) {
  await firstIssue.asElement().click(); await wait(200);
  const detail = await page.evaluate(() => document.querySelector('button[aria-expanded="true"]')?.parentElement.textContent);
  log('   first issue:', detail?.slice(0, 220));
  const fixBtn = await byText('button', 'Fix:');
  if (fixBtn) { await fixBtn.click(); await wait(300); await click('button', 'Run again'); await wait(1200); log('   after fix:', await page.evaluate(() => [...document.querySelectorAll('p')].find((x) => x.textContent.includes('/100'))?.textContent)); ok(true, 'One-click fix applied and re-evaluated'); }
}
await click('button', 'Compare all');
await page.waitForFunction(() => document.body.textContent.includes('Variations side by side') && !document.body.textContent.includes('Checking '), { timeout: 60000 });
const rows = await page.$$eval('table tbody tr', (r) => r.length);
ok(rows === 8, `Comparison table has ${rows} rows`);
await shot('08-compare');

log('6. Export');
await click('button', 'Export');
await page.waitForFunction(() => /\d+ KB/.test(document.body.textContent), { timeout: 15000 });
await shot('09-export');
await click('button', 'Download');
const f1 = await waitFile((x) => /\.(jpg|png)$/.test(x));
ok(!!f1, `Downloaded ${f1 ? f1.split(/[\\/]/).pop() : 'nothing'}`);
if (f1) { const s = imageSize(readFileSync(f1)); ok(s && s.w === 1280 && s.h === 720, `File is a ${s?.type} of ${s?.w}×${s?.h} (${statSync(f1).size} bytes, under 2 MB: ${statSync(f1).size < 2097152})`); }
await click('button', 'All designs');
const z = await waitFile((x) => x.endsWith('all-designs.zip'), 30000);
ok(!!z, 'All-designs zip downloaded');
if (z) { const b = readFileSync(z); const n = b.readUInt16LE(b.length - 22 + 10); ok(b.readUInt32LE(0) === 0x04034b50 && n === 8, `Zip is valid with ${n} entries`); }
await click('button', 'Layers as PNGs');
const lz = await waitFile((x) => x.endsWith('-layers.zip'), 30000);
ok(!!lz, 'Layers zip downloaded');
await click('button', 'Original render');
const orig = await waitFile((x) => x.includes('-original.'));
ok(!!orig, 'Original render downloaded');

log('7. Storage');
const dir = join(ROOT, 'studio', 'understanding-css-grid-layout');
await wait(2500);
const pj = existsSync(join(dir, 'project.json')) && JSON.parse(readFileSync(join(dir, 'project.json'), 'utf8'));
ok(pj && Object.values(pj.assets).some((a) => a.file?.startsWith('img') || a.file?.startsWith('photo')) && existsSync(join(dir, 'assets')) && readdirSync(join(dir, 'assets')).length >= 2, 'Photo stored as an asset file');
ok(pj && pj.assets.photo?.faces?.length === 1 && pj.assets['photo-cutout']?.file === 'photo-cutout.png' && pj.assets['photo-cutout'].box, 'Face box and cutout (transparent PNG) stored with the project');
if (existsSync(join(dir, 'assets', 'photo-cutout.png'))) { const b = readFileSync(join(dir, 'assets', 'photo-cutout.png')); ok(b[25] === 6, 'Cutout PNG has an alpha channel (colour type 6)'); }
ok(pj && pj.variations.length === 8, `project.json has ${pj?.variations?.length} variations`);
ok(pj && Object.keys(pj.evaluations).length === 8, 'Evaluations stored');
ok(pj && pj.exports.length >= 3, `${pj?.exports?.length} exports logged`);
ok(!readFileSync(join(dir, 'project.json'), 'utf8').includes('data:image'), 'No image data inside project.json');
ok(existsSync(join(dir, 'assets', 'cover.jpg')), 'Cover image saved');
ok(existsSync(join(dir, 'exports')) && readdirSync(join(dir, 'exports')).length >= 1, `Exports saved in the project folder: ${existsSync(join(dir, 'exports')) ? readdirSync(join(dir, 'exports')).join(', ') : 'none'}`);
const edited = pj?.variations.find((v) => v.doc.layers.some((l) => l.text === 'GRID DONE' && l.font === 'anton'));
const hd = edited?.doc.layers.find((l) => l.role === 'headline'); const sb = edited?.doc.layers.find((l) => l.role === 'sub');
ok(hd && sb && Math.abs(hd.x - sb.x) < 0.5, 'Align left lined up the headline and sub line (saved)');
ok(!!edited && edited.doc.adjust.brightness !== 100, 'The edit (headline text, brightness) is in the saved project');

log('8. Reopen');
await page.goto(`${BASE}#/studio/understanding-css-grid-layout`, { waitUntil: 'networkidle0' }); await page.reload({ waitUntil: 'networkidle0' });
await wait(1200);
ok(await page.$$eval('canvas[aria-label*="design for"]', (c) => c.length) === 8, 'Reopened project shows 8 designs');
await shot('10-reopen');

log('8b. Presenter design with the cut-out photo, and the face checks');
await click('nav[aria-label="Stages"] button', 'Concepts'); await wait(800);
await page.evaluate(() => [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === 'Presenter')?.querySelector('input').click());
await wait(300); await click('button', 'Use this concept');
for (const s of ['High-contrast cinematic', 'Bold editorial', 'Curiosity-driven']) await page.evaluate((t) => { const i = [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === t)?.querySelector('input'); if (i?.checked) i.click(); }, s);
await click('button', 'Generate 2'); await wait(1500);
await click('nav[aria-label="Stages"] button', 'Evaluate'); await wait(400);
await click('button', 'Run the checks');
await page.waitForFunction(() => document.body.textContent.includes('/100'), { timeout: 20000 }); await wait(400);
const faceChecks = await page.$$eval('button[aria-expanded]', (b) => b.map((x) => x.textContent).filter((t) => /Face/.test(t)));
log('   face checks:', faceChecks.join(' · '));
ok(faceChecks.length >= 3, 'Evaluator ran the face checks (clear of text, in frame, size)');
await shot('10b-presenter-evaluate');
await click('nav[aria-label="Stages"] button', 'Edit'); await wait(900); await shot('10c-presenter-edit');
// AI upscaling (UpscalerJS, on the device) of the cut-out person, then a photo look.
await click('[role="tab"]', 'Layers');
await (await layerBtn('Person')).click(); await wait(300);
await click('[role="toolbar"] button', 'Upscale');
await page.waitForFunction(() => /Upscaled ×\d/.test(document.body.textContent), { timeout: 120000 });
ok(true, `Upscaled: ${await page.evaluate(() => document.body.textContent.match(/Upscaled ×\d: \d+×\d+ px/)?.[0])}`);
await click('[role="tab"]', 'Image'); await wait(200);
await click('button[aria-pressed]', 'Punchy'); await wait(300);
await shot('10d-upscaled');
await wait(2500);
const pj2 = JSON.parse(readFileSync(join(dir, 'project.json'), 'utf8'));
const up = Object.entries(pj2.assets).find(([, a]) => a.upscaledFrom);
ok(!!up && up[1].w === pj2.assets[up[1].upscaledFrom.id].w * up[1].upscaledFrom.factor, `Upscaled image stored (${up?.[0]}: ${up?.[1].w}×${up?.[1].h})`);
if (up && existsSync(join(dir, 'assets', up[1].file ?? ''))) { const b = readFileSync(join(dir, 'assets', up[1].file)); ok(b[25] === 6, 'Upscaled cutout keeps its transparency (alpha channel)'); }
ok(pj2.variations.some((v) => v.doc.layers.some((l) => l.asset === up?.[0] && l.look === 'punchy')), 'The person layer uses the upscaled image with the Punchy look');

log('8c. Upgrades S-1 to S-12');
const stage = (name) => click('nav[aria-label="Stages"] button', name).then(() => wait(900));
// S-1 frame grabber (uses the local screen recording when present).
await stage('Edit');
const VIDEO = join(ROOT, 'Sample interface record.mp4');
if (existsSync(VIDEO)) {
  await click('[data-editor] button', 'Frame from a video'); await wait(400);
  await (await page.$('[role="dialog"] input[type=file]')).uploadFile(VIDEO);
  await page.waitForFunction(() => document.querySelector('[role="dialog"] canvas[aria-label^="Frame at"]')?.width > 0, { timeout: 60000 });
  await click('[role="dialog"] button', 'Find the best frames');
  await page.waitForFunction(() => document.body.textContent.includes('Best frames'), { timeout: 180000 });
  ok(await page.$$eval('[role="dialog"] li img', (i) => i.length) === 8, 'S-1 Frame grabber ranks 8 best frames from the video');
  await click('[role="dialog"] button', 'Use as background'); await wait(800);
} else log('   (S-1 skipped: Sample interface record.mp4 not found)');
// S-2 series kit from this design.
await page.keyboard.press('Escape'); await page.evaluate(() => document.querySelector('[data-editor]')?.focus()); await wait(200);
await click('[role="tab"]', 'Canvas'); await wait(300);
const kitField = await fieldByLabel('Save this look as a kit'); await kitField.type('E2E kit');
await click('button', 'Save kit'); await wait(800);
const kitsNow = (await (await fetch(`${BASE}api/studio-kits`)).json()).kits;
ok(kitsNow.some((k) => k.id === 'e2e-kit' && k.headline), 'S-2 Series kit saved (studio/_kits/e2e-kit.json)');
// S-3 attention map overlay.
await click('[role="toolbar"] label', 'Attention'); await wait(1000);
ok(await page.evaluate(() => { const c = document.querySelector('[data-editor] canvas[aria-hidden="true"]'); return !!c && c.width > 0; }), 'S-3 Attention map drawn over the canvas');
await click('[role="toolbar"] label', 'Attention');
// S-9 command bar: Ctrl+K inside the editor, "zoom in", Enter.
await page.evaluate(() => document.querySelector('[data-editor]').focus());
await page.keyboard.down('Control'); await page.keyboard.press('k'); await page.keyboard.up('Control'); await wait(300);
ok(!!(await page.$('[role="dialog"][aria-label="Studio commands"]')), 'S-9 Ctrl+K opens the Studio command bar (not the site search)');
await page.keyboard.type('zoom in'); await page.keyboard.press('Enter'); await wait(400);
ok(await page.evaluate(() => [...document.querySelectorAll('[role="group"][aria-label="Zoom"] button')].some((b) => b.textContent.includes('150'))), 'S-9 Command "zoom in" ran');
await click('[role="group"][aria-label="Zoom"] button', '150'); await wait(200);
// S-7 versions and compare.
await click('[role="tab"]', 'Versions'); await wait(200);
await (await fieldByLabel('Save this state as a version')).type('e2e v1');
await click('button', 'Save version'); await wait(300);
ok(await page.evaluate(() => document.body.textContent.includes('e2e v1')), 'S-7 Version saved');
await click('button', 'Compare'); await wait(500);
ok(await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].some((d) => d.textContent.includes('Compare versions'))), 'S-7 Compare slider opens');
await page.keyboard.press('Escape'); await wait(300);
// S-4 and S-5 preview tabs.
await click('header button', 'Preview'); await wait(700);
ok(await page.$$eval('[role="dialog"] figure', (f) => f.length) === 4, 'S-5 Title pairing shows 4 feed mock-ups');
await click('[role="tab"]', 'Colour vision'); await wait(1200);
ok(await page.$$eval('[role="dialog"] canvas[aria-label^="Design as seen"]', (c) => Array.from(c).filter((x) => x.width > 0).length) === 5, 'S-4 Five colour-vision simulations');
await shot('12-colour-vision');
await page.keyboard.press('Escape'); await wait(300);
// S-6 reframe the first YouTube design to a square post.
await stage('Generate');
const rf = await page.$('select[class*="text-xs"]'); await rf.select('square-post'); await wait(1200);
ok(await page.evaluate(() => [...document.querySelectorAll('h2')].some((h) => h.textContent.includes('Square post'))), 'S-6 Design reframed for a square post');
await shot('13-reframed');
// S-12 alt text, S-11 publish log and results, S-8 pack.
await stage('Export');
const alt = await page.evaluate(() => { const l = [...document.querySelectorAll('label')].find((x) => x.textContent.startsWith('Alt text for this design')); return document.getElementById(l.htmlFor).value; });
ok(/^Thumbnail for “.+”\. .*headline/i.test(alt), `S-12 Alt text: ${alt.slice(0, 90)}…`);
await click('button', 'Add to the log'); await wait(300);
const ctr = await fieldByLabel('CTR %'); await ctr.type('4.2');
await click('button', 'Save results'); await wait(300);
await (await fieldByLabel('Pack')).select('youtube');
await click('button', 'Export pack');
const pz = await waitFile((x) => x.endsWith('-youtube-pack.zip'), 60000);
if (pz) { const zb = readFileSync(pz); const n = zb.readUInt16LE(zb.length - 22 + 10); ok(n === 6, `S-8 YouTube pack zip: ${n} files (3 images + 3 alt texts)`); } else ok(false, 'S-8 YouTube pack zip downloaded');
await stage('Evaluate'); await click('button', 'Compare all');
await page.waitForFunction(() => document.body.textContent.includes('Variations side by side') && !document.body.textContent.includes('Checking '), { timeout: 120000 });
ok(await page.evaluate(() => [...document.querySelectorAll('table td')].some((t) => t.textContent.trim() === '4.2 %')), 'S-11 Entered CTR shows beside the design scores');
await wait(2500);
const pj3 = JSON.parse(readFileSync(join(dir, 'project.json'), 'utf8'));
ok((pj3.publishLog ?? []).length === 1 && (pj3.results ?? [])[0]?.ctr === 4.2, 'S-11 Publish log and results saved in project.json');
ok(pj3.variations.some((v) => (v.versions ?? []).some((x) => x.name === 'e2e v1')), 'S-7 Version stored with the design');
if (existsSync(VIDEO)) ok(pj3.variations.some((v) => v.doc.bgImage?.asset), 'S-1 Video frame stored and used as the background');
// S-10 batch for a series, then remove exactly the projects it made.
await page.goto(`${BASE}#/studio`, { waitUntil: 'networkidle0' }); await wait(800);
await page.evaluate(() => [...document.querySelectorAll('summary')].find((s) => s.textContent.includes('Batch'))?.click()); await wait(300);
await (await fieldByLabel('Series')).select('DESIGN EVOLUTION'); await wait(300);
const want = await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^Create \d+ project/.test(b.textContent))?.textContent ?? 'none');
if (/^Create/.test(want)) {
  await click('button', 'Create '); await page.waitForFunction(() => /created for DESIGN EVOLUTION/.test(document.body.textContent), { timeout: 60000 });
  const madeSlugs = await page.evaluate(() => [...document.querySelectorAll('details a[href^="#/studio/"]')].map((a) => a.getAttribute('href').split('/').pop()));
  ok(madeSlugs.length > 0 && madeSlugs.every((s) => existsSync(join(ROOT, 'studio', s, 'project.json'))), `S-10 Batch created ${madeSlugs.length} project(s) for DESIGN EVOLUTION`);
  for (const s of madeSlugs) rmSync(join(ROOT, 'studio', s), { recursive: true, force: true });
} else log(`   (S-10: ${want})`);
await fetch(`${BASE}api/studio-kits/e2e-kit`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: '{}' });
try { if (!readdirSync(join(ROOT, 'studio', '_kits')).length) rmSync(join(ROOT, 'studio', '_kits'), { recursive: true }); } catch { /* none */ }
await page.goto(`${BASE}#/studio/understanding-css-grid-layout`, { waitUntil: 'networkidle0' }); await wait(800);

log('8d. P-18: templates, project file, undo history across sessions');
await stage('Edit');
await page.keyboard.press('Escape'); await page.evaluate(() => document.querySelector('[data-editor]')?.focus()); await wait(200);
await click('[role="tab"]', 'Canvas'); await wait(200);
await page.evaluate(() => [...document.querySelectorAll('summary')].find((s) => s.textContent.startsWith('Template'))?.click()); await wait(200);
await (await fieldByLabel('Save this design as a template')).type('E2E template');
await click('button', 'Save template'); await wait(1200);
const tpls = (await (await fetch(`${BASE}api/studio-templates`)).json()).templates;
ok(tpls.some((t) => t.id === 'e2e-template' && t.preview?.startsWith('data:image/jpeg') && !JSON.stringify(t.doc).includes('data:')), 'Template saved (preview, layers, no photos)');
await stage('Generate');
const before18 = await page.$$eval('canvas[aria-label*="design for"]', (c) => c.length);
await click('button', 'E2E template'); await wait(1200);
ok(await page.$$eval('canvas[aria-label*="design for"]', (c) => c.length) === before18 + 1, 'A design started from the template');
// Undo history kept across a reload: make an edit, reload, Undo is available.
await stage('Edit');
await click('[role="tab"]', 'Layers'); await (await layerBtn('Headline')).click(); await wait(200);
await page.evaluate(() => document.querySelector('[data-editor]').focus());
await page.keyboard.press('ArrowRight'); await wait(2600);
await page.reload({ waitUntil: 'networkidle0' }); await wait(1200);
await stage('Edit');
ok(await page.evaluate(() => [...document.querySelectorAll('[role="toolbar"] button')].some((b) => b.textContent.includes('Undo') && !b.disabled)), 'Undo history is still there after reloading the page');
// Project file round trip: export, then import it as a new project.
await stage('Export');
await click('button', 'Project file'); const pf = await waitFile((x) => x.endsWith('.clovert-thumb.json'), 30000);
const pfj = pf && JSON.parse(readFileSync(pf, 'utf8'));
ok(pfj?.format === 'clovert-thumbnail-project' && Object.values(pfj.project.assets).every((a) => a.src?.startsWith('data:image/')), `Project file carries every image (${pfj ? Object.keys(pfj.project.assets).length : 0})`);
await page.goto(`${BASE}#/studio`, { waitUntil: 'networkidle0' }); await wait(800);
await (await page.$('header input[type=file][accept*="json"]')).uploadFile(pf);
await page.waitForFunction(() => /#\/studio\/understanding-css-grid-layout-2$/.test(location.hash), { timeout: 30000 });
await wait(1500);
const imp = JSON.parse(readFileSync(join(ROOT, 'studio', 'understanding-css-grid-layout-2', 'project.json'), 'utf8'));
ok(imp.variations.length === pj3.variations.length + 1 && Object.keys(imp.assets).length >= Object.keys(pfj.project.assets).length, `Imported as a new project with ${imp.variations.length} designs and its images`);
rmSync(join(ROOT, 'studio', 'understanding-css-grid-layout-2'), { recursive: true, force: true });
await fetch(`${BASE}api/studio-templates/e2e-template`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: '{}' });
try { if (!readdirSync(join(ROOT, 'studio', '_templates')).length) rmSync(join(ROOT, 'studio', '_templates'), { recursive: true }); } catch { /* none */ }
await page.goto(`${BASE}#/studio/understanding-css-grid-layout`, { waitUntil: 'networkidle0' }); await wait(800);

log('9. Library: duplicate and delete');
await page.goto(`${BASE}#/studio`, { waitUntil: 'networkidle0' }); await wait(800);
await click('button', 'Duplicate'); await wait(1200);
ok(existsSync(join(ROOT, 'studio', 'understanding-css-grid-layout-copy')), 'Duplicate created');
await shot('11-library-two');
const delButtons = await page.$$('button');
await page.evaluate(() => { const li = [...document.querySelectorAll('li')].find((l) => l.textContent.includes('(copy)')); [...li.querySelectorAll('button')].find((b) => b.textContent.startsWith('Delete')).click(); });
await wait(200); await click('button', 'Delete for good'); await wait(1000);
ok(!existsSync(join(ROOT, 'studio', 'understanding-css-grid-layout-copy')), 'Duplicate deleted');

log('10. Phone');
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
for (const [name, hash] of [['12-phone-library', '#/studio'], ['13-phone-project', '#/studio/understanding-css-grid-layout']]) {
  await page.goto(`${BASE}${hash}`, { waitUntil: 'networkidle0' }); await page.reload({ waitUntil: 'networkidle0' }); await wait(1000);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(over <= 0, `${name}: no horizontal overflow (${over}px)`); await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: false });
}
await click('button', 'Edit'); await wait(800);
let over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
ok(over <= 0, `phone editor: no horizontal overflow (${over}px)`);
await page.screenshot({ path: join(OUT, '14-phone-editor.png'), fullPage: true });
for (const s of ['Evaluate', 'Export']) { await click('nav[aria-label="Stages"] button', s); await wait(900); over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(over <= 0, `phone ${s}: no overflow (${over}px)`); await page.screenshot({ path: join(OUT, `15-phone-${s.toLowerCase()}.png`), fullPage: true }); }

ok(!errors.length, `No page errors${errors.length ? `: ${errors.slice(0, 5).join(' | ')}` : ''}`);
await browser.close();
rmSync(join(ROOT, 'studio', 'understanding-css-grid-layout'), { recursive: true, force: true });
try { if (!readdirSync(join(ROOT, 'studio')).length) rmSync(join(ROOT, 'studio'), { recursive: true }); } catch { /* no studio folder */ }
log(fail.length ? `\n${fail.length} FAILED` : '\nALL PASSED');
process.exit(fail.length ? 1 : 0);
