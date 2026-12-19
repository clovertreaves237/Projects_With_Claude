// S-4 Colour-vision previews: how a design looks with the three common colour-vision deficiencies and in greyscale.
// Simulation matrices from Machado, Oliveira & Fernandes (2009), severity 1.0, applied in linear RGB.
export const CVD = {
  protanopia: { name: 'Protanopia (no red cones)', m: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]] },
  deuteranopia: { name: 'Deuteranopia (no green cones)', m: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]] },
  tritanopia: { name: 'Tritanopia (no blue cones)', m: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]] },
  greyscale: { name: 'Greyscale', m: [[0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722], [0.2126, 0.7152, 0.0722]] },
};
const toLin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const toSrgb = (v) => { const c = Math.max(0, Math.min(1, v)); return Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255); };
const LUT = Array.from({ length: 256 }, (_, i) => toLin(i));

export function simulateRgb([r, g, b], type) {
  const m = CVD[type].m; const l = [LUT[Math.round(r)], LUT[Math.round(g)], LUT[Math.round(b)]];
  return m.map((row) => toSrgb(row[0] * l[0] + row[1] * l[1] + row[2] * l[2]));
}

// A simulated copy of a canvas.
export function simulateCanvas(src, type) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height); const d = img.data; const m = CVD[type].m;
  for (let i = 0; i < d.length; i += 4) {
    const r = LUT[d[i]]; const g = LUT[d[i + 1]]; const b = LUT[d[i + 2]];
    d[i] = toSrgb(m[0][0] * r + m[0][1] * g + m[0][2] * b); d[i + 1] = toSrgb(m[1][0] * r + m[1][1] * g + m[1][2] * b); d[i + 2] = toSrgb(m[2][0] * r + m[2][1] * g + m[2][2] * b);
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Perceptual-ish distance between two colours (redmean approximation, 0–~765).
export function colourDistance([r1, g1, b1], [r2, g2, b2]) {
  const rm = (r1 + r2) / 2; const dr = r1 - r2; const dg = g1 - g2; const db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}
