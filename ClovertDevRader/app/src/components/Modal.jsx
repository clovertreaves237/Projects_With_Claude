import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

// Dialog rendered at the document root (page wrappers animate with transform, which would trap a fixed overlay).
// Focus moves into the dialog and back on close; Esc and the backdrop close it.
// `side`: the detail view a card opens. A panel on the right from 640 px up (the page stays visible beside it),
// a bottom sheet on phones.
export default function Modal({ eyebrow, title, onClose, children, footer, wide = false, side = false }) {
  const box = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.activeElement;
    (box.current?.querySelector('[data-autofocus], select, textarea, input, button[type="submit"]') ?? box.current?.querySelector('[data-close]'))?.focus();
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; prev?.focus?.(); };
  }, []);

  const frame = side
    ? 'fixed inset-0 z-50 flex items-end justify-center bg-abyss/60 sm:items-stretch sm:justify-end'
    : 'fixed inset-0 z-50 flex items-end justify-center bg-abyss/75 sm:items-center sm:p-4';
  const panel = side
    ? 'flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-lift animate-rise sm:max-h-none sm:max-w-xl sm:rounded-none sm:rounded-l-3xl'
    : `flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-lift animate-rise sm:rounded-3xl ${wide ? 'max-w-3xl' : 'max-w-2xl'}`;

  return createPortal(
    <div className={frame} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="modal-title" className={panel}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
          <div className="min-w-0">
            {eyebrow && <p className="label-mono text-navy">{eyebrow}</p>}
            <h2 id="modal-title" className="mt-0.5 font-display text-section font-[650] tracking-tight">{title}</h2>
          </div>
          <button type="button" data-close onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-paper hover:text-ink">✕</button>
        </div>
        {/* Focusable so long content can be scrolled from the keyboard (WCAG 2.1.1). */}
        <div tabIndex={0} className="min-h-0 grow overflow-y-auto px-6 py-5 focus:outline-none focus-visible:outline-3 focus-visible:outline-electric">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
