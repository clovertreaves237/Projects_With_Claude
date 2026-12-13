import { markSvg } from '../../../brand/mark.mjs';

// Brand thumbnail template, driven by a video's `thumbnail_idea` (see records/_templates/video.md).
// It is sized in container-query units, so the same markup is a card preview, the detail preview,
// and the 1280×720 (or 1080×1920 for shorts) PNG that `npm run thumbs` exports from #/thumb/<slug>.
const MARK = markSvg({ id: 'thumb' });
export const isVertical = (v) => ['short', 'reel'].includes(v?.format);

export default function Thumbnail({ video, className = '', label = true }) {
  const t = video.thumbnail_idea ?? { layout: 'big-text', text: video.title };
  const vertical = isVertical(video);
  const layout = t.layout ?? 'big-text';
  const words = String(t.text ?? '').trim();
  const longest = Math.max(...words.split(/\s+/).map((w) => w.length), 4);
  // Headline size: as large as the longest word allows, in container widths.
  const size = vertical ? Math.min(15, 88 / longest) : layout === 'big-text' ? Math.min(11, 62 / longest) : Math.min(8.6, 56 / longest);

  return (
    <div className={`@container relative overflow-hidden bg-abyss text-paper ${vertical ? 'aspect-[9/16]' : 'aspect-video'} ${className}`}
      role={label ? 'img' : undefined} aria-label={label ? `Thumbnail idea: ${words}${t.sub ? `, ${t.sub}` : ''}` : undefined}
      style={{ containerType: 'inline-size', fontFamily: 'var(--font-display)' }}>
      <div aria-hidden="true" className="absolute inset-0" style={{ background: 'radial-gradient(90% 110% at 15% 20%, #1E3A8A 0%, #13265F 38%, #0A1438 75%)' }} />
      <div aria-hidden="true" className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(rgb(255 255 255 / .08) 1px, transparent 1px)', backgroundSize: '2.2cqw 2.2cqw' }} />

      <div aria-hidden="true" className="absolute inset-0" style={{ padding: vertical ? '7cqw' : '4.2cqw' }}>
        {/* series tag */}
        <p className="absolute font-mono font-semibold text-electric" style={{ top: vertical ? '7cqw' : '4cqw', left: vertical ? '7cqw' : '4.2cqw', fontSize: vertical ? '3.6cqw' : '1.55cqw', letterSpacing: '0.2em' }}>
          {video.series}
        </p>

        {vertical ? <Vertical t={t} layout={layout} size={size} /> : <Landscape t={t} layout={layout} size={size} />}

        {/* brand corner */}
        <p className="absolute flex items-center font-[700]" style={{ bottom: vertical ? '6cqw' : '3.6cqw', left: vertical ? '7cqw' : '4.2cqw', gap: vertical ? '2cqw' : '1cqw', fontSize: vertical ? '4cqw' : '1.8cqw', letterSpacing: '-0.01em' }}>
          <span className="block [&>svg]:h-full [&>svg]:w-full" style={{ width: vertical ? '8cqw' : '3.6cqw', height: vertical ? '8cqw' : '3.6cqw' }} dangerouslySetInnerHTML={{ __html: MARK }} />
          <span>CLOVERT<span className="text-electric">.</span></span>
        </p>
      </div>
    </div>
  );
}

function Headline({ t, size, style }) {
  return (
    <div style={style}>
      <p className="font-[750] uppercase" style={{ fontSize: `${size}cqw`, lineHeight: 0.92, letterSpacing: '-0.035em' }}>
        {String(t.text ?? '').split(/\s+/).map((w, i, a) => <span key={i}>{i === a.length - 1 ? <span className="text-electric">{w}</span> : w}{i < a.length - 1 ? ' ' : ''}</span>)}
      </p>
      {t.sub && <p className="font-mono font-semibold text-paper/75" style={{ marginTop: `${size * 0.22}cqw`, fontSize: `${Math.max(size * 0.2, 1.5)}cqw`, letterSpacing: '0.12em', textTransform: 'uppercase' }}>{t.sub}</p>}
    </div>
  );
}

function Landscape({ t, layout, size }) {
  if (layout === 'split') return (
    <>
      <Headline t={t} size={Math.min(size, 7.4)} style={{ position: 'absolute', top: '7.6cqw', left: '4.2cqw', right: '4.2cqw' }} />
      <div className="absolute grid grid-cols-2" style={{ left: '4.2cqw', right: '4.2cqw', bottom: '8.2cqw', height: '23.5cqw', gap: '2.4cqw' }}>
        <Panel label={t.left_label} bad device={t.device} />
        <Panel label={t.right_label} image={t.image} device={t.device} />
      </div>
    </>
  );
  if (layout === 'number') return (
    <>
      <div className="absolute grid place-items-center" style={{ left: '4cqw', top: '9cqw', width: '40cqw', height: '40cqw' }}>
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
          <circle cx="50" cy="50" r="44" fill="none" stroke="#F9FAFB" strokeOpacity=".1" strokeWidth="5" />
          <circle cx="50" cy="50" r="44" fill="none" stroke="#FBBF24" strokeWidth="5" strokeLinecap="round" strokeDasharray="200 277" transform="rotate(-90 50 50)" />
        </svg>
        <span className="relative font-[750] text-electric" style={{ fontSize: `${Math.min(15, 60 / String(t.number ?? '').length)}cqw`, letterSpacing: '-0.04em' }}>{t.number}</span>
      </div>
      <Headline t={t} size={Math.min(size, 7.2)} style={{ position: 'absolute', left: '49cqw', right: '4.2cqw', top: '50%', transform: 'translateY(-50%)' }} />
    </>
  );
  if (layout === 'code') return (
    <>
      <Headline t={t} size={size} style={{ position: 'absolute', top: '9cqw', left: '4.2cqw', width: '44cqw' }} />
      <Code code={t.code} style={{ position: 'absolute', right: '4.2cqw', top: '50%', transform: 'translateY(-50%) rotate(-1.5deg)', width: '48cqw', fontSize: `${codeSize(t.code, 42)}cqw` }} />
    </>
  );
  return (
    <>
      <Headline t={t} size={size} style={{ position: 'absolute', left: '4.2cqw', width: '58cqw', top: '50%', transform: 'translateY(-50%)' }} />
      <span className="absolute block opacity-90 [&>svg]:h-full [&>svg]:w-full" style={{ right: '5cqw', top: '50%', transform: 'translateY(-50%)', width: '30cqw', height: '30cqw' }} dangerouslySetInnerHTML={{ __html: MARK }} />
    </>
  );
}

function Vertical({ t, layout, size }) {
  return (
    <div className="absolute flex flex-col" style={{ top: '20cqw', bottom: '22cqw', left: '7cqw', right: '7cqw', gap: '8cqw' }}>
      <Headline t={t} size={size} />
      <div className="flex min-h-0 grow flex-col justify-center">
        {layout === 'code' ? <Code code={t.code} style={{ fontSize: `${codeSize(t.code, 78, 4.4)}cqw` }} />
          : layout === 'split' ? <div className="grid h-full grid-rows-2" style={{ gap: '7cqw', paddingTop: '3cqw' }}><Panel label={t.left_label} bad big /><Panel label={t.right_label} image={t.image} big /></div>
          : layout === 'number' ? <p className="text-center font-[750] text-electric" style={{ fontSize: '40cqw', lineHeight: 1 }}>{t.number}</p>
          : <span className="mx-auto block [&>svg]:h-full [&>svg]:w-full" style={{ width: '60cqw', height: '60cqw' }} dangerouslySetInnerHTML={{ __html: MARK }} />}
      </div>
    </div>
  );
}

// Monospace size that fits the longest line in `width` container widths (a mono glyph is ~0.6em wide).
const codeSize = (code, width, max = 1.95) => Math.min(max, (width * 0.92) / (Math.max(...String(code ?? '').split('\n').map((l) => l.length), 10) * 0.6 + 2));

function Code({ code, style }) {
  const lines = String(code ?? '').split('\n');
  const hot = lines.length > 2 ? 1 : 0;
  return (
    <div className="rounded-[1.2cqw] border border-white/15 bg-[#060D29]/90 font-mono shadow-2xl" style={{ padding: '2.2cqw 2.4cqw', ...style }}>
      <p className="flex" style={{ gap: '0.8cqw', marginBottom: '1.6cqw' }}>{['#F87171', '#FBBF24', '#34D399'].map((c) => <span key={c} className="rounded-full" style={{ width: '1.1cqw', height: '1.1cqw', background: c, opacity: 0.85 }} />)}</p>
      {lines.map((l, i) => (
        <p key={i} className={`whitespace-pre rounded-[0.5cqw] ${i === hot ? 'bg-electric/15 text-electric' : 'text-paper/85'}`} style={{ padding: '0.3cqw 0.8cqw', lineHeight: 1.5 }}>{l || ' '}</p>
      ))}
    </div>
  );
}

// A screen: a real screenshot when `image` is set, otherwise a schematic dashboard.
function Panel({ label, bad, image, device, big }) {
  const fs = big ? '3.4cqw' : '1.5cqw';
  return (
    <div className={`relative flex min-h-0 flex-col ${device === 'phone' && !big ? 'mx-auto w-[42%]' : ''}`}>
      {label && <span className={`absolute z-10 rounded-full font-mono font-bold ${bad ? 'bg-paper/90 text-ink' : 'bg-electric text-ink'}`} style={{ top: big ? '-2.4cqw' : '-1.3cqw', left: big ? '3cqw' : '1.4cqw', fontSize: fs, padding: big ? '0.8cqw 2.4cqw' : '0.35cqw 1.1cqw', letterSpacing: '0.1em' }}>{label}</span>}
      <div className={`relative h-full overflow-hidden border ${bad ? 'border-white/15 bg-white/[0.06]' : 'border-electric/70 bg-white/[0.09] shadow-[0_0_4cqw_rgb(251_191_36_/_0.25)]'}`} style={{ borderRadius: device === 'phone' ? '2.6cqw' : '1.2cqw', borderWidth: bad ? 1 : '0.3cqw' }}>
        {image && !bad ? <img src={`./${image.replace(/^\.?\/?/, '')}`} alt="" className="h-full w-full object-cover object-left-top" /> : <Wire bad={bad} phone={device === 'phone'} />}
        {bad && <span className="absolute grid place-items-center rounded-full bg-[#F87171] font-sans font-[800] text-ink" style={{ right: big ? '4cqw' : '1.6cqw', bottom: big ? '4cqw' : '1.6cqw', width: big ? '9cqw' : '4cqw', height: big ? '9cqw' : '4cqw', fontSize: big ? '5cqw' : '2.2cqw' }}>✕</span>}
        {!bad && <span className="absolute grid place-items-center rounded-full bg-electric font-sans font-[800] text-ink" style={{ right: big ? '4cqw' : '1.6cqw', bottom: big ? '4cqw' : '1.6cqw', width: big ? '9cqw' : '4cqw', height: big ? '9cqw' : '4cqw', fontSize: big ? '5cqw' : '2.2cqw' }}>✓</span>}
      </div>
    </div>
  );
}

// Schematic dashboard: aligned and calm when good, uneven and grey when not.
function Wire({ bad, phone }) {
  const c = bad ? 'bg-paper/25' : 'bg-paper/70';
  const a = bad ? 'bg-paper/35' : 'bg-electric';
  if (phone) return (
    <div className="flex h-full flex-col" style={{ padding: '1.2cqw', gap: '0.9cqw' }}>
      <span className={`block rounded ${c}`} style={{ height: '1.4cqw', width: bad ? '120%' : '60%' }} />
      {[0, 1, 2].map((i) => <span key={i} className={`block rounded ${i === 1 ? a : c}`} style={{ height: '4cqw', width: bad ? `${110 + i * 15}%` : '100%', opacity: bad ? 0.6 : 0.9 }} />)}
    </div>
  );
  return (
    <div className="grid h-full" style={{ gridTemplateColumns: '18% 1fr', gap: '1cqw', padding: '1.2cqw' }}>
      <span className={`block rounded ${bad ? 'bg-paper/15' : 'bg-paper/20'}`} />
      <div className="flex flex-col" style={{ gap: bad ? '0.6cqw' : '1cqw' }}>
        <span className={`block rounded ${c}`} style={{ height: bad ? '2.2cqw' : '1.6cqw', width: bad ? '70%' : '45%' }} />
        <div className="grid grid-cols-3" style={{ gap: bad ? '0.5cqw' : '1cqw' }}>
          {[0, 1, 2].map((i) => <span key={i} className={`block rounded ${i === 0 ? a : c}`} style={{ height: bad ? `${3 + i * 1.2}cqw` : '4cqw', opacity: bad ? 0.55 + i * 0.1 : 0.85, marginTop: bad ? `${i * 0.6}cqw` : 0 }} />)}
        </div>
        <span className={`block grow rounded ${bad ? 'bg-paper/15' : 'bg-paper/25'}`} />
      </div>
    </div>
  );
}
