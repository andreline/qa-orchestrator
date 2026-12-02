// Minimal Playwright setup that produces what QA Orchestrator needs:
// a JSON report for `qa import playwright` and a screenshot for every test (evidence).
import { defineConfig, devices } from '@playwright/test';

if (!process.env.BASE_URL) throw new Error('Set BASE_URL to an environment declared as allowed in .qa-orchestrator/config.json');

export default defineConfig({
  testDir: './tests',
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: {
    baseURL: process.env.BASE_URL,
    screenshot: 'on',
    trace: 'retain-on-failure', // keep traces local; do not version them as evidence
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
