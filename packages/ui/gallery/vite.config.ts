import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { themeBootScript } from '../src/theme/boot.ts';

const themeBoot: Plugin = {
  name: 'mdt-theme-boot',
  transformIndexHtml: () => [{ tag: 'script', children: themeBootScript, injectTo: 'head-prepend' }],
};

// The gallery is a development tool. It is built only to verify the library and is never deployed.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react(), tailwindcss(), themeBoot],
  server: { port: 5180, strictPort: true },
  build: { outDir: '../dist/gallery', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
});
