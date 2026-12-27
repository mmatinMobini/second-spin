import process from 'node:process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dev server forwards API and upload requests to the Express backend.
// Override the target with SECOND_SPIN_API (the e2e suite does this to use its own port).
const apiTarget = process.env.SECOND_SPIN_API ?? 'http://localhost:8787';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': apiTarget,
      '/uploads': apiTarget,
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
