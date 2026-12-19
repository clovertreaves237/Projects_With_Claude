// AI upscaling on the device: UpscalerJS 1.0 (MIT) with the ESRGAN-slim ×2 and ×4 models (MIT), on TensorFlow.js.
// The models are served from the app (app/public/upscaler/, copied from node_modules by scripts/studio-assets.mjs),
// so images never leave the device and nothing is fetched from a CDN. Loaded only when an upscale runs
// (TensorFlow.js ~1.5 MB of script plus a ~0.9 MB model).

const MAX = 2560; // images are kept at most 2560 px on the long side
const cache = {};

// The largest factor (4 or 2) that keeps the result within MAX, or 0 when the image is already large enough.
export function bestFactor(w, h, want = 4) {
  const long = Math.max(w, h);
  if (want >= 4 && long * 4 <= MAX) return 4;
  if (long * 2 <= MAX) return 2;
  return 0;
}

async function upscaler(factor) {
  cache[factor] ??= (async () => {
    const [{ default: Upscaler }, model] = await Promise.all([
      import('upscaler'),
      factor === 4 ? import('@upscalerjs/esrgan-slim/4x') : import('@upscalerjs/esrgan-slim/2x'),
    ]);
    const path = new URL(`./upscaler/x${factor}/model.json`, document.baseURI).href;
    return new Upscaler({ model: { ...model.default, path } });
  })();
  cache[factor].catch(() => { delete cache[factor]; });
  return cache[factor];
}

// → { src (PNG data URL), w, h, factor }. onProgress(0–1) reports the patches done.
export async function upscaleImage(img, factor = 2, onProgress) {
  const f = bestFactor(img.naturalWidth, img.naturalHeight, factor);
  if (!f) throw new Error(`This image is already ${Math.max(img.naturalWidth, img.naturalHeight)} px on its long side; upscaling would pass the 2560 px limit.`);
  const u = await upscaler(f);
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  c.getContext('2d').drawImage(img, 0, 0);
  // Does the source have transparency (a cutout)? The model works on RGB only, so alpha is restored afterwards.
  const px = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  let alpha = false; for (let i = 3; i < px.length; i += 16) if (px[i] < 250) { alpha = true; break; }
  let src = await u.upscale(c, { patchSize: 64, padding: 4, output: 'base64', progress: (p) => onProgress?.(p) });
  if (!String(src).startsWith('data:')) src = `data:image/png;base64,${src}`;
  const W = img.naturalWidth * f; const H = img.naturalHeight * f;
  if (alpha) {
    const up = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('Upscaled image did not decode')); i.src = src; });
    const o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d');
    x.drawImage(up, 0, 0, W, H);
    x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, W, H); // the original's alpha, scaled up smoothly
    src = o.toDataURL('image/png');
  }
  return { src, w: W, h: H, factor: f, alpha };
}
