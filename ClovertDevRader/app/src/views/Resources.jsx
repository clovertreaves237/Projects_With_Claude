import { useMemo, useState } from 'react';
import { PageHeader, Badge, Chips, Search, Select, Empty, ExtLink, Stat } from '../components/ui.jsx';
import { matches } from '../lib/search.js';
import SiteIcon from '../components/SiteIcon.jsx';
import { fmtDate, host } from '../lib/format.js';

// Study resource library (WS-01 #5). Every link carries a verification date (RL-08); paid ones say why (CO-03).
export default function Resources({ records }) {
  const all = records.resource ?? [];
  const topics = records.topic ?? [];
  const [role, setRole] = useState('all');
  const [topic, setTopic] = useState('all');
  const [q, setQ] = useState('');
  const [official, setOfficial] = useState(false);
  const [kind, setKind] = useState('all');
  const kinds = ['all', ...records.values.resource_kind.filter((k) => all.some((r) => (r.kind ?? 'docs') === k))];

  const list = useMemo(() => all.filter((r) =>
    (role === 'all' || r.role === role) &&
    (kind === 'all' || (r.kind ?? 'docs') === kind) &&
    (topic === 'all' || (r.topics ?? []).includes(topic)) &&
    (!official || r.official) &&
    matches(`${r.name} ${r.subject} ${r.study_what} ${r.url} ${(r.topics ?? []).join(' ')}`, q)
  ).sort((a, b) => ['primary', 'supplementary', 'tool'].indexOf(a.role) - ['primary', 'supplementary', 'tool'].indexOf(b.role)), [all, role, topic, q, official, kind]);

  const counts = Object.fromEntries(['all', 'primary', 'supplementary', 'tool'].map((r) => [r, r === 'all' ? all.length : all.filter((x) => x.role === r).length]));
  const unverified = all.filter((r) => r.verified === 'unverified').length;
  const free = all.filter((r) => r.cost === 'free').length;

  return (
    <>
      <PageHeader eyebrow="Learn · Section 05" title="Resource library"
        aside={<>
          <Stat n={all.filter((r) => r.official).length} k="Official" />
          <Stat n={`${free}/${all.length}`} k="Free" />
          <Stat n={unverified} k="Unverified" tone={unverified ? 'critical' : 'ink'} />
        </>}>
        One primary resource per topic, a few supplementary ones, and tools. Official documentation comes first; every link was checked on the date shown.
      </PageHeader>

      <div className="mb-3"><Chips labelText="Kind" options={kinds} value={kind} onChange={setKind} render={(k) => (k === 'all' ? 'All kinds' : k === 'docs' ? 'Docs' : k[0].toUpperCase() + k.slice(1) + 's')} counts={Object.fromEntries(kinds.map((k) => [k, k === 'all' ? all.length : all.filter((r) => (r.kind ?? 'docs') === k).length]))} /></div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Chips labelText="Role" options={['all', 'primary', 'supplementary', 'tool']} value={role} onChange={setRole} counts={counts} />
        <Select value={topic} onChange={setTopic} labelText="Topic">
          <option value="all">All topics</option>
          {records.values.domain.map((d) => <optgroup key={d} label={`${d} · ${records.values.domain_names[d]}`}>{topics.filter((t) => t.domain === d).map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</optgroup>)}
        </Select>
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={official} onChange={(e) => setOfficial(e.target.checked)} className="h-4 w-4 accent-navy" /> Official only
        </label>
        <Search value={q} onChange={setQ} placeholder="Search name, subject, topic or site" labelText="Search resources" count={list.length} />
      </div>

      {list.length ? (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((r) => (
            <li key={r.slug} className={`cv-auto flex flex-col rounded-2xl border bg-white p-5 shadow-card ${r.role === 'primary' ? 'border-electric/70' : 'border-line'}`}>
              <div className="flex items-start justify-between gap-3">
                <p className="label-mono flex min-w-0 items-center gap-2 text-faint"><SiteIcon url={r.url} /><span className="truncate" title={host(r.url)}>{host(r.url)}</span></p>
                <span className="shrink-0 whitespace-nowrap font-mono text-[0.6875rem] text-faint" title={`Pitched at level ${r.level}`}>{r.kind ?? 'docs'} · L{r.level}</span>
              </div>
              <h2 className="mt-1.5 font-display text-lg font-[650] leading-snug"><ExtLink href={r.url} className="text-ink! no-underline! hover:text-navy!">{r.name}</ExtLink></h2>
              <p className="mt-1 text-sm text-muted">{r.subject}</p>
              <p className="mt-3 text-sm"><span className="label-mono mr-1 text-navy">Study</span>{r.study_what}</p>
              <p className="mt-2 text-[0.8125rem] italic text-muted">{r.why}</p>
              <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                <Badge tone={r.role === 'primary' ? 'electric' : 'muted'}>{r.role}</Badge>
                {r.official && <Badge tone="navy">official</Badge>}
                <Badge tone={r.cost === 'free' ? 'ok' : 'electric'}>{r.cost}</Badge>
                {r.has_exercises && <Badge>exercises</Badge>}
                <Badge tone={r.verified === 'unverified' ? 'critical' : 'muted'}>{r.verified === 'unverified' ? 'unverified' : `checked ${fmtDate(r.verified, { day: 'numeric', month: 'short' })}`}</Badge>
              </div>
              {(r.topics ?? []).length > 0 && (
                <p className="mt-3 border-t border-line pt-3 text-xs text-muted">
                  For {(r.topics ?? []).map((s, i) => <span key={s}>{i ? ', ' : ''}<a href={`#/topics/${s}`} className="text-navy hover:underline">{topics.find((t) => t.slug === s)?.name ?? s}</a></span>)}
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : <Empty title="No resources match">Clear a filter, or add a resource from <code className="font-mono">_templates/resource.md</code> with a <code className="font-mono">verified</code> date.</Empty>}
    </>
  );
}

