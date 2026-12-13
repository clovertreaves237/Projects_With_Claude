import { useSyncExternalStore } from 'react';

// Site icons fetched once by `npm run icons` into public/icons/ (index.json maps host → file).
// Falls back to nothing, so a missing icon never breaks a layout.
let index = null;
const listeners = new Set();
let loading = false;
function load() {
  if (loading) return; loading = true;
  fetch('./icons/index.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((j) => { index = j; listeners.forEach((l) => l()); });
}
const subscribe = (l) => { listeners.add(l); load(); return () => listeners.delete(l); };
export const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

export default function SiteIcon({ url, size = 16, className = '', badge = false }) {
  const idx = useSyncExternalStore(subscribe, () => index);
  const file = idx?.[hostOf(url)];
  if (!file) return null;
  const img = <img src={`./icons/${file}`} alt="" width={size} height={size} loading="lazy" className={`shrink-0 rounded-[4px] object-contain ${className}`} onError={(e) => { e.currentTarget.style.display = 'none'; }} />;
  return badge ? <span className="absolute -bottom-1.5 -right-1.5 grid h-6 w-6 place-items-center rounded-full bg-white shadow-card ring-2 ring-white">{img}</span> : img;
}
