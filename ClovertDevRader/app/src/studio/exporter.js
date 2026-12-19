// Thumbnail exports: encode the edited document (never the untouched original unless asked) to PNG, JPG or WebP,
// optionally fitting a file-size limit, and bundle several files into a zip. No dependencies: the browser encodes
// the images, and the zip writer below uses the "stored" method (no compression; images are already compressed).
import { drawDoc, ensureFonts } from './render.js';

export const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

const toBlob = (canvas, type, quality) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The browser could not encode this format'))), type, quality));

// Encodes `doc` at w×h. If maxBytes is given and the format is lossy, quality steps down until it fits (min 0.5).
// Returns { blob, quality, fitted }.
export async function encode(doc, images, { format = 'jpg', quality = 0.92, w = doc.w, h = doc.h, maxBytes = null, transparent = false, only = null } = {}) {
  await ensureFonts(doc);
  const canvas = drawDoc(document.createElement('canvas'), doc, images, { scale: w / doc.w, transparent, only });
  if (canvas.width !== w || canvas.height !== h) { const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; c2.getContext('2d').drawImage(canvas, 0, 0, w, h); return encodeCanvas(c2, format, quality, maxBytes); }
  return encodeCanvas(canvas, format, quality, maxBytes);
}
async function encodeCanvas(canvas, format, quality, maxBytes) {
  const type = MIME[format];
  let q = quality;
  let blob = await toBlob(canvas, type, format === 'png' ? undefined : q);
  if (blob.type !== type) throw new Error(`This browser cannot export ${format.toUpperCase()}`);
  let fitted = false;
  while (maxBytes && blob.size > maxBytes && format !== 'png' && q > 0.5) { q = Math.round((q - 0.06) * 100) / 100; blob = await toBlob(canvas, type, q); fitted = true; }
  return { blob, quality: format === 'png' ? null : q, fitted };
}

export const blobToDataUrl = (blob) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob); });

export function saveBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// Checks that a blob is a real image of the expected size (used after every export).
export async function verifyImage(blob, w, h) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('The exported file does not open as an image')); i.src = url; });
    return img.naturalWidth === w && img.naturalHeight === h;
  } finally { URL.revokeObjectURL(url); }
}

// Zip writer: shared with the .xlsx export (lib/zip.js).
export { zip } from '../lib/zip.js';
