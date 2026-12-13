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
  build: { outDir: 'dist', emptyOutDir: true },
});
