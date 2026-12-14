import { useState } from 'react';
import Modal from './Modal.jsx';
import { label } from './ui.jsx';
import { createAssessment, updateTopic, download } from '../lib/api.js';

// Log an assessment: a level claim backed by evidence (BR-02, KA-08). Optionally raises the topic's
// level to the claimed one (never lowers it). Also: a small editor for a topic's status and next action.
export const RUBRIC = {
  'explained-without-script': 'Explained without a script',
  'implemented-independently': 'Built it independently',
  'modified-example': 'Modified an example',
  debugged: 'Debugged it',
  'compared-alternatives': 'Compared alternatives',
  'explained-trade-offs': 'Explained trade-offs',
  'verified-result': 'Verified the result',
  'recognised-limitations': 'Named the limitations',
};
const field = 'mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-card focus:border-navy/40 focus:outline-none';
const today = () => new Date().toISOString().slice(0, 10);

export default function AssessmentDialog({ records, topic: initialTopic, writable, onClose, onDone }) {
  const V = records.values;
  const topics = records.topic ?? [];
  const [topic, setTopic] = useState(initialTopic ?? '');
  const t = topics.find((x) => x.slug === topic);
  const [level, setLevel] = useState(() => Math.min((t?.level_current ?? 0) + 1, 4) || 1);
  const [date, setDate] = useState(today());
  const [items, setItems] = useState({}); // rubric_item → { proof_link, note }
  const [note, setNote] = useState('');
  const [setLvl, setSetLvl] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const chosen = Object.entries(items);

  const toggle = (k) => setItems((x) => { const n = { ...x }; if (n[k]) delete n[k]; else n[k] = { proof_link: '', note: '' }; return n; });
  const edit = (k, f) => (e) => setItems((x) => ({ ...x, [k]: { ...x[k], [f]: e.target.value } }));

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!topic) return setError('Pick the topic.');
    if (!chosen.length) return setError('Tick at least one rubric item and show the proof: confidence alone is not evidence.');
    const bare = chosen.find(([, v]) => !v.proof_link.trim() && !v.note.trim());
    if (bare) return setError(`Add a proof link or a note for "${RUBRIC[bare[0]]}".`);
    const bad = chosen.find(([, v]) => v.proof_link.trim() && !/^https:\/\//.test(v.proof_link.trim()));
    if (bad) return setError(`The proof link for "${RUBRIC[bad[0]]}" must start with https://`);
    const payload = { topic, level_claimed: level, date, assessor_note: note, set_level: setLvl, evidence: chosen.map(([k, v]) => ({ rubric_item: k, proof_link: v.proof_link.trim(), note: v.note.trim() })) };
    if (!writable) {
      const md = ['---', 'type: assessment', `topic: ${topic}`, `level_claimed: ${level}`, `date: ${date}`, 'evidence:',
        ...payload.evidence.flatMap((x) => [`  - rubric_item: ${x.rubric_item}`, `    proof_link: ${x.proof_link ? JSON.stringify(x.proof_link) : ''}`, `    note: ${x.note ? JSON.stringify(x.note) : ''}`]),
        `assessor_note: ${note ? JSON.stringify(note) : ''}`, '---', ''].join('\n');
      download(`${topic}-l${level}-${date}.md`, md);
      return setError(`Static build: downloaded the record. Put it in records/assessments/, add its name to the topic's evidence list${setLvl ? ` and set level_current: ${level}` : ''}, then run npm run data.`);
    }
    setBusy(true);
    try {
      const r = await createAssessment(payload);
      onDone(`Assessment saved (records/assessments/${r.slug}.md)${setLvl && (!t?.level_current || level > t.level_current) ? `; ${t?.name ?? topic} is now L${level}` : ''}.`);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal eyebrow="Competency" title="Log an assessment" onClose={onClose} wide
      footer={<>
        <span className="text-xs text-faint">{writable === false ? 'Static build: the record downloads as .md.' : 'Saved to records/assessments/; the topic links to it.'}</span>
        <span className="flex gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted hover:text-ink">Cancel</button>
          <button type="submit" form="assess-form" disabled={busy} className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900 disabled:opacity-60">{busy ? 'Saving…' : 'Save assessment'}</button>
        </span>
      </>}>
      <form id="assess-form" onSubmit={submit} className="space-y-5" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <label className="block text-sm font-medium">Topic <span className="text-critical" aria-hidden="true">*</span>
            <select value={topic} onChange={(e) => { setTopic(e.target.value); const nt = topics.find((x) => x.slug === e.target.value); setLevel(Math.min((nt?.level_current ?? 0) + 1, 4) || 1); }} className={field}>
              <option value="">Choose a topic…</option>
              {V.domain.map((d) => <optgroup key={d} label={`${d} ${V.domain_names[d]}`}>{topics.filter((x) => x.domain === d).map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</optgroup>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Date<input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} className={field} /></label>
          <fieldset>
            <legend className="text-sm font-medium">Level claimed</legend>
            <div className="mt-1 flex gap-1">
              {V.level.map((l) => (
                <label key={l} title={V.level_names[l]} className={`grid h-[2.375rem] w-11 cursor-pointer place-items-center rounded-xl text-sm font-semibold ring-1 ring-inset ${level === l ? 'bg-navy text-paper ring-navy' : 'ring-line hover:ring-navy/30'}`}>
                  <input type="radio" name="level" value={l} checked={level === l} onChange={() => setLevel(l)} className="sr-only" />L{l}<span className="sr-only"> {V.level_names[l]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        {t && <p className="-mt-2 text-xs text-muted">{t.name}: currently {t.level_current ? `L${t.level_current} ${V.level_names[t.level_current]}` : 'no level yet'}, target L{t.level_target}. Claiming L{level} {V.level_names[level]}.</p>}

        <fieldset>
          <legend className="text-sm font-medium">Evidence <span className="font-normal text-muted">· tick what you can show, then give the proof</span></legend>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {V.rubric_item.map((k) => {
              const on = !!items[k];
              return (
                <div key={k} className={`rounded-xl p-3 ring-1 ring-inset transition-colors ${on ? 'bg-navy-50 ring-navy/30' : 'ring-line'}`}>
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
                    <input type="checkbox" checked={on} onChange={() => toggle(k)} className="h-4 w-4 accent-navy" />{RUBRIC[k]}
                  </label>
                  {on && (
                    <div className="mt-2 space-y-2">
                      <label className="block text-xs font-medium text-muted">Proof link<input type="url" value={items[k].proof_link} onChange={edit(k, 'proof_link')} placeholder="https:// commit, CodePen, recording" className={field} /></label>
                      <label className="block text-xs font-medium text-muted">Note<input value={items[k].note} onChange={edit(k, 'note')} placeholder="What it shows" className={field} /></label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>

        <label className="block text-sm font-medium">Assessor note <span className="font-normal text-muted">(what you'd still get wrong)</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={field} />
        </label>
        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" checked={setLvl} onChange={(e) => setSetLvl(e.target.checked)} className="h-4 w-4 accent-navy" />
          Raise the topic level to L{level} if it is lower (it is never lowered)
        </label>
        {error && <p role="alert" className="rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</p>}
      </form>
    </Modal>
  );
}

export function TopicEditDialog({ topic: t, records, writable, onClose, onDone }) {
  const [status, setStatus] = useState(t.status);
  const [next, setNext] = useState(t.next_action ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (!writable) return setError(`Static build: set status and next_action in ${t.file}, or run npm run dev to save from here.`);
    setBusy(true); setError(null);
    try { await updateTopic(t.slug, { status, next_action: next }); onDone('Topic updated.'); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <Modal eyebrow={t.name} title="Update topic" onClose={onClose}
      footer={<>
        <span className="text-xs text-faint">Levels change only by logging an assessment.</span>
        <span className="flex gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted hover:text-ink">Cancel</button>
          <button type="submit" form="topic-form" disabled={busy} className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper disabled:opacity-60">{busy ? 'Saving…' : 'Save'}</button>
        </span>
      </>}>
      <form id="topic-form" onSubmit={submit} className="space-y-4" noValidate>
        <label className="block text-sm font-medium">Status
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={field}>{records.values.status.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
        </label>
        <label className="block text-sm font-medium">Next action
          <textarea value={next} onChange={(e) => setNext(e.target.value)} rows={3} className={field} />
        </label>
        {error && <p role="alert" className="rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</p>}
      </form>
    </Modal>
  );
}
