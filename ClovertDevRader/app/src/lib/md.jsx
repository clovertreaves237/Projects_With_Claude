import { marked } from 'marked';
import { createContext, useContext, useMemo } from 'react';

// Record bodies come from the owner's own repo (records/, docs/), so rendering their Markdown as HTML is safe here.
// Obsidian [[wikilinks]] become in-app links when the slug is a known record.
export const SlugContext = createContext(new Map());

const ROUTE_OF = { topic: 'topics', resource: 'resources', creator: 'creators', video: 'pipeline', gap: 'gaps', experiment: 'projects', update: 'evaluations', assessment: 'assessments' };

function prepare(src, slugs) {
  return String(src ?? '').replace(/\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/g, (_, slug, text) => {
    const rec = slugs.get(slug.trim());
    const name = text ?? rec?.name ?? rec?.title ?? slug;
    if (!rec) return `**${name}**`;
    const route = ROUTE_OF[rec.type];
    const href = rec.type === 'topic' ? `#/topics/${slug}` : `#/${route}`;
    return `[${name}](${href})`;
  });
}
const external = (html) => html.replace(/<a href="(https?:)/g, '<a target="_blank" rel="noreferrer" href="$1');

// The page already shows the record's title, so a leading "# Title" line in the body is dropped.
export function Md({ children, className = '' }) {
  const slugs = useContext(SlugContext);
  const src = String(children ?? '').replace(/^\s*# [^\n]*\n+/, '');
  const html = useMemo(() => external(marked.parse(prepare(src, slugs), { gfm: true, breaks: true })), [src, slugs]);
  return <div className={`md ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function MdInline({ children, className = '' }) {
  const slugs = useContext(SlugContext);
  const html = useMemo(() => external(marked.parseInline(prepare(children, slugs))), [children, slugs]);
  return <span className={`md-inline ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
