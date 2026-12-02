---
name: web-testing
description: Execute web UI scenarios with Playwright against an authorized environment and record results with screenshots, logs and traces as evidence. Use in the execution phase for web scenarios, or when the user asks to run web/E2E tests and attach evidence.
---

# Web testing (Playwright)

Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`. CLI: `node "$QA_ORCH_CLI"`.

## Before running
1. `qa env check <baseUrl>` must return `allowed: true`.
2. Find the project's Playwright setup (playwright.config.*). Reuse its Page Objects, fixtures,
   `data-testid` conventions and test-data helpers. If there is no setup, ask the user before adding
   dependencies; a minimal template is in `${CLAUDE_PLUGIN_ROOT}/templates/playwright/`.
3. Make sure the config produces evidence and a machine-readable result:
   ```ts
   reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
   use: { baseURL: process.env.BASE_URL, screenshot: 'on', trace: 'retain-on-failure' }
   ```
4. Each test title carries its scenario id: `test('[SCN-004] Suspended account is refused', ...)`.
   Known bugs use `test.fail()` and assert the correct behaviour.

## Run and record
```bash
npx playwright test <files or --grep "SCN-0(04|05)"> 
node "$QA_ORCH_CLI" import playwright --report test-results/results.json
```
- The importer maps tests by `[SCN-xxx]`, stores screenshots/traces as evidence with SHA-256, and
  ignores results it already imported (safe to re-run after an interruption).
- Report `unmapped` tests and import `errors` to the orchestrator; never record them by hand as passed.
- If the environment is down or data is missing, record `blocked` with the reason:
  `result record --scenario SCN-007 --status blocked --notes "Login page returned 503"` and create an
  `environment` finding when it affected an execution.

## Exploring with a browser tool
When a scenario is manual, drive the browser only on allowed hosts, take a screenshot at the moment
of the verification, save it to a file and record it:
`result record --scenario SCN-009 --status passed --evidence evidence-tmp/scn-009.png --executor manual-browser`.

## Report back
Executed count by status, unmapped tests, failures with the first line of the error, and the scenarios
still `not_run`.
