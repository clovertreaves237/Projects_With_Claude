import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

// Dialog rendered at the document root (page wrappers animate with transform, which would trap a fixed overlay).
// Focus moves into the dialog and back on close; Esc and the backdrop close it.
export default function Modal({ eyebrow, title, onClose, children, footer, wide = false }) {
  const box = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.activeElement;
    box.current?.querySelector('[data-autofocus], select, textarea, input, button[type="submit"]')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-abyss/55 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="modal-title"
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-lift animate-rise sm:rounded-3xl ${wide ? 'max-w-3xl' : 'max-w-2xl'}`}>
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            {eyebrow && <p className="label-mono text-navy">{eyebrow}</p>}
            <h2 id="modal-title" className="font-display text-xl font-[650]">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-paper hover:text-ink">✕</button>
        </div>
        <div className="min-h-0 grow overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
