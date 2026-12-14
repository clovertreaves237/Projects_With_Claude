import { createContext } from 'react';

// Known record slugs, for turning [[wikilinks]] into in-app links. Kept apart from md.jsx so the app shell
// does not load the Markdown parser; pages that render Markdown load it with their own chunk.
export const SlugContext = createContext(new Map());
