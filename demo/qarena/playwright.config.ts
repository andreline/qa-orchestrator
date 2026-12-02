import { defineConfig, devices } from '@playwright/test';

// QARENA is declared as an authorized environment in .qa-orchestrator/config.json.
const BASE_URL = process.env.BASE_URL ?? 'https://qarenaqa.vercel.app';

export default defineConfig({
  testDir: './tests',
  timeout: 45_000,
  retries: 0, // a retry would hide intermittent behaviour; failures go to triage instead
  workers: 4,
  // JSON output path per run: PLAYWRIGHT_JSON_OUTPUT_NAME=test-results/<run>.json
  reporter: [['list'], ['json']],
  use: {
    baseURL: BASE_URL,
    screenshot: 'on', // every test produces a screenshot: evidence for passed AND failed results
    trace: 'off', // traces are heavy and not needed as published evidence (kept local when debugging)
    video: 'off',
    locale: 'pt-BR',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // absence claims (logout, direct URL, cache) also run on other engines
    { name: 'firefox', grep: /@matrix/, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', grep: /@matrix/, use: { ...devices['Desktop Safari'] } },
  ],
});
