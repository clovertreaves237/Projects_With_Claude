// S-3 Attention heatmap: where eyes are likely to land first, estimated on the device with the spectral-residual
// saliency method (Hou & Zhang, CVPR 2007): the parts of an image that are "unexpected" in its frequency spectrum
// stand out. It is a fast, well-known estimate, not eye tracking; the UI and the evaluator say so.
// The image is analysed at 64×64 (the method works at low resolution by design), then smoothed and normalised.
import { drawDoc, inkBounds, bounds, facesInDoc } from './render.js';

const N = 64;

// In-place iterative radix-2 FFT on (re, im) of length n (a power of two). inverse → conjugate transform.
function fft(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len; const wr = Math.cos(ang); const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1; let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k; const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci; const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
function fft2(re, im, inverse) {
  const r = new Float64Array(N); const i = new Float64Array(N);
  for (let y = 0; y < N; y++) { for (let x = 0; x < N; x++) { r[x] = re[y * N + x]; i[x] = im[y * N + x]; } fft(r, i, inverse); for (let x = 0; x < N; x++) { re[y * N + x] = r[x]; im[y * N + x] = i[x]; } }
  for (let x = 0; x < N; x++) { for (let y = 0; y < N; y++) { r[y] = re[y * N + x]; i[y] = im[y * N + x]; } fft(r, i, inverse); for (let y = 0; y < N; y++) { re[y * N + x] = r[y]; im[y * N + x] = i[y]; } }
}
function blur(src, radius, wrap = false) {
  // Separable box blur, applied three times ≈ Gaussian.
  let a = Float64Array.from(src); const b = new Float64Array(a.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; let c = 0; for (let k = -radius; k <= radius; k++) { let xx = x + k; if (wrap) xx = (xx + N) % N; else if (xx < 0 || xx >= N) continue; s += a[y * N + xx]; c++; } b[y * N + x] = s / c; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; let c = 0; for (let k = -radius; k <= radius; k++) { let yy = y + k; if (wrap) yy = (yy + N) % N; else if (yy < 0 || yy >= N) continue; s += b[yy * N + x]; c++; } a[y * N + x] = s / c; }
  }
  return a;
}

// → Float64Array(64×64) in 0–1 (1 = most salient), for a canvas of any size.
export function saliencyOf(canvas) {
  const c = document.createElement('canvas'); c.width = N; c.height = N;
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(canvas, 0, 0, N, N);
  const px = ctx.getImageData(0, 0, N, N).data;
  const re = new Float64Array(N * N); const im = new Float64Array(N * N);
  for (let i = 0; i < N * N; i++) re[i] = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255;
  fft2(re, im, false);
  const logA = new Float64Array(N * N); const ph = new Float64Array(N * N);
  for (let i = 0; i < N * N; i++) { logA[i] = Math.log(Math.hypot(re[i], im[i]) + 1e-9); ph[i] = Math.atan2(im[i], re[i]); }
  // Spectral residual: log amplitude minus its local average (a 3×3 box on the spectrum).
  const avg = new Float64Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += logA[((y + dy + N) % N) * N + ((x + dx + N) % N)]; avg[y * N + x] = s / 9; }
  for (let i = 0; i < N * N; i++) { const m = Math.exp(logA[i] - avg[i]); re[i] = m * Math.cos(ph[i]); im[i] = m * Math.sin(ph[i]); }
  fft2(re, im, true);
  let sal = new Float64Array(N * N);
  for (let i = 0; i < N * N; i++) sal[i] = re[i] * re[i] + im[i] * im[i];
  sal = blur(sal, 2);
  let max = 0; for (const v of sal) if (v > max) max = v;
  for (let i = 0; i < N * N; i++) sal[i] = max ? sal[i] / max : 0;
  return sal;
}

export function docSaliency(doc, images) {
  const c = drawDoc(document.createElement('canvas'), doc, images, { scale: 256 / doc.w });
  return saliencyOf(c);
}

// Heat overlay (brand colours: navy → electric → signal red), transparent where attention is low.
export function heatCanvas(sal, w, h) {
  const c = document.createElement('canvas'); c.width = N; c.height = N;
  const ctx = c.getContext('2d'); const img = ctx.createImageData(N, N);
  const stops = [[30, 58, 138], [251, 191, 36], [248, 113, 113]];
  for (let i = 0; i < N * N; i++) {
    const v = sal[i]; const t = Math.min(1, v * 1.15); const k = t < 0.5 ? t * 2 : (t - 0.5) * 2; const [a, b] = t < 0.5 ? [stops[0], stops[1]] : [stops[1], stops[2]];
    img.data[i * 4] = a[0] + (b[0] - a[0]) * k; img.data[i * 4 + 1] = a[1] + (b[1] - a[1]) * k; img.data[i * 4 + 2] = a[2] + (b[2] - a[2]) * k;
    img.data[i * 4 + 3] = Math.round(Math.max(0, v - 0.08) ** 0.85 * 215);
  }
  ctx.putImageData(img, 0, 0);
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(c, 0, 0, w, h);
  return out;
}

// Share of the strongest 10 % of attention that falls on what matters (headline, faces, main subject, number).
export function attentionOnKey(doc, sal, assets) {
  const keys = [];
  for (const l of doc.layers) {
    if (l.visible === false) continue;
    if (l.kind === 'text' && ['headline', 'number'].includes(l.role)) keys.push(inkBounds(l));
    if (l.kind === 'image' && l.role === 'subject') keys.push(bounds(l));
  }
  for (const f of facesInDoc(doc, assets)) keys.push(f.box);
  if (!keys.length) return null;
  const sorted = [...sal].sort((a, b) => b - a); const cut = sorted[Math.floor(sorted.length * 0.1)];
  let top = 0; let hit = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = sal[y * N + x]; if (v < cut) continue;
    top += v; const px = ((x + 0.5) / N) * doc.w; const py = ((y + 0.5) / N) * doc.h;
    if (keys.some((k) => px >= k.x && px <= k.x + k.w && py >= k.y && py <= k.y + k.h)) hit += v;
  }
  return top ? hit / top : 0;
}
