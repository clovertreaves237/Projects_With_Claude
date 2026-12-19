import { useMemo, useState } from 'react';
import { PageHeader, Badge, CountTabs, Search, Select, Empty, ExtLink, Stat, Field } from '../components/ui.jsx';
import Card from '../components/Card.jsx';
import Modal from '../components/Modal.jsx';
import { matches } from '../lib/search.js';
import SiteIcon from '../components/SiteIcon.jsx';
import { fmtDate, host } from '../lib/format.js';

// Study resource library (WS-01 #5). Every link carries a verification date (RL-08); paid ones say why (CO-03).
// Cards show the site, the name, the subject and two tags; everything else is in the detail panel.
const ROLES = ['all', 'primary', 'supplementary', 'tool'];
const kindName = (k) => (k === 'all' ? 'All' : k === 'docs' ? 'Docs' : `${k[0].toUpperCase()}${k.slice(1)}s`);

export default function Resources({ records }) {
  const all = records.resource ?? [];
  const topics = records.topic ?? [];
  const V = records.values;
  const [role, setRole] = useState('all');
  const [topic, setTopic] = useState('all');
  const [q, setQ] = useState('');
  const [official, setOfficial] = useState(false);
  const [kind, setKind] = useState('all');
  const [open, setOpen] = useState(null);
  const kinds = ['all', ...V.resource_kind.filter((k) => all.some((r) => (r.kind ?? 'docs') === k))];

  const list = useMemo(() => all.filter((r) =>
    (role === 'all' || r.role === role) &&
    (kind === 'all' || (r.kind ?? 'docs') === kind) &&
    (topic === 'all' || (r.topics ?? []).includes(topic)) &&
    (!official || r.official) &&
    matches(`${r.name} ${r.subject} ${r.study_what} ${r.url} ${(r.topics ?? []).join(' ')}`, q)
  ).sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role)), [all, role, topic, q, official, kind]);

  const counts = Object.fromEntries(ROLES.map((r) => [r, r === 'all' ? all.length : all.filter((x) => x.role === r).length]));
  const unverified = all.filter((r) => r.verified === 'unverified').length;
  const free = all.filter((r) => r.cost === 'free').length;
  const filtered = role !== 'all' || kind !== 'all' || topic !== 'all' || official || q;
  const reset = () => { setRole('all'); setKind('all'); setTopic('all'); setOfficial(false); setQ(''); };
  const r = open && all.find((x) => x.slug === open);

  return (
    <>
      <PageHeader eyebrow="Learn · Section 05" title="Resource library"
        aside={<>
          <Stat n={all.length} k="All links" />
          <Stat n={all.filter((x) => x.official).length} k="Official" />
          <Stat n={`${free}/${all.length}`} k="Free" />
          <Stat n={unverified} k="Unverified" tone={unverified ? 'critical' : 'ink'} />
        </>}>
        One primary resource per topic, a few supplementary ones, and tools. Official documentation comes first; every link was checked on the date shown.
      </PageHeader>

      {/* Toolbar: search first, then the filters, then what is showing. */}
      <section aria-label="Find a resource" className="mb-6 rounded-2xl border border-line bg-white p-4 shadow-card md:p-5">
        <Search value={q} onChange={setQ} placeholder="Search name, subject, topic or site" labelText="Search resources" count={list.length} />
        <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-4">
          <CountTabs labelText="Kind" options={kinds} value={kind} onChange={setKind} render={kindName}
            counts={Object.fromEntries(kinds.map((k) => [k, k === 'all' ? all.length : all.filter((x) => (x.kind ?? 'docs') === k).length]))} />
          <CountTabs labelText="Role" options={ROLES} value={role} onChange={setRole} render={(o) => (o === 'all' ? 'All' : `${o[0].toUpperCase()}${o.slice(1)}`)} counts={counts} />
          <div className="flex flex-wrap items-center gap-3">
            <Select value={topic} onChange={setTopic} labelText="Topic">
              <option value="all">All topics</option>
              {V.domain.map((d) => <optgroup key={d} label={`${d} · ${V.domain_names[d]}`}>{topics.filter((t) => t.domain === d).map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</optgroup>)}
            </Select>
            <label className="flex items-center gap-2 whitespace-nowrap text-sm text-muted">
              <input type="checkbox" checked={official} onChange={(e) => setOfficial(e.target.checked)} className="h-4 w-4 accent-navy" /> Official only
            </label>
          </div>
        </div>
        <p className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted" aria-live="polite">
          <span>Showing <b className="font-semibold text-ink">{list.length}</b> of {all.length} links</span>
          {filtered && <button type="button" onClick={reset} className="font-semibold text-navy hover:underline">Clear filters</button>}
        </p>
      </section>

      {list.length ? (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {list.map((x) => (
            <li key={x.slug} className="cv-auto-sm min-w-0">
              <Card onOpen={() => setOpen(x.slug)}
                eyebrow={<span className="flex min-w-0 items-center gap-2"><SiteIcon url={x.url} /><span className="truncate">{host(x.url)}</span></span>}
                aside={<span className="whitespace-nowrap font-mono text-[0.6875rem] text-faint" title={`${x.kind ?? 'docs'}, pitched at Level ${x.level} ${V.level_names[x.level] ?? ''}`}>{x.kind ?? 'docs'} · L{x.level}</span>}
                title={x.name} line={x.subject}
                meta={<><Badge tone={x.role === 'primary' ? 'electric' : 'muted'}>{x.role}</Badge>{x.official ? <Badge tone="navy">official</Badge> : <Badge tone={x.cost === 'free' ? 'ok' : 'electric'}>{x.cost}</Badge>}</>} />
            </li>
          ))}
        </ul>
      ) : <Empty title="No resources match">Clear a filter, or add a resource from <code className="font-mono">_templates/resource.md</code> with a <code className="font-mono">verified</code> date.</Empty>}

      {r && (
        <Modal side eyebrow={<span className="flex items-center gap-2"><SiteIcon url={r.url} />{host(r.url)}</span>} title={r.name} onClose={() => setOpen(null)}
          footer={<><span className="text-xs text-faint">{r.verified === 'unverified' ? 'Not checked yet' : `Link checked ${fmtDate(r.verified)}`}</span>
            <a href={r.url} target="_blank" rel="noreferrer" className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900">Open the resource ↗<span className="sr-only"> (opens in a new tab)</span></a></>}>
          <p className="flex flex-wrap gap-1.5">
            <Badge tone={r.role === 'primary' ? 'electric' : 'muted'}>{r.role}</Badge>
            {r.official && <Badge tone="navy">official</Badge>}
            <Badge tone={r.cost === 'free' ? 'ok' : 'electric'}>{r.cost}</Badge>
            <Badge>{r.kind ?? 'docs'}</Badge>
            {r.has_exercises && <Badge>exercises</Badge>}
            {r.verified === 'unverified' && <Badge tone="critical">unverified</Badge>}
          </p>
          <dl className="mt-5 space-y-4">
            <Field name="Subject">{r.subject}</Field>
            <Field name="What to study">{r.study_what}</Field>
            <Field name="Why this one">{r.why}</Field>
            <Field name="Pitched at">{`Level ${r.level} · ${V.level_names[r.level] ?? ''}`}</Field>
            <Field name="Used for">{(r.topics ?? []).length ? <span className="flex flex-col gap-1">{r.topics.map((s) => <a key={s} href={`#/topics/${s}`} className="text-navy hover:underline">{topics.find((t) => t.slug === s)?.name ?? s}</a>)}</span> : null}</Field>
            <Field name="Link"><ExtLink href={r.url}>{r.url}</ExtLink></Field>
          </dl>
        </Modal>
      )}
    </>
  );
}
