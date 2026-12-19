// S-10 Batch for a series: a first project for every public idea in a series that has no project yet.
// Each gets the idea bank's own thumbnail text when it has one (else the first rule-based concept), one style
// (or a series kit), outputs that match the video's format, a cover, and is saved like any project.
// They are starting points to refine; nothing is published or exported.
import { generateConcepts, ideaBankConcept, STYLES } from './concepts.js';
import { buildDoc, clone, uid, drawDoc, loadDocImages, ensureFonts, loadFonts } from './render.js';
import { applyKit } from './kits.js';
import { findOutput } from './evaluate.js';
import { slugify } from './store.js';

export const isVerticalFormat = (v) => ['short', 'reel'].includes(v?.format);
export const outputsFor = (v) => (isVerticalFormat(v) ? ['instagram-reel', 'tiktok-cover'] : ['youtube-video']);

export async function batchSeries({ records, series, kit, styleId = 'minimal', store, existing, onProgress }) {
  const ideas = (records.video ?? []).filter((v) => v.series === series && v.visibility === 'public');
  const linked = new Set(existing.map((p) => p.video).filter(Boolean));
  const taken = new Set(existing.map((p) => p.slug));
  const todo = ideas.filter((v) => !linked.has(v.slug));
  const style = STYLES.find((s) => s.id === styleId) ?? STYLES[0];
  const made = [];
  await loadFonts();
  for (const [i, v] of todo.entries()) {
    onProgress?.(`Creating ${i + 1} of ${todo.length}: ${v.title}`);
    const outputs = outputsFor(v);
    const brief = { title: v.title, topic: v.topic ?? '', teach: v.hook ?? '', audience: '', category: series, direction: 'calm', platforms: outputs, mode: 'adaptive' };
    const topic = records.topic?.find((t) => t.slug === v.topic) ?? null;
    const idea = ideaBankConcept(v, outputs);
    const concepts = [...(idea ? [idea] : []), ...generateConcepts(brief, topic, outputs, 0, false)];
    const concept = concepts[0];
    const variations = outputs.map((o) => {
      const doc = applyKit(buildDoc(concept, style, findOutput(o).output, { category: series }), kit);
      return { id: uid('v').replace(/[^a-z0-9-]/g, ''), name: kit ? kit.name : style.name, style: style.id, concept: concept.id, conceptName: concept.name, output: o, mode: 'adaptive', doc, original: clone(doc), rev: 0, created: new Date().toISOString() };
    });
    let slug = slugify(v.title); const base = slug;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    taken.add(slug);
    const first = variations[0].doc;
    await ensureFonts(first);
    const c = drawDoc(document.createElement('canvas'), first, await loadDocImages(first, {}), { scale: 480 / first.w });
    const project = {
      slug, title: v.title, video: v.slug, brief, assets: { cover: { src: c.toDataURL('image/jpeg', 0.82), name: 'cover.jpg', type: 'jpg', w: c.width, h: c.height } }, coverRev: `${variations[0].id}:0`,
      photo: null, screen: null, reference: null, conceptSeed: 0, concepts, conceptId: concept.id, styles: [style.id], kit: kit?.id ?? null,
      variations, selected: variations[0].id, evaluations: {}, exportPrefs: {}, exports: [], batch: { series, at: new Date().toISOString() },
    };
    await store.save(project);
    made.push({ slug, title: v.title, designs: variations.length });
  }
  return { made, skipped: ideas.length - todo.length, total: ideas.length };
}
