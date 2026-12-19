import { useState } from 'react';
import { PageHeader, Badge, CountTabs, ExtLink, Empty, Field, Stat } from '../components/ui.jsx';
import Modal from '../components/Modal.jsx';
import CreatorAvatar from '../components/CreatorAvatar.jsx';
import { label } from '../lib/format.js';

// Creator & educator directory (WS-01 #6). Primary creators teach you; commentators keep you current (CD-06).
// Cards: avatar, name, expertise, role, and every link. The rest (what to learn, level, cadence, domains)
// is in the detail panel the card opens.
export default function Creators({ records }) {
  const V = records.values;
  const all = records.creator ?? [];
  const [role, setRole] = useState('all');
  const [dom, setDom] = useState('all');
  const [open, setOpen] = useState(null);
  const list = all.filter((c) => (role === 'all' || c.role === role) && (dom === 'all' || (c.domains ?? []).includes(dom))).sort((a, b) => (a.role === 'primary' ? -1 : 1) - (b.role === 'primary' ? -1 : 1));
  const counts = { all: all.length, primary: all.filter((c) => c.role === 'primary').length, commentator: all.filter((c) => c.role === 'commentator').length };
  const c = open && all.find((x) => x.slug === open);
  const links = (x) => [[x.link, 'Channel / site'], ...(x.best_material && x.best_material !== x.link ? [[x.best_material, 'Best material']] : [])];

  return (
    <>
      <PageHeader eyebrow="Learn · Section 06" title="Creators"
        aside={<><Stat n={all.length} k="Creators" /><Stat n={counts.primary} k="Primary" /><Stat n={counts.commentator} k="Commentators" /></>}>
        People worth learning from, and what to take from each. Primary creators are study material. Commentators are for staying current, and their claims are checked against official sources before you repeat them.
      </PageHeader>
      <div className="mb-6 flex flex-wrap items-end gap-x-8 gap-y-4">
        <CountTabs labelText="Role" options={['all', 'primary', 'commentator']} value={role} onChange={setRole} counts={counts} render={(o) => (o === 'all' ? 'All' : `${o[0].toUpperCase()}${o.slice(1)}`)} />
        <CountTabs labelText="Domain" options={['all', ...V.domain]} value={dom} onChange={setDom} render={(d) => (d === 'all' ? 'All' : <span title={V.domain_names[d]}>{d}</span>)}
          counts={Object.fromEntries([['all', all.length], ...V.domain.map((d) => [d, all.filter((x) => (x.domains ?? []).includes(d)).length])])} />
      </div>

      {list.length ? (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((x) => (
            <li key={x.slug} className="card-click group relative flex flex-col rounded-2xl border border-line bg-white p-5 shadow-card">
              <div className="flex items-center gap-4">
                <CreatorAvatar c={x} />
                <div className="min-w-0">
                  <h2 className="font-display text-card font-[650] leading-tight">
                    {/* The whole card opens the details; the links below sit above this button. */}
                    <button type="button" onClick={() => setOpen(x.slug)} aria-haspopup="dialog" className="text-left after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-electric">{x.name}<span className="sr-only">. Open details.</span></button>
                  </h2>
                  <p className="mt-0.5 line-clamp-2 text-small text-muted">{x.expertise}</p>
                </div>
              </div>
              <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                <span className="flex min-w-0 gap-1.5"><Badge tone={x.role === 'primary' ? 'electric' : 'muted'}>{x.role}</Badge></span>
                <span className="relative z-10 flex flex-wrap justify-end gap-x-3 gap-y-1 text-sm">
                  {links(x).map(([href, t]) => <ExtLink key={t} href={href}>{t}</ExtLink>)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty title="No creators match">Nothing matches this role and domain. <button type="button" onClick={() => { setRole('all'); setDom('all'); }} className="font-semibold text-navy underline underline-offset-2">Show every creator</button>. Creators are files in <code className="font-mono">records/creators/</code>.</Empty>}

      {c && (
        <Modal side eyebrow={`${c.role === 'primary' ? 'Primary creator · study material' : 'Commentator · for staying current'}`} title={c.name} onClose={() => setOpen(null)}
          footer={<span className="flex flex-wrap gap-2">{links(c).map(([href, t], i) => (
            <a key={t} href={href} target="_blank" rel="noreferrer" className={`rounded-xl px-4 py-2 text-sm font-semibold ${i ? 'text-navy ring-1 ring-inset ring-line hover:bg-paper' : 'bg-navy text-paper hover:bg-navy-900'}`}>{t} ↗<span className="sr-only"> (opens in a new tab)</span></a>
          ))}</span>}>
          <div className="flex items-center gap-4"><CreatorAvatar c={c} size="h-20 w-20" text="text-2xl" /><p className="text-sm text-muted">{c.expertise}</p></div>
          <dl className="mt-5 space-y-4">
            <Field name="What to learn">{c.learn_what}</Field>
            <Field name="Level">{c.level ? label(c.level) : null}</Field>
            <Field name="Follow">{c.follow_frequency ? label(c.follow_frequency) : null}</Field>
            <Field name="Domains">{(c.domains ?? []).length ? <span className="flex flex-col gap-1">{c.domains.map((d) => <a key={d} href={`#/curriculum/${d}`} className="text-navy hover:underline">{d} · {V.domain_names[d]}</a>)}</span> : null}</Field>
            <Field name="Links">{<span className="flex flex-col gap-1">{links(c).map(([href, t]) => <span key={t}><span className="text-muted">{t}: </span><ExtLink href={href}>{href}</ExtLink></span>)}</span>}</Field>
            {c.role === 'commentator' && <p className="rounded-xl bg-electric-50 p-3 text-sm">Check a commentator's claims against the official source before you repeat them.</p>}
          </dl>
        </Modal>
      )}
    </>
  );
}
