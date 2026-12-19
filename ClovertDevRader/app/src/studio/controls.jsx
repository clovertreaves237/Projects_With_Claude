// Small form controls for the Thumbnail Studio panels. Same tokens as the rest of the site.
import { useId } from 'react';
import { PALETTE } from './render.js';

export const inputCls = 'w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm text-ink shadow-card focus:border-navy/40 focus:outline-none focus-visible:outline-3 focus-visible:outline-electric';
export const btn = {
  primary: 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-50',
  quiet: 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink shadow-card hover:bg-navy-50 disabled:cursor-not-allowed disabled:opacity-50',
  small: 'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-navy-50 disabled:cursor-not-allowed disabled:opacity-40',
  danger: 'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-critical/30 bg-white px-2.5 py-1.5 text-xs font-semibold text-critical hover:bg-critical/5',
};

export function Labelled({ label, hint, children, className = '' }) {
  const id = useId();
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="label-mono mb-1 block text-faint">{label}</label>
      {typeof children === 'function' ? children(id) : children}
      {hint && <p className="mt-1 text-xs text-faint">{hint}</p>}
    </div>
  );
}

export function Num({ label, value, onChange, min, max, step = 1, suffix }) {
  return (
    <Labelled label={label}>
      {(id) => (
        <span className="relative block">
          <input id={id} type="number" inputMode="decimal" value={Number.isFinite(value) ? Math.round(value * 100) / 100 : ''} min={min} max={max} step={step}
            onChange={(e) => e.target.value !== '' && onChange(Number(e.target.value))} className={`${inputCls} tabular-nums ${suffix ? 'pr-8' : ''}`} />
          {suffix && <span aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-faint">{suffix}</span>}
        </span>
      )}
    </Labelled>
  );
}

export function Slider({ label, value, onChange, onCommit, min, max, step = 1, format = (v) => v }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="label-mono text-faint">{label}</label>
        <output htmlFor={id} className="font-mono text-[0.6875rem] tabular-nums text-muted">{format(value)}</output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={() => onCommit?.()} onKeyUp={() => onCommit?.()} className="w-full accent-navy" />
    </div>
  );
}

// Colour choice limited to the brand kit (the site's palette). `allowNone` adds a "none" option.
export function Swatches({ label, value, onChange, allowNone = false, extra = [] }) {
  const opts = [...(allowNone ? [[null, 'None']] : []), ...PALETTE, ...extra];
  return (
    <div className="min-w-0">
      <p className="label-mono mb-1 text-faint">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
        {opts.map(([c, name]) => {
          const on = (value ?? null) === c;
          return (
            <button key={name} type="button" role="radio" aria-checked={on} title={name} onClick={() => onChange(c)}
              className={`grid h-7 w-7 place-items-center rounded-md border ${on ? 'border-navy ring-2 ring-electric' : 'border-line'}`}
              style={{ background: c ?? 'repeating-linear-gradient(45deg,#fff 0 4px,#E2E6EF 4px 8px)' }}>
              <span className="sr-only">{name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Toggle({ label, checked, onChange, hint }) {
  return (
    <label className="flex items-start gap-2 text-sm text-ink">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-navy" />
      <span>{label}{hint && <span className="block text-xs text-faint">{hint}</span>}</span>
    </label>
  );
}

export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="scroll-quiet flex overflow-x-auto border-b border-line">
      {tabs.map(([v, t]) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} onClick={() => onChange(v)}
          className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-[0.8125rem] font-semibold ${value === v ? 'border-electric text-ink' : 'border-transparent text-muted hover:text-ink'}`}>{t}</button>
      ))}
    </div>
  );
}

// Reads an image file, scales it down to at most `max` px on the long side, returns { src, w, h, type, name }.
export async function readImageFile(file, max = 2560) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error(`${file.name} is not an image the browser can open`)); i.src = url; });
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const png = file.type === 'image/png';
    return { src: c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.92), w: c.width, h: c.height, type: png ? 'png' : 'jpg', name: file.name };
  } finally { URL.revokeObjectURL(url); }
}
