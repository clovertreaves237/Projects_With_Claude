// Model files for the Thumbnail Studio, served from the app itself so photos never leave the device and nothing is
// fetched from a third party at runtime:
//   MediaPipe (face detection, person cutout): WASM runtime copied from node_modules; two models downloaded once (committed)
//   UpscalerJS ESRGAN-slim ×2 and ×4 (AI upscaling, MIT): copied from node_modules
//   node scripts/studio-assets.mjs          copy from node_modules (runs before dev and build)
//   node scripts/studio-assets.mjs --fetch  also download the two MediaPipe models (npm run models)
// Licence: @mediapipe/tasks-vision is Apache-2.0 (node_modules/@mediapipe/tasks-vision/LICENSE); the models are
// Google's published MediaPipe models (storage.googleapis.com/mediapipe-models).
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const SRC = join(ROOT, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const OUT = join(ROOT, 'app', 'public', 'mediapipe');
const MODELS = {
  'blaze_face_short_range.tflite': 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
  'selfie_segmenter.tflite': 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite',
};

if (!existsSync(SRC)) { console.warn('mediapipe: @mediapipe/tasks-vision is not installed (npm install); Studio face and cutout tools will be unavailable.'); process.exit(0); }
mkdirSync(join(OUT, 'wasm'), { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  const from = join(SRC, f); const to = join(OUT, 'wasm', f);
  if (!existsSync(to) || statSync(to).size !== statSync(from).size) copyFileSync(from, to);
}

// UpscalerJS models (MIT): model.json + weights for ×2 and ×4.
const UP = join(ROOT, 'node_modules', '@upscalerjs', 'esrgan-slim', 'models');
if (existsSync(UP)) for (const x of ['x2', 'x4']) {
  mkdirSync(join(ROOT, 'app', 'public', 'upscaler', x), { recursive: true });
  for (const f of ['model.json', 'group1-shard1of1.bin']) {
    const from = join(UP, x, f); const to = join(ROOT, 'app', 'public', 'upscaler', x, f);
    if (existsSync(from) && (!existsSync(to) || statSync(to).size !== statSync(from).size)) copyFileSync(from, to);
  }
} else console.warn('studio-assets: @upscalerjs/esrgan-slim is not installed; upscaling will be unavailable.');

if (process.argv.includes('--fetch')) {
  mkdirSync(join(OUT, 'models'), { recursive: true });
  for (const [name, url] of Object.entries(MODELS)) {
    const r = await fetch(url);
    if (!r.ok) { console.error(`mediapipe: ${name}: HTTP ${r.status}`); process.exit(1); }
    const buf = Buffer.from(await r.arrayBuffer());
    writeFileSync(join(OUT, 'models', name), buf);
    console.log(`mediapipe: models/${name} (${(buf.length / 1024).toFixed(0)} KB)`);
  }
}
const missing = Object.keys(MODELS).filter((m) => !existsSync(join(OUT, 'models', m)));
if (missing.length) console.warn(`mediapipe: missing ${missing.join(', ')}: run npm run models`);
