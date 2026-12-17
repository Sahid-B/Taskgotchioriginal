import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e', testMatch: 'live.spec.ts', workers: 1, retries: 0, timeout: 60000,
  expect: { timeout: 12000 },
  outputDir: '../.local/live-e2e-artifacts',
  reporter: [['list'], ['json', { outputFile: '../.local/live-e2e-results.json' }]],
  // No guardar trazas/HAR: pueden incluir el header Authorization.
  use: { baseURL: 'http://127.0.0.1:5173', channel: 'msedge', headless: true, trace: 'off', screenshot: 'only-on-failure' },
});
