import { useState } from 'react';
import { PageHeader, Chips, Empty, ExtLink } from '../components/ui.jsx';
import { fmtDate } from '../lib/format.js';

// Technology update evaluation (WS-01 #11). Each triaged update carries exactly one maturity label (IR-04);
// the ladder shows how far from "usable in production" each one is.
export default function Evaluations({ records }) {
  const V = records.values;
  const updates = records.update ?? [];
  const [cat, setCat] = useState('all');
  const list = updates.filter((u) => cat === 'all' || u.category === cat);
  const catCounts = Object.fromEntries([['all', updates.length], ...V.category.map((c) => [c, updates.filter((u) => u.category === c).length])]);

  return (
    <>
      <PageHeader eyebrow="Radar · Section 11" title="Update evaluations">
        Triaged updates, placed on the maturity ladder. Teach a feature as usable only from <span className="font-semibold text-ink">Available in a stable release</span> onward, and always say which browsers support it.
      </PageHeader>

      {updates.length > 0 && <div className="mb-5"><Chips labelText="Category" options={['all', ...V.category.filter((c) => catCounts[c])]} value={cat} onChange={setCat} counts={catCounts} render={(c) => (c === 'all' ? 'All' : `${c} · ${V.category_names[c]}`)} /></div>}

      <section aria-label="Maturity ladder">
        <ol className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {V.maturity.map((m, i) => {
            const here = list.filter((u) => u.maturity === m);
            const usable = i >= V.maturity.indexOf('stable');
            return (
              <li key={m} className="flex min-w-0 flex-col">
                <div className={`relative rounded-xl px-3 pb-3 pt-2.5 ${usable ? 'bg-navy text-paper' : 'bg-navy-50 text-navy'}`}>
                  <span className={`font-mono text-[0.625rem] ${usable ? 'text-electric' : 'text-faint'}`}>{String(i + 1).padStart(2, '0')}</span>
                  <p className="mt-0.5 text-[0.8125rem] font-semibold leading-tight">{V.maturity_names[m]}</p>
                  <span className="absolute right-3 top-2.5 font-display text-lg font-[650] leading-none">{here.length}</span>
                </div>
                <ul className="mt-2 grow space-y-2">
                  {here.map((u) => (
                    <li key={u.slug} className="rounded-xl border border-line bg-white p-3 shadow-card">
                      <p className="flex items-center justify-between gap-2 text-[0.6875rem] text-faint">
                        <span className="font-mono">{u.category} · {fmtDate(u.date, { day: 'numeric', month: 'short' })}</span>
                        <span role="img" aria-label={`Relevance ${u.relevance} of 3`} className="flex gap-1">{[1, 2, 3].map((i) => <span key={i} className={`h-1.5 w-1.5 rounded-full ${i <= (u.relevance ?? 0) ? 'bg-electric-600' : 'bg-line'}`} />)}</span>
                      </p>
                      <ExtLink href={u.source_url} className="mt-1 text-[0.8125rem] font-medium leading-snug">{u.title}</ExtLink>
                      {u.content_opportunity && <p className="mt-1.5 text-xs text-muted">{u.content_opportunity}</p>}
                    </li>
                  ))}
                  {!here.length && <li aria-hidden="true" className="h-16 rounded-xl border border-dashed border-line" />}
                </ul>
              </li>
            );
          })}
        </ol>
      </section>
      <p className="mt-1 flex items-center gap-2 text-xs text-muted"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-navy" />Dark columns: safe to teach as usable, with support data.</p>

      {!updates.length && (
        <div className="mt-6">
          <Empty title="No evaluated updates yet" file="npm run triage" icon="◔">
            Keeping an item in triage asks for its maturity label and writes a record to <code className="font-mono">records/radar/</code>. Those records land on this ladder. Aim for at most 5 a week.
          </Empty>
        </div>
      )}
    </>
  );
}

