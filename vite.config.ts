import { readFileSync } from 'node:fs';
import process from 'node:process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dev server forwards API and upload requests to the Express backend.
// Override the target with SECOND_SPIN_API (the e2e suite does this to use its own port).
const apiTarget = process.env.SECOND_SPIN_API ?? 'http://localhost:8787';

// package.json is the single source of truth for the app version displayed in the footer.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// `--mode demo` builds the browser-only demo for GitHub Pages: no API proxy,
// all data lives in the browser, and assets are served from the project page
// path https://<user>.github.io/second-spin/. Every other mode is the normal
// full-stack app rooted at "/".
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  return {
    base: demo ? '/second-spin/' : '/',
    plugins: [react()],
    // Surfaced in the UI as `__APP_VERSION__` (see src/vite-env.d.ts).
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    server: {
      port: 5173,
      ...(demo ? {} : { proxy: { '/api': apiTarget, '/uploads': apiTarget } }),
    },
    build: {
      target: 'es2022',
      sourcemap: false,
    },
  };
});
