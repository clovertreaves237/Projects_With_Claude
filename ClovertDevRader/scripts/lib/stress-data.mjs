// Stress data for the layout audit (npm run audit:ui -- --stress). Applied in memory to the built JSON the
// browser receives; nothing on disk changes. Long titles, names, unbroken URLs, many tags, large numbers.
const LONG = 'an extraordinarily long working title that keeps on going to test wrapping and clamping on every card size';
const URL = 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Basic_concepts_of_grid_layout#an-unbroken-anchor-with-no-spaces-at-all';
const WORD = 'Supercalifragilisticexpialidocious-Antidisestablishmentarianism';

export function stressRecords(r) {
  const d = structuredClone(r);
  d.video = d.video.map((v, i) => ({ ...v, title: `${v.title}: ${LONG}`, hook: i % 2 ? `${v.hook} ${LONG}` : v.hook, thumbnail_idea: v.thumbnail_idea && { ...v.thumbnail_idea, sub: `${v.thumbnail_idea.sub ?? ''} ${WORD}` } }));
  d.topic = d.topic.map((t, i) => (i % 3 ? t : { ...t, name: `${t.name} ${WORD}`, next_action: `${t.next_action} ${URL}`, concepts: [...(t.concepts ?? []), ...Array.from({ length: 12 }, (_, k) => `extra concept number ${k + 1}`)] }));
  d.creator = d.creator.map((c, i) => (i % 2 ? c : { ...c, name: `Maximiliana Alexandrova-Bartholomew-Featherstonehaugh ${i}`, expertise: `${c.expertise}, ${LONG}`, link: URL }));
  d.resource = d.resource.map((x, i) => (i % 4 ? x : { ...x, name: `${x.name} ${WORD}`, url: URL, study_what: `${x.study_what} ${URL}` }));
  d.gap = [...(d.gap ?? []), ...[0, 1, 2].map((k) => ({
    slug: `stress-gap-${k}`, file: `records/gaps/stress-gap-${k}.md`, type: 'gap', gap_type: d.values.gap_type[k], severity: k ? 'improvement' : 'critical',
    source: d.topic[k].slug, missing: `${LONG} ${URL}`, why_it_matters: LONG, resource: URL, corrective_exercise: `${WORD} ${LONG}`, closing_evidence: k === 2 ? URL : null,
    blocks_publishing: !k, next_level: 'L3', status: k === 2 ? 'closed' : 'open', date_opened: '2026-12-10', date_closed: k === 2 ? '2026-12-12' : null,
  }))];
  d.assessment = [...(d.assessment ?? []), { slug: 'stress-assessment', file: 'records/assessments/stress.md', type: 'assessment', topic: d.topic[0].slug, level_claimed: 2, date: '2026-12-12',
    evidence: d.values.rubric_item.map((k) => ({ rubric_item: k, proof_link: URL, note: LONG })), assessor_note: `${LONG} ${URL}` }];
  d.review = [...(d.review ?? []), { slug: 'stress-review', file: 'records/reviews/stress.md', type: 'review', period: 'monthly', date: '2026-12-12',
    wins: Array.from({ length: 6 }, () => LONG), gaps_found: [URL], level_changes: [`${WORD} → L2`], next_actions: [LONG, URL],
    metrics: Object.fromEntries(Array.from({ length: 10 }, (_, k) => [`a_very_long_metric_name_${k}`, 1_900_000 + k])) }];
  d.update = [...(d.update ?? []), { slug: 'stress-update', file: 'records/radar/stress.md', type: 'update', title: `${LONG} ${URL}`, source_url: URL, category: 'C', date: '2026-12-12', maturity: 'experimental', relevance: 3, topics: d.topic.slice(0, 8).map((t) => t.slug) }];
  return d;
}

export function stressInbox(inbox) {
  const d = structuredClone(inbox);
  d.items = d.items.map((i, k) => (k % 3 ? i : { ...i, title: `${i.title} ${LONG}`, sourceName: `${i.sourceName} ${WORD}`, link: URL, categories: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] }));
  return d;
}
