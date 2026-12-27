import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests boot their own API + Vite dev server on dedicated ports
 * (5173 / 8787 are often busy with a running `npm run dev`). The API runs
 * against an in-memory, freshly seeded database so every run starts from the
 * same state.
 */
const WEB_PORT = 5183;
const API_PORT = 8799;
const baseURL = `http://localhost:${WEB_PORT}`;
const apiTarget = `http://localhost:${API_PORT}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL,
    channel: 'chrome',
    headless: true,
    viewport: { width: 1360, height: 900 },
    // Reduced motion keeps the 3D scenes on an on-demand render loop, which
    // keeps the suite fast and deterministic on software-rendered machines.
    reducedMotion: 'reduce',
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'npx tsx server/index.ts',
      url: `http://localhost:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: String(API_PORT),
        DATABASE_PATH: ':memory:',
        UPLOAD_DIR: '.tmp-e2e-uploads',
      },
    },
    {
      // --bypass-lock lets the suite run even while `npm run dev` is open in another terminal.
      command: `npx vite --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: baseURL,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { SECOND_SPIN_API: apiTarget },
    },
  ],
});
