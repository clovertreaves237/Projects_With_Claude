import { markSvg } from '../../../brand/mark.mjs';
import { useProgress } from '../lib/progress.js';
import { usePlanClock, planDays, streak, currentCycle } from '../lib/plan.js';

// A 1200×630 share card (LinkedIn / Open Graph size) in the brand style, from live data only.
// Shown at #/card; `npm run card` exports it to media/progress-card.png.
const MARK = markSvg({ id: 'card' });

export default function ProgressCard({ records }) {
  const { ticks } = useProgress();
  const clock = usePlanClock(records.plan);
  const days = planDays(records.plan, ticks);
  const run = streak(days, clock);
  const cycle = currentCycle(clock);
  const stage = records.roadmap?.cycles.find((c) => c.n === cycle);
  const blocks = days.reduce((s, d) => s + d.done, 0);
  const total = days.reduce((s, d) => s + d.total, 0);
  const hours = Math.round(days.reduce((s, d) => s + d.hours, 0) * 10) / 10;
  const levelled = (records.topic ?? []).filter((t) => t.level_current).length;
  const published = (records.video ?? []).filter((v) => v.status === 'published').length;
  const stats = [
    [run ? run.current : 0, 'day streak'],
    [`${total ? Math.round((blocks / total) * 100) : 0}%`, 'of the plan done'],
    [hours, 'hours logged'],
    [levelled, 'topics levelled'],
    [published, 'videos published'],
  ];
  return (
    <div data-card-ready className="relative h-[630px] w-[1200px] overflow-hidden bg-abyss text-paper" style={{ fontFamily: 'var(--font-display)' }}
      role="img" aria-label={`Progress card: cycle ${cycle}, ${stats.map(([v, k]) => `${v} ${k}`).join(', ')}`}>
      <div aria-hidden="true" className="absolute inset-0" style={{ background: 'radial-gradient(80% 110% at 15% 15%, #1E3A8A 0%, #13265F 40%, #0A1438 78%)' }} />
      <div aria-hidden="true" className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(rgb(255 255 255 / .07) 1.5px, transparent 1.5px)', backgroundSize: '26px 26px' }} />
      <span aria-hidden="true" className="absolute -right-24 -top-24 block h-[34rem] w-[34rem] opacity-[0.16] [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: MARK }} />
      <div className="relative flex h-full flex-col justify-between p-16">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="block h-14 w-14 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: MARK }} />
          <div>
            <p className="text-2xl font-[750] tracking-tight">CLOVERT REAVES<span className="text-electric">.</span></p>
            <p className="font-mono text-sm font-semibold tracking-[0.2em] text-electric">THE AI-EMPOWERED FRONTEND ENGINEER</p>
          </div>
        </div>
        <div>
          <p className="font-mono text-base font-semibold tracking-[0.18em] text-paper/70">CYCLE {cycle}{clock.phase === 'during' ? ` · WEEK ${clock.weekN}` : ''}</p>
          <p className="mt-2 max-w-[52rem] text-[3.25rem] font-[700] leading-[1.02] tracking-[-0.03em]">{stage?.theme ?? 'Learning in public'}<span className="text-electric">.</span></p>
        </div>
        <div className="grid grid-cols-5 gap-6 border-t border-white/15 pt-7">
          {stats.map(([v, k], i) => (
            <div key={k}>
              <p className={`text-[2.75rem] font-[700] leading-none tabular-nums ${i === 0 ? 'text-electric' : ''}`}>{v}</p>
              <p className="mt-2 font-mono text-sm font-semibold uppercase tracking-[0.12em] text-paper/70">{k}</p>
            </div>
          ))}
        </div>
      </div>
      <p className="absolute bottom-6 right-16 font-mono text-xs tracking-[0.18em] text-paper/50">UNDERSTAND · CHALLENGE · ENGINEER</p>
    </div>
  );
}
