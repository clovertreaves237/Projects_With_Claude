import { useSyncExternalStore } from 'react';

// Planner progress (start date + ticked blocks), shared by every page.
// Source of truth: progress/plan.json, written through the dev server (scripts/lib/records-api.mjs),
// so it survives a browser reset, works on any machine that has the repo, and can be committed.
// A copy is always kept in this browser, which is all the static build has.
const START_KEY = 'clovert.cycleStart';
const TICKS_KEY = 'clovert.ticks';
const read = (k, d) => { try { const s = localStorage.getItem(k); return s === null ? d : JSON.parse(s); } catch { return d; } };
const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };

let state = { start: typeof window === 'undefined' ? null : read(START_KEY, null), ticks: typeof window === 'undefined' ? {} : read(TICKS_KEY, {}), saved: 'browser' };
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
let timer = null;

// Merge two tick maps: a block is done if either side has it done.
const mergeTicks = (a = {}, b = {}) => {
  const out = { ...a };
  for (const [id, t] of Object.entries(b)) out[id] = { ...out[id], ...Object.fromEntries(Object.entries(t).filter(([, v]) => v)) };
  return out;
};

async function push() {
  try {
    const r = await fetch('./api/progress', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ start_date: state.start, ticks: state.ticks }) });
    const ok = r.ok && (await r.json()).ok;
    state = { ...state, saved: ok ? 'file' : 'browser' };
  } catch { state = { ...state, saved: 'browser' }; }
  emit();
}

// Called once at start-up: load progress/plan.json and merge in anything only this browser had.
let started = false;
export async function initProgress() {
  if (started) return; started = true;
  try {
    const r = await fetch('./api/progress', { cache: 'no-store' });
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) return; // static build
    const { progress } = await r.json();
    const merged = { start: progress.start_date ?? state.start, ticks: mergeTicks(progress.ticks, state.ticks) };
    const changed = merged.start !== progress.start_date || JSON.stringify(merged.ticks) !== JSON.stringify(progress.ticks ?? {});
    state = { ...merged, saved: 'file' };
    write(START_KEY, state.start); write(TICKS_KEY, state.ticks);
    emit();
    if (changed) push(); // move browser-only progress into the file
  } catch { /* static build or offline: keep the browser copy */ }
}

export function setProgress(fn) {
  const next = fn(state);
  state = { ...state, ...next };
  write(START_KEY, state.start); write(TICKS_KEY, state.ticks);
  emit();
  clearTimeout(timer);
  timer = setTimeout(push, 400);
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const useProgress = () => useSyncExternalStore(subscribe, () => state);
export const setStart = (start) => setProgress(() => ({ start }));
export const setTicks = (fn) => setProgress((s) => ({ ticks: typeof fn === 'function' ? fn(s.ticks) : fn }));
