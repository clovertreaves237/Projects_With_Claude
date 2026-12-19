// On-device vision for the Thumbnail Studio, with MediaPipe Tasks Vision (Apache-2.0, approved 2026-12-18).
// Face detection (BlazeFace short range) and person segmentation (selfie segmenter). The runtime and both models are
// served from the app (app/public/mediapipe/, see scripts/studio-assets.mjs): images never leave the device and
// nothing is downloaded from a third party. Everything loads only when a tool is first used (~15 MB WASM + 0.5 MB).
//
// Coordinates returned are fractions (0–1) of the source image, so they survive resizing and re-saving.

const BASE = () => new URL('./mediapipe/', document.baseURI).href;
let filesetP; let faceP; let segP;

async function fileset() {
  filesetP ??= (async () => {
    const { FilesetResolver } = await import('@mediapipe/tasks-vision');
    return FilesetResolver.forVisionTasks(`${BASE()}wasm`);
  })();
  return filesetP;
}
async function faceDetector() {
  faceP ??= (async () => {
    const { FaceDetector } = await import('@mediapipe/tasks-vision');
    return FaceDetector.createFromOptions(await fileset(), {
      baseOptions: { modelAssetPath: `${BASE()}models/blaze_face_short_range.tflite`, delegate: 'CPU' },
      runningMode: 'IMAGE', minDetectionConfidence: 0.5,
    });
  })();
  faceP.catch(() => { faceP = null; });
  return faceP;
}
async function segmenter() {
  segP ??= (async () => {
    const { ImageSegmenter } = await import('@mediapipe/tasks-vision');
    return ImageSegmenter.createFromOptions(await fileset(), {
      baseOptions: { modelAssetPath: `${BASE()}models/selfie_segmenter.tflite`, delegate: 'CPU' },
      runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false,
    });
  })();
  segP.catch(() => { segP = null; });
  return segP;
}

// The short-range model works best on faces that fill a fair part of the frame (a creator photo, a webcam shot).
// Very large photos are scaled to 1024 px first: faster, and the model sees the face at a size it was trained on.
// Accepts an <img> or a <canvas> (video frames arrive as canvases).
function source(img, max = 1024) {
  const iw = img.naturalWidth ?? img.width; const ih = img.naturalHeight ?? img.height;
  const s = Math.min(1, max / Math.max(iw, ih));
  if (s === 1) return { el: img, w: iw, h: ih };
  const c = document.createElement('canvas'); c.width = Math.round(iw * s); c.height = Math.round(ih * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return { el: c, w: c.width, h: c.height };
}

// → [{ x, y, w, h, score }] as fractions of the image, largest first.
export async function detectFaces(img) {
  const det = await faceDetector();
  const src = source(img);
  const res = det.detect(src.el);
  return (res.detections ?? []).filter((d) => d.boundingBox).map((d) => {
    const b = d.boundingBox;
    const x = Math.max(0, b.originX / src.w); const y = Math.max(0, b.originY / src.h);
    return { x, y, w: Math.min(1 - x, b.width / src.w), h: Math.min(1 - y, b.height / src.h), score: Math.round((d.categories?.[0]?.score ?? 0) * 100) / 100 };
  }).sort((a, b) => b.w * b.h - a.w * a.h);
}

// Cuts the person out of a photo: returns { src (transparent PNG data URL), w, h, box (fractions: where the person
// is), coverage (share of the frame) }. The mask edge is softened so hair and shoulders don't look cut with scissors.
export async function cutOutPerson(img) {
  const seg = await segmenter();
  const src = source(img, 1024);
  const res = seg.segment(src.el);
  try {
    const masks = res.confidenceMasks ?? [];
    if (!masks.length) throw new Error('The segmenter returned no mask');
    // selfie_segmenter has one mask (person confidence); multi-class models put the person after the background.
    const m = masks.length > 1 ? masks[masks.length - 1] : masks[0];
    const conf = m.getAsFloat32Array(); const mw = m.width; const mh = m.height;
    // Full-resolution output (up to 2560 px, the size images are kept at).
    const W = img.naturalWidth; const H = img.naturalHeight;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, W, H); const d = data.data;
    let minX = W; let minY = H; let maxX = 0; let maxY = 0; let on = 0;
    const smooth = (v) => { const t = Math.min(1, Math.max(0, (v - 0.35) / 0.3)); return t * t * (3 - 2 * t); };
    for (let y = 0; y < H; y++) {
      const my = Math.min(mh - 1, Math.floor((y / H) * mh));
      for (let x = 0; x < W; x++) {
        const a = smooth(conf[my * mw + Math.min(mw - 1, Math.floor((x / W) * mw))]);
        const i = (y * W + x) * 4;
        d[i + 3] = Math.round(d[i + 3] * a);
        if (a > 0.5) { on++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      }
    }
    if (on < W * H * 0.01) throw new Error('No person found in this image (the cutout model is trained on people)');
    ctx.putImageData(data, 0, 0);
    return { src: c.toDataURL('image/png'), w: W, h: H, box: { x: minX / W, y: minY / H, w: (maxX - minX) / W, h: (maxY - minY) / H }, coverage: on / (W * H) };
  } finally { res.close?.(); }
}
