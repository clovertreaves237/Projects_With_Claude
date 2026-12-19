import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import recordsApi from '../scripts/lib/records-api.mjs';

// Static build: relative base so it works from GitHub Pages or a local folder.
// In dev, records-api lets the app write gap records (see scripts/lib/records-api.mjs).
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [react(), tailwindcss(), recordsApi()], // recordsApi: write gaps to records/ during `npm run dev`
  // chunkSizeWarningLimit: TensorFlow.js (~1.1 MB) is its own lazy chunk, loaded only when the Studio upscales an image.
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
  // Pre-bundled up front, so the first use of the Studio's face tools never triggers a dev-server reload.
  optimizeDeps: { include: ['@mediapipe/tasks-vision', 'upscaler', '@upscalerjs/esrgan-slim/2x', '@upscalerjs/esrgan-slim/4x', '@tensorflow/tfjs'] },
});
