import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Every build gets its own id, so phones notice each update without anyone editing a version number.
const build = new Date().toISOString();
const apk = JSON.parse(readFileSync('./tools/apk-version.json', 'utf8'));

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(build) },
  plugins: [react(), {
    name: 'version-json',
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build, apk }) }); },
  }],
  server: { port: 5173, host: true },
});
