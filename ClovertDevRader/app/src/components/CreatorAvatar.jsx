import { useState, useSyncExternalStore } from 'react';
import SiteIcon from './SiteIcon.jsx';
import { initials } from '../lib/format.js';

// A creator's profile picture, fetched once by `npm run avatars` into public/creators/ (index.json maps
// slug → file). Falls back to the initials tile when there is no picture or it fails to load, so the
// layout never changes. The platform's site icon stays pinned to the corner.
let index = null;
const listeners = new Set();
let loading = false;
function load() {
  if (loading) return; loading = true;
  fetch('./creators/index.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((j) => { index = j; listeners.forEach((l) => l()); });
}
const subscribe = (l) => { listeners.add(l); load(); return () => listeners.delete(l); };

export default function CreatorAvatar({ c, size = 'h-14 w-14', text = 'text-xl' }) {
  const idx = useSyncExternalStore(subscribe, () => index);
  const [broken, setBroken] = useState(false);
  const file = idx?.[c.slug]?.file;
  return (
    <span aria-hidden="true" className={`relative grid shrink-0 place-items-center rounded-2xl font-display font-[700] ${size} ${text} ${c.role === 'primary' ? 'bg-navy text-electric' : 'bg-navy-50 text-navy'}`}>
      {file && !broken
        ? <img src={`./creators/${file}`} alt="" loading="lazy" width="160" height="160" onError={() => setBroken(true)} className="h-full w-full rounded-2xl object-cover ring-1 ring-inset ring-black/5" />
        : initials(c.name)}
      <SiteIcon url={c.link} size={14} badge />
    </span>
  );
}
