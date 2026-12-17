import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e', testMatch: 'postgres-natural.spec.ts', workers: 1, retries: 0,
  timeout: 200000, expect: { timeout: 15000 },
  outputDir: '../.local/pg-natural-artifacts',
  reporter: [['list'], ['json', { outputFile: '../.local/pg-natural-results.json' }]],
  use: { baseURL: 'http://127.0.0.1:5174', channel: 'msedge', headless: true,
    trace: 'off', screenshot: 'only-on-failure' },
});
