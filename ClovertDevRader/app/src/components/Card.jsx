// The one card shape used across the site (except the Dashboard deck and the Domains cards):
// an optional eyebrow, a title, one short line, and at most two small meta tags. Everything else
// belongs in the detail view the card opens (<Modal side>), so a page of cards stays calm to scan.
//
// Clickable cards are real buttons (or links with href): keyboard focus, Enter/Space, a hover lift
// and a pointer cursor. `muted` dims a card that is in the past (planner days, closed items).
// Accessible name = the visible text, in reading order, plus "Open details" (WCAG 2.5.3 Label in Name:
// never an aria-label that differs from what is on screen, so voice control can say what it sees).

export default function Card({ eyebrow, title, line, meta, aside, onOpen, href, current = false, muted = false, className = '' }) {
  const body = (
    <>
      {(eyebrow || aside) && (
        <span className="flex min-w-0 items-center justify-between gap-3">
          {eyebrow && <span className="label-mono min-w-0 truncate text-faint">{eyebrow}</span>}
          {aside && <span className="shrink-0">{aside}</span>}
        </span>
      )}
      <span className={`font-display text-card font-[650] tracking-tight line-clamp-2 ${eyebrow || aside ? 'mt-2' : ''} ${muted ? 'text-muted' : 'text-ink'}`}>{title}</span>
      {line && <span className="mt-1.5 text-small text-muted line-clamp-2">{line}</span>}
      {meta && <span className="mt-auto flex min-w-0 flex-nowrap items-center gap-1.5 overflow-hidden pt-4">{meta}</span>}
      {(onOpen || href) && <span aria-hidden="true" className="pointer-events-none absolute bottom-4 right-4 text-sm text-navy opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">→</span>}
      {(onOpen || href) && <span className="sr-only"> · {href ? 'Open' : 'Open details'}</span>}
    </>
  );
  const cls = `group relative flex h-full w-full min-w-0 flex-col rounded-2xl border p-5 text-left shadow-card ${current ? 'border-electric ring-2 ring-electric/40' : 'border-line'} ${muted ? 'bg-paper' : 'bg-white'} ${onOpen || href ? 'card-click' : ''} ${className}`;
  if (href) return <a href={href} className={cls}>{body}</a>;
  if (onOpen) return <button type="button" onClick={onOpen} className={cls} aria-haspopup="dialog">{body}</button>;
  return <div className={cls}>{body}</div>;
}
