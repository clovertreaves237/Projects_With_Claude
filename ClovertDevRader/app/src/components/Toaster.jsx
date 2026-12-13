import { useEffect, useState, useSyncExternalStore } from 'react';

// One toast system for every confirmation and error in the app: toast('Saved'), toast('Failed', 'error'),
// celebrate('7-day streak') for milestones (adds a short brand-coloured burst, skipped with reduced motion).
let items = [];
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
let id = 0;
export function toast(message, tone = 'ok', burst = false) {
  if (!message) return;
  const t = { id: ++id, message: String(message), tone, burst };
  items = [...items, t].slice(-3);
  emit();
  setTimeout(() => { items = items.filter((x) => x.id !== t.id); emit(); }, tone === 'error' ? 8000 : 5000);
}
export const celebrate = (message) => toast(message, 'celebrate', true);
const dismiss = (tid) => { items = items.filter((x) => x.id !== tid); emit(); };
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const COLORS = ['#FBBF24', '#F9FAFB', '#1E3A8A', '#FCD34D', '#93B4FF'];

export default function Toaster() {
  const list = useSyncExternalStore(subscribe, () => items);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {list.map((t) => (
        <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto relative flex max-w-lg items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-lift animate-rise ${t.tone === 'error' ? 'bg-critical text-paper' : t.tone === 'celebrate' ? 'bg-electric text-ink' : 'bg-abyss text-paper'}`}>
          <span aria-hidden="true" className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${t.tone === 'error' ? 'bg-white/20' : t.tone === 'celebrate' ? 'bg-ink text-electric' : 'bg-electric text-ink'}`}>{t.tone === 'error' ? '!' : t.tone === 'celebrate' ? '★' : '✓'}</span>
          <span>{t.message}</span>
          <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="ml-1 opacity-70 hover:opacity-100">✕</button>
          {t.burst && <Burst />}
        </div>
      ))}
    </div>
  );
}

function Burst() {
  const [on, setOn] = useState(!reduced());
  useEffect(() => { const x = setTimeout(() => setOn(false), 1600); return () => clearTimeout(x); }, []);
  if (!on) return null;
  return (
    <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
      {Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2;
        const d = 60 + (i % 5) * 18;
        return <span key={i} className="burst absolute h-2 w-1.5 rounded-sm" style={{ background: COLORS[i % COLORS.length], '--bx': `${Math.cos(a) * d}px`, '--by': `${Math.sin(a) * d - 30}px`, '--br': `${(i % 2 ? 1 : -1) * (180 + i * 12)}deg` }} />;
      })}
    </span>
  );
}
