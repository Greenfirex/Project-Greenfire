import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import mapSaver from './vite.mapSaver.js';
import wiki from './tools/wiki/vitePlugin.mjs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  base: './',
  plugins: [mapSaver(), wiki()],
  define: {
    __GAME_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
  },
  server: {
    port: 5174,
    open: false,
  },
});
