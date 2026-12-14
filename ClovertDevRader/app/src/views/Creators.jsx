import { useState } from 'react';
import { PageHeader, Badge, Chips, ExtLink, Empty } from '../components/ui.jsx';
import { initials, label } from '../lib/format.js';
import SiteIcon from '../components/SiteIcon.jsx';

// Creator & educator directory (WS-01 #6). Primary creators teach you; commentators keep you current (CD-06).
export default function Creators({ records }) {
  const V = records.values;
  const all = records.creator ?? [];
  const [role, setRole] = useState('all');
  const [dom, setDom] = useState('all');
  const list = all.filter((c) => (role === 'all' || c.role === role) && (dom === 'all' || (c.domains ?? []).includes(dom))).sort((a, b) => (a.role === 'primary' ? -1 : 1) - (b.role === 'primary' ? -1 : 1));
  const counts = { all: all.length, primary: all.filter((c) => c.role === 'primary').length, commentator: all.filter((c) => c.role === 'commentator').length };

  return (
    <>
      <PageHeader eyebrow="Learn · Section 06" title="Creators">
        People worth learning from, and what to take from each. Primary creators are study material. Commentators are for staying current, and their claims are checked against official sources before you repeat them.
      </PageHeader>
      <div className="mb-5 space-y-3"><Chips labelText="Role" options={['all', 'primary', 'commentator']} value={role} onChange={setRole} counts={counts} />
        <Chips labelText="Domain" options={['all', ...V.domain]} value={dom} onChange={setDom} render={(d) => (d === 'all' ? 'All domains' : d)} counts={Object.fromEntries([['all', all.length], ...V.domain.map((d) => [d, all.filter((c) => (c.domains ?? []).includes(d)).length])])} /></div>

      {list.length ? (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => (
            <li key={c.slug} className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-card">
              <div className="flex items-center gap-4">
                <span aria-hidden="true" className={`relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl font-display text-xl font-[700] ${c.role === 'primary' ? 'bg-navy text-electric' : 'bg-navy-50 text-navy'}`}>{initials(c.name)}<SiteIcon url={c.link} size={14} badge /></span>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-[650] leading-tight">{c.name}</h2>
                  <p className="mt-0.5 text-sm text-muted">{c.expertise}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed"><span className="label-mono mr-1 text-navy">Learn</span>{c.learn_what}</p>
              <div className="mt-auto pt-4">
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone={c.role === 'primary' ? 'electric' : 'muted'}>{c.role}</Badge>
                  <Badge>{label(c.follow_frequency)}</Badge>
                  {c.level && <Badge>{label(c.level)}</Badge>}
                  {(c.domains ?? []).map((d) => <Badge key={d} tone="navy" title={V.domain_names[d]}>{d}</Badge>)}
                </div>
                <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
                  <ExtLink href={c.link}>Channel / site</ExtLink>
                  {c.best_material && c.best_material !== c.link && <ExtLink href={c.best_material}>Best material</ExtLink>}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty title="No creators yet" file="_templates/creator.md">Add creators from the template, with a verified link.</Empty>}
    </>
  );
}
