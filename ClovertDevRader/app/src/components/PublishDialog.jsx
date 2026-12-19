import { useState } from 'react';
import Modal from './Modal.jsx';
import Thumbnail, { isVertical } from './Thumbnail.jsx';
import { Badge, label } from './ui.jsx';
import { updateVideo, yamlPatch } from '../lib/api.js';
import { fmtDate } from '../lib/format.js';
import { unlockState } from '../views/Ideas.jsx';
import { readiness } from '../lib/ready.js';

// Publish a video now, or schedule its release. The rules match the validator:
// a public video needs all five readiness checks or investigation framing (BR-03),
// and an open critical gap on its topic blocks it (BR-04).
export const READY = [['problem', 'Explain the problem'], ['concepts', 'Explain the concepts accurately'], ['demo', 'Demonstrate it'], ['verified', 'Verify the result'], ['limits', 'Name the limitations']];
const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const releaseOf = (v) => (v.scheduled_for ? new Date(v.scheduled_for) : null);

export default function PublishDialog({ video: v, records, writable, initialMode = 'publish', onClose, onDone }) {
  const topic = (records.topic ?? []).find((t) => t.slug === v.topic);
  const tomorrow = new Date(Date.now() + 86_400_000);
  const sched = releaseOf(v);
  const [mode, setMode] = useState(initialMode);
  const [visibility, setVisibility] = useState(v.visibility ?? 'public');
  const [checks, setChecks] = useState(() => Object.fromEntries(READY.map(([k]) => [k, v.readiness_checks?.[k] === true])));
  const [date, setDate] = useState(isoDay(new Date()));
  const [link, setLink] = useState(v.link ?? '');
  const [sDate, setSDate] = useState(sched ? isoDay(sched) : isoDay(tomorrow));
  const [sTime, setSTime] = useState(sched ? `${pad(sched.getHours())}:${pad(sched.getMinutes())}` : '18:00');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [yaml, setYaml] = useState(null);

  // The Ready rule (lib/ready.js), evaluated on the checks as ticked here. Private videos are exempt.
  const rule = readiness({ ...v, readiness_checks: checks }, topic, records.gap ?? []);
  const unmetRule = rule.unmet.filter((c) => c.key !== 'gaps');
  const ready = unmetRule.length === 0;
  const investigation = rule.investigation;
  const blocking = rule.blocking;
  const gateOk = visibility === 'private' || ready;
  const canPublish = gateOk && !blocking.length;
  const [unlockTone, unlockText] = unlockState(v, topic);
  const when = new Date(`${sDate}T${sTime}`);
  const days = Math.ceil((when - new Date()) / 86_400_000);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    let patch;
    if (mode === 'publish') {
      if (!canPublish) return setError(blocking.length ? 'Close the critical gap(s) first.' : 'Tick all five readiness checks, or keep the video private.');
      if (visibility === 'public' && link && !/^https:\/\//.test(link)) return setError('The link must start with https://');
      patch = { status: 'published', visibility, publish_date: date, link, readiness_checks: checks };
    } else {
      if (!(when > new Date())) return setError('Pick a date and time in the future.');
      patch = { scheduled_for: `${sDate}T${sTime}`, visibility, readiness_checks: checks, ...(['idea', 'scripting', 'recording', 'editing'].includes(v.status) ? {} : { status: 'ready' }) };
    }
    if (!writable) return setYaml(yamlPatch(patch));
    setBusy(true);
    try {
      await updateVideo(v.slug, patch);
      onDone(mode === 'publish' ? `Published: ${v.title}` : `Scheduled for ${fmtDate(when, { weekday: 'short', day: 'numeric', month: 'short' })} at ${sTime}: ${v.title}`);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const unschedule = async () => {
    if (!writable) return setYaml(yamlPatch({ scheduled_for: null }));
    setBusy(true);
    try { await updateVideo(v.slug, { scheduled_for: '' }); onDone(`Schedule removed: ${v.title}`); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const field = 'mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-card focus:border-navy/40 focus:outline-none';
  return (
    <Modal eyebrow="Release desk" title={mode === 'publish' ? 'Publish a video' : 'Schedule a release'} onClose={onClose} wide
      footer={yaml ? <button type="button" onClick={onClose} className="ml-auto rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper">Done</button> : <>
        <span className="text-xs text-faint">{writable === false ? 'Static build: you get the lines to paste into the record.' : `Saved to ${v.file}`}</span>
        <span className="flex gap-2">
          {sched && mode === 'schedule' && <button type="button" onClick={unschedule} disabled={busy} className="rounded-xl px-4 py-2 text-sm font-semibold text-critical hover:bg-critical/5">Remove schedule</button>}
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted hover:text-ink">Cancel</button>
          <button type="submit" form="publish-form" disabled={busy || (mode === 'publish' && !canPublish)}
            className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-50">
            {busy ? 'Saving…' : mode === 'publish' ? 'Publish' : sched ? 'Reschedule' : 'Schedule'}
          </button>
        </span>
      </>}>
      {yaml ? (
        <div className="space-y-3 text-sm">
          <p>This is the static build, which can't write files. Paste these lines into the frontmatter of <code className="font-mono">{v.file}</code> (replacing the same keys), then run <code className="font-mono">npm run data</code>:</p>
          <pre className="overflow-x-auto rounded-xl bg-abyss p-4 font-mono text-xs text-paper">{yaml}</pre>
          <button type="button" onClick={() => navigator.clipboard?.writeText(yaml)} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-navy ring-1 ring-inset ring-line">Copy</button>
        </div>
      ) : (
        <form id="publish-form" onSubmit={submit} className="space-y-5" noValidate>
          <div className="flex gap-4">
            <div className={`shrink-0 overflow-hidden rounded-lg ${isVertical(v) ? 'w-16' : 'w-40'}`}><Thumbnail video={v} label={false} /></div>
            <div className="min-w-0">
              <p className="label-mono text-navy">{v.series}</p>
              <p className="font-display text-lg font-[650] leading-snug">{v.title}</p>
              <p className="mt-1.5 flex flex-wrap gap-1.5"><Badge>{label(v.status)}</Badge><Badge>{v.format}</Badge><Badge tone={unlockTone} dot>{unlockText}</Badge>{sched && <Badge tone="electric">Scheduled {fmtDate(sched, { day: 'numeric', month: 'short' })}</Badge>}</p>
            </div>
          </div>

          <div role="radiogroup" aria-label="Action" className="grid grid-cols-2 gap-1 rounded-xl bg-paper p-1 ring-1 ring-inset ring-line">
            {[['publish', 'Publish now'], ['schedule', 'Schedule']].map(([k, t]) => (
              <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${mode === k ? 'bg-navy text-paper shadow-card' : 'text-muted hover:text-ink'}`}>{t}</button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {mode === 'publish' ? <>
              <label className="block text-sm font-medium">Publish date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} /></label>
              <label className="block text-sm font-medium">Link {visibility === 'public' && <span className="font-normal text-faint">(YouTube, LinkedIn…)</span>}<input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className={field} /></label>
            </> : <>
              <label className="block text-sm font-medium">Release date<input type="date" value={sDate} min={isoDay(new Date())} onChange={(e) => setSDate(e.target.value)} className={field} /></label>
              <label className="block text-sm font-medium">Time<input type="time" value={sTime} onChange={(e) => setSTime(e.target.value)} className={field} />
                <span className="mt-1 block text-xs font-normal text-muted">{days > 0 ? `In ${days} day${days === 1 ? '' : 's'}` : 'Pick a future time'}</span></label>
            </>}
          </div>

          <fieldset>
            <legend className="text-sm font-medium">Visibility</legend>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {['public', 'private'].map((s) => (
                <label key={s} className={`cursor-pointer rounded-xl px-3 py-2 text-sm ring-1 ring-inset ${visibility === s ? 'bg-navy-50 text-navy ring-navy/40' : 'ring-line'}`}>
                  <input type="radio" name="visibility" value={s} checked={visibility === s} onChange={() => setVisibility(s)} className="sr-only" />
                  <span className="font-semibold">{label(s)}</span><span className="block text-xs text-muted">{s === 'public' ? 'Goes out to your audience' : 'Practice: kept for review'}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="rounded-2xl border border-line p-4">
            <legend className="px-1 text-sm font-medium">Readiness gate</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {READY.map(([k, t]) => (
                <label key={k} className="flex cursor-pointer items-center gap-2.5 text-sm">
                  <input type="checkbox" checked={checks[k]} onChange={(e) => setChecks((c) => ({ ...c, [k]: e.target.checked }))} className="h-4 w-4 accent-navy" />{t}
                </label>
              ))}
            </div>
            <div className={`mt-3 rounded-lg px-3 py-2 text-xs ${gateOk ? 'bg-ok/8 text-ok' : 'bg-electric-50 text-ink'}`}>
              <p>{visibility === 'private' ? 'Private videos can go out at any time.'
                : ready ? (investigation ? 'Framed as an investigation: it can go out as learning in public (TP-04).' : 'Ready: the topic level is reached and all five checks pass.')
                : mode === 'schedule' ? 'You can schedule it now; it must be Ready before it is published.'
                : 'A public video must be Ready before it is published (BR-03). Still missing:'}</p>
              {visibility === 'public' && !ready && <ul className="mt-1 list-disc pl-4">{unmetRule.map((c) => <li key={c.key}>{c.text}</li>)}</ul>}
            </div>
            {blocking.length > 0 && (
              <div role="alert" className="mt-2 rounded-lg bg-critical/8 px-3 py-2 text-xs text-critical">
                <p className="font-semibold">Blocked by open critical gap{blocking.length > 1 ? 's' : ''} (BR-04):</p>
                <ul className="mt-1 list-disc pl-4">{blocking.map((g) => <li key={g.slug}>{g.missing}</li>)}</ul>
                <a href="#/gaps" className="mt-1 inline-block font-semibold underline">Open the gap register</a>
              </div>
            )}
          </fieldset>

          {error && <p role="alert" className="rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 text-sm text-critical">{error}</p>}
        </form>
      )}
    </Modal>
  );
}
