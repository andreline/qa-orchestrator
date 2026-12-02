<p align="center"><img src="docs/img/logo.svg" width="64" alt=""></p>

<h1 align="center">QA Orchestrator</h1>

<p align="center"><b>AI-assisted quality engineering inside Claude Code, with evidence behind every result.</b></p>

<p align="center"><a href="README.md">Versão em português</a> · Version 0.2.0 · Status: pre-release</p>

---

QA Orchestrator is an independent plugin for [Claude Code](https://code.claude.com/docs). It turns a requirement,
an issue or a document into a **complete, auditable quality validation**: requirements analysis, risk, strategy,
scenario design, web/API execution with evidence, bug triage, an independent audit and a report, traceable end to
end and resumable where it stopped.

It shows how to apply AI to quality engineering **with governance**: the AI does the work, while the rules that
make a result credible are enforced by code.

## The problem

AI assistants write tests quickly but fail where quality matters most. They say something "works" without
running it, invent numbers, treat every failure as a bug (or none), lose track when a session ends, follow
instructions hidden in documents and pages, and run risky commands or touch environments they should not.

## How the plugin handles it

| Quality rule | How it is enforced |
|---|---|
| No scenario approved without execution and evidence | The CLI rejects `passed`/`failed` without an evidence file; the **Stop** hook prevents ending in that state |
| No invented indicators | One function computes every number; the audit recomputes and compares with the published report |
| A defect needs a proven failure | Failed execution with evidence, expected vs. actual, **severity and priority justified separately** |
| Security graded by what was demonstrated | Security question → identified risk → proven vulnerability (OWASP) |
| "Must not happen" needs more than one path | Absence requirements need a matrix of conditions; the audit warns about single-path or single-browser evidence |
| Evidence integrity | SHA-256 for every file; direct edits to state and evidence are denied |
| Authorized environments only | URLs checked against declared `environments`; blocked hosts denied |
| Human approval for side effects | `git push`, publishing, issues/PRs, deletions, external API writes and write-capable MCP tools ask first |
| Secrets and malicious instructions | `.env`, keys and session files denied; tokens in commands and prompts blocked; instructions hidden in sources flagged and treated as data |
| Resume without duplicates | Persistent local state, idempotent inserts, deduplicated imports |

## Architecture

![QA Orchestrator architecture](docs/img/architecture.svg)

## How a validation flows

![Validation flow](docs/img/flow.svg)

More: [architecture](docs/architecture.md) · [security](docs/security.md) · [integrations](docs/integrations.md) ·
[quality standards](references/quality-standards.md).

## Components

**14 skills** (`/qa-orchestrator:<skill>`): `qa-orchestrate`, `qa-setup`, `requirements-analysis`, `risk-analysis`,
`test-strategy`, `test-design`, `web-testing`, `api-testing`, `mobile-testing` (experimental), `exploratory-testing`,
`bug-triage`, `test-automation`, `quality-report`, `quality-audit`.

**7 agents:** `requirements-analyst`, `risk-analyst`, `test-designer`, `test-executor`, `automation-engineer`,
`bug-investigator`, `quality-auditor` (read-only plus audit; cannot change results).

**5 hooks:** SessionStart (resume context), UserPromptSubmit (block credentials), PreToolUse (deny/ask rules),
PostToolUse (flag injected instructions), Stop (evidence gate).

## Real demo: QARENA

[QARENA](https://qarenaqa.vercel.app) is the author's public QA training app, with published requirements and planted
bugs. [`demo/qarena`](demo/qarena) validated **6 labs** (Login, Registration, Cart, Coupon and Checkout, Orders,
Admin) with 8 profiles and cross-account and cross-feature scenarios:

- **55 scenarios, 63 executions** (Chromium, Firefox and WebKit for session requirements);
- **39 defects** with justified severity and priority, **1 risk** and **5 questions** for product;
- security beyond the requirements: an **account enumeration vulnerability** in password recovery, found by the OWASP checks in a lab that was not a target;
- comparison with the answer key done **after** testing: in the purchase/admin scope, **28 of 31 planted bugs found, no false positives**. The 3 misses were investigated and turned into generic improvements.

| Report overview | Security assessment |
|---|---|
| ![Overview](docs/img/report-overview-light.png) | ![Security](docs/img/report-security.png) |

Reports render in Portuguese or English with identical numbers. Each run also produces `evidencias.html`: a header, summary, filters and **one expandable card per scenario** with requirement, context, steps, **expected vs. actual**, executions per browser, **evidence** (zoomable screenshots for UI; request, response and checks for APIs), linked findings, and whether each scenario is **automated** and **documented** (with counts in the summary). `qa report --bundle <dir>` writes a self-contained copy.

Back-end: [`demo/restful-booker`](demo/restful-booker) validates a public practice API (13 scenarios, 3 defects, 1 question); [`demo/api-mock`](demo/api-mock) is a local fictitious API with one planted bug.

## Install

Requires Claude Code and Node.js 20+. No runtime dependencies.

```bash
git clone https://github.com/andreline/qa-orchestrator.git
```
```
/plugin marketplace add ./qa-orchestrator
/plugin install qa-orchestrator@qa-orchestrator-marketplace
```
Or try it without installing: `claude --plugin-dir ./qa-orchestrator`.

## Configure and use

```
/qa-orchestrator:qa-setup
/qa-orchestrator:qa-orchestrate Validate issue my-org/my-app#42 on staging
/qa-orchestrator:qa-orchestrate continue
```
```json
{
  "project": { "name": "my-app", "language": "en" },
  "environments": { "staging": { "baseUrl": "https://staging.my-app.test", "kind": "test", "allowed": true } },
  "security": { "blockedHosts": ["my-app.com"], "allowDataCreationIn": ["local"] }
}
```
CLI reference: [`references/cli-cheatsheet.md`](references/cli-cheatsheet.md).

## Feature status

| Feature | Status |
|---|---|
| Phase orchestration, persistence, resume, duplicate prevention | ✅ Implemented and tested |
| Evidence policy, SHA-256, audit, single-source metrics, evidence archiving | ✅ Implemented and tested |
| Severity vs. priority, security grading, absence requirements | ✅ Implemented and demonstrated |
| Security hooks and prompt-injection protection | ✅ Implemented and tested (real scripts via stdin) |
| Reports in English and Portuguese | ✅ Implemented and demonstrated |
| Playwright (multi-browser) | ✅ Implemented, demonstrated on QARENA |
| Declarative API runner | ✅ Implemented, demonstrated on the fictitious API |
| GitHub Issues as a source (read) | ✅ Implemented, tested with a mocked response |
| Issue draft from a finding | 🟡 Experimental: draft + `gh` command, never publishes by itself |
| Appium/WebdriverIO, Maestro | 🟡 Experimental: JUnit import tested; on-device run not demonstrated |
| Hurl, Jira, Notion | ⏳ Planned: not working yet |

## Known limitations

- **Hooks are a safety net, not a sandbox.** Rules are pattern-based; an obfuscated command can slip through.
- Secret and injection detection are heuristic.
- Skill/agent behaviour depends on the model. Installation was validated in a clean config and hooks with the real
  scripts; an end-to-end run of the skills by a model is not recorded yet.
- The demo did not reproduce one session bug (SES-01) in automated browsers; it is documented as residual risk.
- Developed and tested on Windows 11 / Node 24; Linux and macOS untested.

## Tests

```bash
npm test                  # 160 tests
npm run validate          # claude plugin validate . --strict
npm run audit:prepublish  # secrets, git history, metadata, personal data, dependencies
```

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). Code under the [MIT](LICENSE) license; the QARENA name, visual identity and screenshots are not covered (see [NOTICE.md](NOTICE.md)).

## Author

Created by **Andreline Lira**, Senior Software Quality Engineer and creator of QARENA and the QA do Zero ecosystem.
An independent personal project built from public documentation and the author's own projects.
