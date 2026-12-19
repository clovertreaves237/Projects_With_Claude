// S-1 Frame grabber: pick a still from your own recorded video, on this device (the file is never uploaded).
// "Find the best frames" samples the video evenly and ranks each frame by sharpness (variance of the Laplacian)
// and by the size of the largest face (MediaPipe), so a clear, close shot of the presenter comes first.
import { useEffect, useRef, useState } from 'react';
import Modal from '../components/Modal.jsx';
import { btn } from './controls.jsx';
import { toast } from '../components/Toaster.jsx';

const SAMPLES = 24;
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t % 1) * 10)}`;

// Variance of the Laplacian on a small greyscale copy: high = sharp, low = blurred or motion-smeared.
function sharpness(ctx, w, h) {
  const d = ctx.getImageData(0, 0, w, h).data; const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  let sum = 0; let sq = 0; let n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; const v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
    sum += v; sq += v * v; n++;
  }
  const m = sum / n; return sq / n - m * m;
}

export default function FrameGrabber({ onPick, onClose, modes = [['layer', 'Add as an image'], ['background', 'Use as background']], detectFaces }) {
  const video = useRef(null);
  const preview = useRef(null);
  const [url, setUrl] = useState(null);
  const [name, setName] = useState('');
  const [dur, setDur] = useState(0);
  const [t, setT] = useState(0);
  const [cands, setCands] = useState(null);
  const [scan, setScan] = useState(null);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  // Seek and wait for the frame. 'seeked' does not fire when the time doesn't change, and decoders can stall, so a
  // timeout always resolves (the frame drawn is then simply the nearest one available).
  const seek = (time) => new Promise((resolve) => {
    const v = video.current; if (!v) return resolve();
    const target = Math.min(Math.max(0, time), Math.max(0, v.duration - 0.05));
    if (Math.abs(v.currentTime - target) < 0.001) return resolve();
    let t = 0;
    const done = () => { clearTimeout(t); v.removeEventListener('seeked', done); resolve(); };
    v.addEventListener('seeked', done); t = setTimeout(done, 4000);
    v.currentTime = target;
  });
  const draw = () => {
    const v = video.current; const c = preview.current; if (!v || !c || !v.videoWidth) return;
    c.width = 640; c.height = Math.round((640 * v.videoHeight) / v.videoWidth); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  };
  const go = async (time) => { setT(time); await seek(time); draw(); };

  const findBest = async () => {
    const v = video.current; if (!v) return;
    const out = [];
    const c = document.createElement('canvas'); c.width = 320; c.height = Math.round((320 * v.videoHeight) / v.videoWidth);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    let faceOk = !!detectFaces;
    for (let i = 0; i < SAMPLES; i++) {
      setScan(`Checking frame ${i + 1} of ${SAMPLES}…`);
      const time = ((i + 0.5) * v.duration) / SAMPLES;
      await seek(time); ctx.drawImage(v, 0, 0, c.width, c.height);
      const sharp = sharpness(ctx, c.width, c.height);
      let face = 0;
      if (faceOk) { try { const f = await detectFaces(c); face = f[0]?.h ?? 0; } catch { faceOk = false; } }
      out.push({ t: time, sharp, face, thumb: c.toDataURL('image/jpeg', 0.7) });
    }
    const maxSharp = Math.max(...out.map((o) => o.sharp), 1);
    for (const o of out) o.score = 0.55 * (o.sharp / maxSharp) + 0.45 * Math.min(o.face / 0.35, 1);
    setCands(out.sort((a, b) => b.score - a.score).slice(0, 8));
    setScan(null);
    await go(out[0].t);
  };

  const pick = async (mode) => {
    const v = video.current; if (!v?.videoWidth) return;
    const s = Math.min(1, 2560 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    onPick({ src: c.toDataURL('image/jpeg', 0.92), w: c.width, h: c.height, type: 'jpg', name: `${name.replace(/\.\w+$/, '') || 'video'} at ${fmt(t)}.jpg` }, mode);
  };

  return (
    <Modal wide title="Frame from a video" eyebrow="On this device · the video is not uploaded" onClose={onClose}
      footer={url ? <><span className="text-xs text-faint">{fmt(t)} of {fmt(dur)}</span><span className="flex flex-wrap gap-2">{modes.map(([m, label], i) => <button key={m} type="button" className={i ? btn.quiet : btn.primary} onClick={() => pick(m)}>{label}</button>)}</span></> : null}>
      {!url ? (
        <label className="grid place-items-center gap-2 rounded-2xl border-2 border-dashed border-line p-10 text-center text-sm text-muted">
          <span className="font-semibold text-ink">Choose a video file</span>
          <span>MP4 or WebM: your screen recording or a camera clip.</span>
          <input type="file" accept="video/*" className="mt-2 text-sm" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; setName(f.name); setUrl(URL.createObjectURL(f)); }} />
        </label>
      ) : (
        <div className="space-y-4">
          <video ref={video} src={url} muted playsInline preload="auto" className="hidden"
            onLoadedMetadata={(e) => { setDur(e.currentTarget.duration); go(Math.min(1, e.currentTarget.duration / 2)); }}
            onError={() => toast('This browser cannot play that video format. Try MP4 (H.264) or WebM.', 'error')} />
          <canvas ref={preview} role="img" aria-label={`Frame at ${fmt(t)}`} className="w-full rounded-xl bg-abyss" />
          <div>
            <label htmlFor="fg-t" className="label-mono text-faint">Position</label>
            <input id="fg-t" type="range" min={0} max={dur || 0} step={0.04} value={t} onChange={(e) => go(Number(e.target.value))} className="w-full accent-navy" />
            <div className="mt-1 flex flex-wrap gap-1.5">
              {[-1, -0.04, 0.04, 1].map((d) => <button key={d} type="button" className={btn.small} onClick={() => go(t + d)}>{d < 0 ? '−' : '+'}{Math.abs(d) === 1 ? '1 s' : '1 frame'}</button>)}
              <button type="button" className={`${btn.small} ml-auto`} onClick={findBest} disabled={!!scan}>{scan ?? 'Find the best frames'}</button>
            </div>
          </div>
          {cands && (
            <div>
              <p className="label-mono mb-2 text-faint">Best frames · sharp and with a large face first</p>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {cands.map((c) => (
                  <li key={c.t}>
                    <button type="button" onClick={() => go(c.t)} aria-pressed={Math.abs(c.t - t) < 0.05} className={`block w-full overflow-hidden rounded-lg border text-left ${Math.abs(c.t - t) < 0.05 ? 'border-navy ring-2 ring-electric' : 'border-line'}`}>
                      <img src={c.thumb} alt="" className="aspect-video w-full object-cover" />
                      <span className="block px-2 py-1 font-mono text-[0.625rem] text-muted">{fmt(c.t)} · {c.face ? `face ${Math.round(c.face * 100)} %` : 'no face'} · sharp {Math.round((c.sharp / Math.max(...cands.map((x) => x.sharp))) * 100)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
