// Rule-based thumbnail concepts (approved 2026-12-18: no AI, no keys). Every concept is derived from the brief and
// the topic record: the key terms of the title, the topic's concepts, numbers and comparisons in the text.
// Deterministic for a given brief and seed; "More concepts" moves the seed to pick other terms and wordings.

const STOP = new Set(('a an and are as at be by for from how i in into is it its of on or our the this that to understand understanding using use with what why when you your learn learning guide intro introduction part video tutorial explained explain basics beginner beginners complete easy simple vs versus').split(' '));

// Short code a thumbnail can show for well-known front-end terms. Anything else falls back to the topic's concepts.
const CODE = [
  [/grid/i, 'display: grid;\ngrid-template-columns:\n  repeat(3, 1fr);'],
  [/flex/i, 'display: flex;\ngap: 1rem;'],
  [/clamp|fluid/i, 'font-size:\n  clamp(1rem, 2.5vw, 2rem);'],
  [/focus/i, ':focus-visible {\n  outline: 3px solid;\n}'],
  [/container quer/i, '@container (min-width: 30em) {\n  …\n}'],
  [/has\b|:has/i, '.card:has(img) {\n  …\n}'],
  [/fetch/i, 'const r = await fetch(url);\nconst data = await r.json();'],
  [/event deleg/i, "list.addEventListener('click',\n  (e) => e.target.closest('li'));"],
  [/promise|async/i, 'await Promise.all(tasks);'],
  [/type scale|typograph/i, '--step-1: 1.25rem;\n--step-2: 1.563rem;'],
  [/colou?r|contrast/i, 'color: oklch(70% 0.15 85);'],
  [/aria|accessib/i, '<button aria-pressed="true">'],
  [/react|hook/i, 'const [on, setOn] =\n  useState(false);'],
];

const words = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s:-]/gu, ' ').split(/\s+/).filter(Boolean);
const upper = (s) => String(s ?? '').toUpperCase();
const cap = (s, n) => String(s ?? '').split(/\s+/).filter(Boolean).slice(0, n).join(' ');
// A short line that does not end on a dangling word ("HOW GRID TRACKS AND").
const line = (s, n) => { const w = String(s ?? '').split(/\s+/).filter(Boolean).slice(0, n); while (w.length > 1 && STOP.has(w.at(-1).toLowerCase())) w.pop(); return w.join(' '); };
// Small seeded generator so "More concepts" is repeatable.
const rng = (seed) => { let x = (seed * 9301 + 49297) % 233280 || 1; return () => (x = (x * 9301 + 49297) % 233280) / 233280; };

// Key terms: phrases of 1–2 content words, scored by where they appear (title counts most).
export function keyTerms(brief, topic) {
  const sources = [[brief.title, 3], [topic?.name, 2], [brief.teach, 1], [(topic?.concepts ?? []).join(' '), 1]];
  const score = new Map();
  for (const [text, w] of sources) {
    const ws = words(text);
    ws.forEach((t, i) => {
      if (STOP.has(t) || t.length < 2) return;
      score.set(t, (score.get(t) ?? 0) + w);
      const n = ws[i + 1];
      if (n && !STOP.has(n)) score.set(`${t} ${n}`, (score.get(`${t} ${n}`) ?? 0) + w * 1.4);
    });
  }
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t).slice(0, 8);
}

export function analyse(brief, topic) {
  const text = `${brief.title} ${brief.teach}`;
  const terms = keyTerms(brief, topic);
  const number = /(\d+)\s*(s|sec|seconds|min|minutes|lines?|mistakes?|steps?|rules?|ways?|tips?|%)?/i.exec(text);
  const compare = /\b(vs\.?|versus|before|after|instead of|compared|fix(ed|ing)?|wrong|bad|broken|mistake)/i.test(text);
  const code = CODE.find(([re]) => re.test(`${brief.title} ${topic?.name ?? ''} ${brief.teach}`))?.[1] ?? null;
  const concepts = (topic?.concepts ?? []).slice(0, 4);
  // Prefer a two-word phrase from the title (CSS GRID) over its strongest single word (GRID).
  const title = words(brief.title).join(' ');
  const main = terms.find((t) => t.includes(' ') && title.includes(t)) ?? terms[0] ?? cap(brief.title, 2);
  return { terms, main, number: number ? `${number[1]}${number[2] ? (/^s|sec/i.test(number[2]) ? 's' : ` ${number[2]}`) : ''}` : null, compare, code, concepts };
}

const LANDSCAPE = new Set(['youtube-video', 'facebook-video', 'twitch-video']);
function suitability(layout, outputs) {
  // Which outputs a layout reads well on, from its shape: wide comparisons and code need width.
  const rate = (o) => {
    const wide = LANDSCAPE.has(o);
    if (layout === 'split' || layout === 'code') return wide ? 'strong' : 'fair';
    if (layout === 'number' || layout === 'photo') return wide ? 'good' : 'strong';
    return 'strong';
  };
  return outputs.map((o) => ({ output: o, fit: rate(o) }));
}

// Up to five concepts, each tied to this brief. `seed` 0 is the first set; higher seeds give alternatives.
export function generateConcepts(brief, topic, outputs, seed = 0, hasPhoto = false) {
  const a = analyse(brief, topic);
  const r = rng(seed + 1);
  const pick = (list) => list[Math.floor(r() * list.length)];
  // Headlines stay at four words or fewer (records/_templates/video.md); longer wordings are skipped.
  const fit = (list) => { const ok = list.filter((h) => h.split(/\s+/).length <= 4); return pick(ok.length ? ok : [cap(list[0], 4)]); };
  const term = (i) => a.terms[(i + seed) % Math.max(a.terms.length, 1)] ?? a.main;
  // Alternatives keep to phrases (GRID LAYOUT, GRID TRACKS) rather than drifting to a bare word (CSS).
  const alts = [a.main, ...a.terms.filter((t) => t.includes(' ') && t !== a.main)];
  const main = upper(alts[seed % alts.length]);
  const second = upper(term(1));
  const audience = brief.audience ? ` for ${brief.audience}` : '';
  const sub = upper(a.concepts.length ? a.concepts.slice(0, 2).join(' · ') : line(brief.teach || topic?.name || brief.category, 6));
  const out = [];

  out.push({
    id: `before-after-${seed}`, name: 'Before and after', layout: 'split',
    composition: `Two screens side by side under the headline: the left one ${a.compare ? 'shows the problem the video fixes' : `before ${main.toLowerCase()} is applied`}, the right one the result. Labels on each screen.`,
    subject: `The same interface before and after ${main.toLowerCase()}`,
    headline: fit([`${main} FIXED`, `${main} DONE RIGHT`, `BEFORE ${main}`, `${main}, REBUILT`]),
    sub, left_label: pick(['BEFORE', 'AI OUTPUT', 'BROKEN']), right_label: pick(['AFTER', 'ENGINEERED', 'FIXED']),
    background: 'Deep navy radial gradient with a faint dot grid; the "after" screen gets the electric outline.',
    colour: 'Navy and abyss ground, paper headline, electric only on the last headline word and the winning screen.',
    appeal: 'Intellectual: the viewer sees the transformation the video teaches before clicking.',
  });

  out.push({
    id: `breakdown-${seed}`, name: 'Visual breakdown', layout: 'breakdown',
    composition: `Headline on the left; on the right, ${Math.max(a.concepts.length, 2)} labelled blocks that map the parts of ${main.toLowerCase()}${a.concepts.length ? ` (${a.concepts.slice(0, 3).join(', ')})` : ''}.`,
    subject: `A diagram of ${main.toLowerCase()}`,
    headline: fit([`${main} EXPLAINED`, `INSIDE ${main}`, `${main} MAP`]),
    sub, items: (a.concepts.length ? a.concepts : a.terms.slice(1, 4)).slice(0, 3).map(upper),
    background: 'Navy with a dot grid; blocks are paper outlines, the first block filled electric.',
    colour: 'Paper text on navy; electric marks where to start reading.',
    appeal: `Clarity${audience}: the whole idea at a glance, so the click is a decision to learn.`,
  });

  if (a.code) out.push({
    id: `code-${seed}`, name: 'Code reveal', layout: 'code',
    composition: 'Headline on the left; a tilted code panel on the right with the key line highlighted.',
    subject: `The few lines that make ${main.toLowerCase()} work`, code: a.code,
    headline: fit([`${main} IN 3 LINES`, `ONE LINE OF ${main}`, `${main} IN CODE`]), sub,
    background: 'Abyss panel on navy, the highlighted line in electric.',
    colour: 'Mono code in paper, the key line on an electric tint.',
    appeal: 'Curiosity with credibility: real code, readable at a glance, no exaggeration.',
  });

  out.push({
    id: `curiosity-${seed}`, name: 'Curiosity', layout: a.number ? 'number' : 'big-text',
    composition: a.number ? `A large "${a.number}" in an electric ring on the left; the headline on the right.` : 'One short question as the headline, the radar mark as the only image.',
    subject: a.number ? `The number that frames the video: ${a.number}` : `A question about ${main.toLowerCase()}`,
    number: a.number, headline: a.number ? fit([`${main} IN ${upper(a.number)}`, `${upper(a.number)} OF ${main}`]) : fit([`WHY ${main}?`, `${main} OR ${second}?`, `IS ${main} WORTH IT?`]),
    sub, background: 'Abyss with a soft navy glow behind the focal element.',
    colour: 'Electric focal element, paper headline, nothing else bright.',
    appeal: 'Curiosity that the video answers, no clickbait words, no false promise.',
  });

  out.push({
    id: `educational-${seed}`, name: 'Educational', layout: 'big-text',
    composition: 'A large headline on the left, the topic and level as a small line underneath, the radar mark on the right.',
    subject: `${topic?.name ?? main.toLowerCase()} as a lesson`,
    headline: fit([`${main}`, `LEARN ${main}`, `${main} BASICS`, `${main} 101`]),
    sub: upper(cap(`${brief.category || topic?.name || ''}${topic?.level_target ? ` · LEVEL ${topic.level_target}` : ''}`, 6)) || sub,
    background: 'Navy radial gradient with the dot grid.',
    colour: 'Paper headline, electric last word, mono sub line in paper at 75 %.',
    appeal: 'Trust: it says exactly what the viewer will learn.',
  });

  if (hasPhoto) out.push({
    id: `presenter-${seed}`, name: 'Presenter', layout: 'photo',
    composition: hasPhoto === 'cutout' ? 'You, cut out of your photo, standing on the right; the headline on the left; an electric underline under the key word.' : 'Your photo on the right third (framed on your face), the headline on the left two thirds, an electric underline under the key word.',
    subject: 'You, explaining', headline: fit([`${main} EXPLAINED`, `I TESTED ${main}`, `${main} FOR REAL`]), sub,
    background: hasPhoto === 'cutout' ? 'The brand background replaces the photo\'s own background (cut out on this device).' : 'Navy gradient; the photo blends into it. Cut out the person in the brief to drop its background.',
    colour: 'Paper headline, electric underline.',
    appeal: 'Personal: a face builds trust and draws the eye first.',
  });

  return out.map((c) => ({ ...c, headline: c.headline.replace(/\s+/g, ' ').trim(), platforms: suitability(c.layout, outputs), source: 'rule-based' }));
}

// Variation styles for A/B comparison. Brand palette only (index.css tokens).
export const STYLES = [
  { id: 'minimal', name: 'Minimalist educational', bg: { type: 'linear', colors: ['#1E3A8A', '#13265F'], angle: 135 }, dots: false, text: '#F9FAFB', accent: '#FBBF24', weight: 650, outline: false, glow: false },
  { id: 'cinematic', name: 'High-contrast cinematic', bg: { type: 'radial', colors: ['#1E3A8A', '#13265F', '#0A1438'], cx: 0.15, cy: 0.2 }, dots: true, text: '#F9FAFB', accent: '#FBBF24', weight: 780, outline: true, glow: true },
  { id: 'editorial', name: 'Bold editorial', bg: { type: 'solid', colors: ['#F9FAFB'] }, dots: false, text: '#0E1530', accent: '#1E3A8A', weight: 780, outline: false, glow: false, band: '#FBBF24' },
  { id: 'curiosity', name: 'Curiosity-driven', bg: { type: 'radial', colors: ['#111E4C', '#0A1438'], cx: 0.3, cy: 0.5 }, dots: true, text: '#F9FAFB', accent: '#FBBF24', weight: 750, outline: false, glow: true },
];

// The thumbnail already written in a video's idea-bank brief (thumbnail_idea), as a concept. null when it has none.
export function ideaBankConcept(video, outputs) {
  const t = video?.thumbnail_idea; if (!t?.text) return null;
  return { id: 'idea-bank', name: 'From the idea bank', layout: t.layout ?? 'big-text', headline: String(t.text).toUpperCase(), sub: t.sub ? String(t.sub).toUpperCase() : '', left_label: t.left_label, right_label: t.right_label, number: t.number, code: t.code,
      composition: t.visual ?? 'The thumbnail written in this video\'s brief.', subject: t.visual ?? '', background: 'Brand template.', colour: 'Brand palette.', appeal: 'Already planned in the idea bank.', source: 'idea bank', platforms: outputs.map((o) => ({ output: o, fit: 'good' })) };
}
