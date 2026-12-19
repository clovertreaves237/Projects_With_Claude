import { useSyncExternalStore } from 'react';

// Planner progress (start date + ticked blocks), shared by every page.
// Source of truth: progress/plan.json, written through the dev server (scripts/lib/records-api.mjs),
// so it survives a browser reset, works on any machine that has the repo, and can be committed.
// A copy is always kept in this browser, which is all the static build has.
const START_KEY = 'clovert.cycleStart';
const TICKS_KEY = 'clovert.ticks';
const FEED_KEY = 'clovert.feedMinutes'; // { 'YYYY-MM-DD': minutes } spent on the Radar feed
const SESSIONS_KEY = 'clovert.sessions'; // P-01: [{ id, tick, block, start, end }] time spent on planner blocks
const read = (k, d) => { try { const s = localStorage.getItem(k); return s === null ? d : JSON.parse(s); } catch { return d; } };
const write = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };

const browser = typeof window !== 'undefined';
let state = { start: browser ? read(START_KEY, null) : null, ticks: browser ? read(TICKS_KEY, {}) : {}, feed: browser ? read(FEED_KEY, {}) : {}, sessions: browser ? read(SESSIONS_KEY, []) : [], saved: 'browser' };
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
    const r = await fetch('./api/progress', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ start_date: state.start, ticks: state.ticks, feed_minutes: state.feed, sessions: state.sessions }) });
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
    // Feed minutes: the file wins for a day it has; days only this browser logged are added.
    const feed = { ...state.feed, ...(progress.feed_minutes ?? {}) };
    // Sessions: union by id; the newer copy of a session (it has an end) wins.
    const byId = new Map((progress.sessions ?? []).map((x) => [x.id, x]));
    for (const x of state.sessions) { const f = byId.get(x.id); if (!f || (!f.end && x.end)) byId.set(x.id, x); }
    const sessions = [...byId.values()].sort((a, b) => String(a.start).localeCompare(String(b.start)));
    const merged = { start: progress.start_date ?? state.start, ticks: mergeTicks(progress.ticks, state.ticks), feed, sessions };
    const changed = merged.start !== progress.start_date || JSON.stringify(merged.ticks) !== JSON.stringify(progress.ticks ?? {})
      || JSON.stringify(feed) !== JSON.stringify(progress.feed_minutes ?? {}) || JSON.stringify(sessions) !== JSON.stringify(progress.sessions ?? []);
    state = { ...merged, saved: 'file' };
    write(START_KEY, state.start); write(TICKS_KEY, state.ticks); write(FEED_KEY, state.feed); write(SESSIONS_KEY, state.sessions);
    emit();
    if (changed) push(); // move browser-only progress into the file
  } catch { /* static build or offline: keep the browser copy */ }
}

export function setProgress(fn) {
  const next = fn(state);
  state = { ...state, ...next };
  write(START_KEY, state.start); write(TICKS_KEY, state.ticks); write(FEED_KEY, state.feed); write(SESSIONS_KEY, state.sessions);
  emit();
  clearTimeout(timer);
  timer = setTimeout(push, 400);
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const useProgress = () => useSyncExternalStore(subscribe, () => state);
export const setStart = (start) => setProgress(() => ({ start }));
export const setTicks = (fn) => setProgress((s) => ({ ticks: typeof fn === 'function' ? fn(s.ticks) : fn }));
// Add minutes spent on the feed to a day (negative to correct; a day never goes below 0). 0 total removes the day.
export const logFeedMinutes = (day, minutes) => setProgress((s) => {
  const n = Math.max(0, Math.min(600, Math.round((s.feed[day] ?? 0) + Number(minutes))));
  const feed = { ...s.feed };
  if (n) feed[day] = n; else delete feed[day];
  return { feed };
});

// ---- P-01 work sessions: time spent on a planner block ----
// Start a block's timer in the planner (or Resume from the top bar); it stops when you pause, tick the block, start
// another block, or after IDLE minutes without any input (the session then ends at your last activity, so idle time is
// not counted). Sessions are kept in progress/plan.json (sessions) and in this browser.
const IDLE = 10;
let lastActivity = Date.now();
if (browser) for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(ev, () => { lastActivity = Date.now(); }, { passive: true });
export const activeSession = (st = state) => st.sessions.find((x) => !x.end) ?? null;
const closeOpen = (list, at) => list.map((x) => (x.end ? x : { ...x, end: at }));
export function startSession(tick, block) {
  const now = new Date().toISOString(); lastActivity = Date.now();
  setProgress((st) => ({ sessions: [...closeOpen(st.sessions, now), { id: `s${Date.now().toString(36)}`, tick, block, start: now, end: null }].slice(-2000) }));
}
export function stopSession(at = new Date()) {
  if (!activeSession()) return;
  const end = (at instanceof Date ? at : new Date(at)).toISOString();
  setProgress((st) => ({ sessions: closeOpen(st.sessions, end).filter((x) => new Date(x.end) - new Date(x.start) >= 15_000) }));
}
// Minutes spent, for sessions that pass a filter (open sessions count up to now).
export function minutesSpent(sessions, filter = () => true) {
  const now = Date.now();
  return sessions.filter(filter).reduce((m, x) => m + Math.max(0, ((x.end ? new Date(x.end).getTime() : now) - new Date(x.start).getTime()) / 60000), 0);
}
// Inactivity: checked every 30 s while a session runs.
if (browser) setInterval(() => {
  const a = activeSession();
  if (a && Date.now() - lastActivity > IDLE * 60_000) stopSession(new Date(Math.max(new Date(a.start).getTime(), lastActivity)));
}, 30_000);
