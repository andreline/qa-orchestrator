# Changelog

## 0.2.0 (unreleased)

- Severity and priority recorded separately for every defect, each with its own justification.
- New finding kind `risk` and automatic security grading: question / identified risk / proven vulnerability.
- Reports in English or Brazilian Portuguese (`project.language` or `qa report --lang`), same numbers in both.
- Prompt-injection protection: source scanning at intake, PostToolUse warning hook, guard still blocks actions.
- Scenario status across configurations = worst of the latest result per browser/device.
- New audit check `absence-claims`: negative/security requirements "verified" by one path or one configuration.
- Unreachable services are recorded as `blocked`; malformed reports give clear errors.
- Standards and skills: absence-claim matrix, OWASP identity checks, blind evaluation, untrusted content.
- Demo: QARENA round 2 (Login, session and identity) and a new run covering Registration, Cart, Coupon/Checkout, Orders and Admin.
- Demo evidence without traces/videos; only screenshots and logs are versioned.
- Evidence report (`evidencias.html`): expandable card per scenario with expected vs. actual, executions, screenshots or HTTP calls and linked findings; `qa report --bundle`.
- Automation and documentation coverage: importers link automated tests; `scenario doc` links test-case documentation; counts and badges in every report.
- Evidence archiving keeps every screenshot with its scenario by default; `evidence restore` brings archived files back (hash verified).
- API runner: `statusClass`, `bodyNotContains`, variables resolved from the environment.
- Back-end demo against the public Restful Booker practice API.

## 0.1.0 (unreleased)

- Plugin manifest and self-hosted marketplace; 14 skills, 7 agents, 4 hooks.
- `qa` CLI: persistent, resumable runs; idempotent upserts; evidence policy with SHA-256; file lock.
- Integrations: Playwright JSON import, JUnit import, declarative API runner, GitHub Issues source
  (read-only), issue drafts.
- Reports: HTML dashboard, Markdown and `metrics.json` from a single metrics module; computed verdict and
  recommendations.
- Independent audit (`qa audit`) and pre-publication audit (`audit/prepublish-audit.mjs`).
- Demos: QARENA Login lab (real run, 2026-12-01) and a fictitious Orders API.
- 129 automated tests.
