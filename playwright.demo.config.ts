import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests for the browser-only demo that ships to GitHub Pages.
 * No API server runs: the demo is built in `demo` mode and previewed under
 * /second-spin/ (the project Pages path), with all data kept in the visitor's
 * localStorage. Port 5184 is separate from the full-stack e2e suite.
 */
const WEB_PORT = 5184;
const origin = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: './e2e-demo',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: origin,
    channel: 'chrome',
    headless: true,
    viewport: { width: 1360, height: 900 },
    // Reduced motion keeps the 3D scene on its on-demand render loop.
    reducedMotion: 'reduce',
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    // Build the static demo and serve the real artifact with `vite preview`,
    // exactly as GitHub Pages receives it (base path /second-spin/ included).
    command: `npx vite build --mode demo --logLevel warn && npx vite preview --mode demo --port ${WEB_PORT} --strictPort`,
    url: `${origin}/second-spin/`,
    reuseExistingServer: false,
    timeout: 90_000,
  },
});
