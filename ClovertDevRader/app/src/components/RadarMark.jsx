import { markSvg } from '../../../brand/mark.mjs';

// The CLOVERT mark with a live radar sweep and a blinking point (the work that ships).
// One component for every page header, so the logo looks and moves the same everywhere.
// Decorative: hidden from assistive tech; the motion waits for .motion-ready and stops with reduced motion.
const MARK = markSvg({ id: 'radar' });
const SIZES = { sm: 'h-24 w-24', md: 'h-28 w-28 xl:h-32 xl:w-32', lg: 'h-52 w-52 sm:h-60 sm:w-60' };

export default function RadarMark({ size = 'md', className = '' }) {
  return (
    <div aria-hidden="true" className={`relative shrink-0 ${SIZES[size]} ${className}`}>
      <div className="absolute inset-0 rounded-full ring-1 ring-white/10" />
      <div className="absolute inset-[12%] rounded-full ring-1 ring-white/10" />
      <div className="sweep-beam absolute inset-0 animate-sweep rounded-full" style={{ background: 'conic-gradient(from 0deg, transparent 0deg 300deg, rgb(251 191 36 / 0.05) 310deg, rgb(251 191 36 / 0.35) 360deg)' }} />
      <span className="absolute inset-[22%] block drop-shadow-[0_18px_40px_rgb(251_191_36_/_0.2)] [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: MARK }} />
      <span className="ping absolute right-[18%] top-[30%] h-[6%] min-h-2 w-[6%] min-w-2 rounded-full bg-electric" />
    </div>
  );
}
