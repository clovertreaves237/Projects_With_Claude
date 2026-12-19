// P-09 Backup and restore. One zip with everything that is yours: records, planner progress, the radar inbox, Thumbnail
// Studio projects (images, kits, templates) and this browser's saved settings. Restore shows what would change first.
// Under `npm run dev` it reads and writes the files (scripts/lib/backup-api.mjs); the static build can only back up
// and restore what this browser holds.
import { useState } from 'react';
import { PageHeader, Panel, Stat } from '../components/ui.jsx';
import { toast } from '../components/Toaster.jsx';
import { useWritable } from '../lib/api.js';
import { zip, unzip } from '../lib/zip.js';

const BROWSER = 'browser-settings.json';
const TEXT = /\.(md|json|ya?ml|txt)$/i;
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const kb = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function browserSettings() {
  const out = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith('clovert.')) out[k] = localStorage.getItem(k); } } catch { /* storage blocked */ }
  return out;
}

export default function Data({ reload }) {
  const writable = useWritable();
  const [busy, setBusy] = useState(null);
  const [plan, setPlan] = useState(null); // { name, files, settings, summary }

  const download = async () => {
    setBusy('Collecting your data…');
    try {
      const files = [];
      if (writable) {
        const j = await (await fetch('./api/backup', { cache: 'no-store' })).json();
        if (!j.ok) throw new Error(j.error ?? 'The backup failed');
        for (const f of j.files) files.push({ name: f.path, data: f.encoding === 'utf8' ? f.data : new Blob([fromB64(f.data)]) });
      }
      const settings = browserSettings();
      files.push({ name: BROWSER, data: JSON.stringify({ format: 'clovert-browser-settings', saved: new Date().toISOString(), settings }, null, 2) });
      files.push({ name: 'README.txt', data: `Clovert Dev Radar backup, ${new Date().toISOString()}.\nRestore it from the app: Backup & restore → Restore from a backup.\nThe folders match the project: records/, progress/, radar/, studio/. ${BROWSER} holds this browser's settings.\n` });
      const blob = await zip(files);
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `clovert-backup-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      toast(`Backup downloaded: ${files.length - 2} file${files.length === 3 ? '' : 's'} and your browser settings (${kb(blob.size)}).`);
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(null); }
  };

  const choose = async (file) => {
    setBusy('Reading the backup…'); setPlan(null);
    try {
      const entries = await unzip(await file.arrayBuffer());
      const dec = new TextDecoder();
      const settingsEntry = entries.find((e) => e.name === BROWSER);
      const settings = settingsEntry ? JSON.parse(dec.decode(settingsEntry.bytes)).settings ?? {} : {};
      const files = entries.filter((e) => e.name !== BROWSER && e.name !== 'README.txt').map((e) => (TEXT.test(e.name) ? { path: e.name, encoding: 'utf8', data: dec.decode(e.bytes) } : { path: e.name, encoding: 'base64', data: b64(e.bytes) }));
      let summary = null;
      if (writable && files.length) {
        const r = await (await fetch('./api/restore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ files, dryRun: true }) })).json();
        if (!r.ok) throw new Error(r.error ?? 'The backup could not be checked');
        summary = r.summary;
      }
      setPlan({ name: file.name, files, settings, summary });
    } catch (e) { toast(`Not a usable backup: ${e.message}`, 'error'); } finally { setBusy(null); }
  };

  const restore = async () => {
    setBusy('Restoring…');
    try {
      if (writable && plan.files.length) {
        const r = await (await fetch('./api/restore', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ files: plan.files, dryRun: false }) })).json();
        if (!r.ok) throw new Error(r.error ?? 'The restore failed');
      }
      try { for (const [k, v] of Object.entries(plan.settings)) if (k.startsWith('clovert.')) localStorage.setItem(k, v); } catch { /* storage blocked */ }
      toast('Restored. The page reloads with your data.');
      setPlan(null); reload?.(); setTimeout(() => location.reload(), 800);
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(null); }
  };

  const s = plan?.summary;
  return (
    <>
      <PageHeader eyebrow="Review · Your data" title="Backup and restore">
        Everything that is yours in one file, and the way back from it. Keep a backup before big changes, or to move to another computer.
      </PageHeader>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Download a backup">
          <p className="text-sm text-muted">{writable ? 'One zip: every record (records/), planner progress and timers (progress/plan.json), the radar inbox, every Thumbnail Studio project with its images, kits and templates, and this browser\'s settings.' : 'This is the static build: it can only back up what this browser holds (planner progress, settings). Run npm run dev to include your records and Studio projects.'}</p>
          <button type="button" onClick={download} disabled={!!busy || writable === null} className="mt-4 rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-paper hover:bg-navy-900 disabled:opacity-50">{busy?.startsWith('Collecting') ? busy : 'Download my data'}</button>
          <p className="mt-3 text-xs text-faint">Git also keeps your history when you commit; a backup covers what is not committed yet and this browser's settings.</p>
        </Panel>
        <Panel title="Restore from a backup">
          <p className="text-sm text-muted">Choose a backup zip. Nothing changes until you have seen what it would do and confirmed.</p>
          <label className="mt-4 inline-flex cursor-pointer items-center rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink shadow-card hover:bg-navy-50">
            Choose a backup…<input type="file" accept=".zip,application/zip" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) choose(f); }} />
          </label>
          {plan && (
            <div className="mt-4 rounded-xl border border-electric bg-electric-50 p-4" role="status">
              <p className="text-sm font-semibold text-ink">{plan.name}</p>
              {s ? (
                <div className="mt-3 flex flex-wrap gap-6">
                  <Stat n={s.changed} k="Would change" tone={s.changed ? 'critical' : 'ink'} /><Stat n={s.new} k="New" /><Stat n={s.same} k="Already the same" /><Stat n={Object.keys(plan.settings).length} k="Browser settings" />
                </div>
              ) : <p className="mt-2 text-sm text-muted">{plan.files.length ? `${plan.files.length} files (restoring files needs npm run dev); ` : ''}{Object.keys(plan.settings).length} browser settings.</p>}
              {s?.refused.length > 0 && <p className="mt-2 text-xs text-critical">{s.refused.length} file{s.refused.length === 1 ? '' : 's'} outside your data folders will be skipped.</p>}
              <p className="mt-3 text-xs text-muted">Files that would change are replaced by the backup's version. Files not in the backup are left alone.</p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={restore} disabled={!!busy} className="rounded-xl bg-critical px-4 py-2 text-sm font-semibold text-paper hover:opacity-90 disabled:opacity-50">{busy === 'Restoring…' ? busy : 'Restore now'}</button>
                <button type="button" onClick={() => setPlan(null)} className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink">Cancel</button>
              </div>
            </div>
          )}
          {busy === 'Reading the backup…' && <p className="mt-3 text-sm text-muted" aria-live="polite">{busy}</p>}
        </Panel>
      </div>
    </>
  );
}
