export const label = (s) => String(s ?? '').replaceAll('-', ' ').replace(/^\w/, (c) => c.toUpperCase());

export const fmtDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  if (!d) return '—';
  const x = d instanceof Date ? d : new Date(String(d).length === 10 ? `${d}T00:00:00` : d);
  return Number.isNaN(x.getTime()) ? String(d) : x.toLocaleDateString(undefined, opts);
};

export function ago(d) {
  if (!d) return '';
  const ms = Date.now() - new Date(d).getTime();
  const days = Math.floor(ms / 86_400_000);
  if (days < 1) { const h = Math.floor(ms / 3_600_000); return h < 1 ? 'just now' : `${h} h ago`; }
  if (days < 14) return `${days} d ago`;
  return fmtDate(d, { day: 'numeric', month: 'short' });
}

export const initials = (name) => String(name ?? '').split(/[\s/]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
export const arr = (v) => (Array.isArray(v) ? v : v === null || v === undefined || v === '' ? [] : [v]);
