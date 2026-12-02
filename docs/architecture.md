# Architecture

## Design principles

1. **Prompts guide; code enforces.** Every rule that protects the credibility of a result (evidence,
   traceability, de-duplication, metrics) is implemented in the CLI and checked by hooks and the audit,
   so it holds even when the model makes a mistake.
2. **One write path.** Skills and agents change validation state only through `scripts/qa.mjs`. The
   PreToolUse hook denies direct edits to `run.json` and `evidence/`.
3. **One source of indicators.** `scripts/lib/metrics.mjs` computes every number. Reports format its output;
   the audit recomputes it and compares it with what the report published.
4. **One rules file.** `references/quality-standards.md` holds statuses, classification, severity,
   conventions and non-negotiable rules. Skills and agents reference it instead of repeating it.
5. **Zero runtime dependencies.** Node built-ins only, so hooks start fast and the supply chain stays small.

## Layout

```
.claude-plugin/plugin.json        manifest (userConfig: optional GitHub token, stored as sensitive)
.claude-plugin/marketplace.json   self-hosted marketplace entry
skills/<name>/SKILL.md            14 skills
agents/*.md                       7 specialist agents
hooks/hooks.json                  SessionStart, UserPromptSubmit, PreToolUse, PostToolUse, Stop
references/                       shared standards and CLI cheatsheet
config/defaults.json              defaults merged with each project's .qa-orchestrator/config.json
scripts/qa.mjs                    CLI
scripts/lib/                      config, state, metrics, audit, guard, secrets, injection, i18n, fs utilities
scripts/integrations/             playwright, junit, api-runner, github-issues
scripts/report/render.mjs         HTML / Markdown / metrics.json
scripts/hooks/                    hook entry points
templates/playwright/             minimal Playwright setup that produces evidence
tests/                            node:test suites (129 tests)
audit/prepublish-audit.mjs        pre-publication audit
demo/                             QARENA and fictitious API demos with recorded runs
```

## Data model (`run.json`, schema v1)

```mermaid
erDiagram
  RUN ||--o{ REQUIREMENT : has
  RUN ||--o{ RISK : has
  RUN ||--o{ SCENARIO : has
  RUN ||--o{ EXECUTION : has
  RUN ||--o{ FINDING : has
  RUN ||--o{ RECOMMENDATION : has
  RISK }o--o{ REQUIREMENT : "affects"
  SCENARIO }o--|{ REQUIREMENT : "verifies"
  SCENARIO }o--o{ RISK : "mitigates"
  EXECUTION }o--|| SCENARIO : "of"
  EXECUTION ||--o{ EVIDENCE : "sha256"
  FINDING }o--o{ SCENARIO : "found in"
  FINDING }o--o{ EXECUTION : "backed by"
  FINDING }o--o{ REQUIREMENT : "about"
```

- IDs (`REQ-001`, `SCN-001`, `EXE-001`, `FND-001`...) are assigned by the CLI.
- Requirements, risks, scenarios, findings and recommendations are keyed by a hash of their content, so
  adding the same item twice returns the existing one (`created: false`).
- Executions are keyed by a fingerprint of scenario, status, source reference (for example Playwright
  file/title/project/start time/retry) and evidence hashes. Re-importing a report does not duplicate them.
- A scenario's status is **derived**, never stored: the worst of the latest result of each configuration (browser,
  device), so a failure in Firefox is not hidden by a later pass in Chromium.
- Findings: `defect` (severity + priority, each justified), `risk` (observed exposure, harm not demonstrated),
  `question`, `improvement`, `environment`. Security findings (`--tags security`) are graded automatically as
  question / identified risk / proven vulnerability.
- Evidence files are copied into the run folder with content-addressed names and their SHA-256 is recorded.
- A file lock serializes concurrent writers (for example agents running in parallel).

## Phases and resume

`intake → requirements → risks → strategy → design → execution → triage → audit → report`.
Each phase has `pending | in_progress | done | blocked | skipped`. `qa next` returns the first unfinished
phase, scenarios not run yet and failures not triaged. The SessionStart hook injects this summary when
a session starts, so a new session can continue an interrupted validation.

## Evidence policy

| Status | Requirement |
|---|---|
| passed / failed | at least one evidence file that exists (copied and hashed) |
| blocked / skipped | a reason (`--notes`) |
| not_run | default |

A `defect` must reference a failed execution with evidence and state expected and actual results.
Unverified suspicions are `question`s.

## Verdict

Computed from data only (`metrics.mjs`):
- **No verdict**: nothing executed.
- **Not ready**: open critical/high defects or blocked scenarios.
- **Ready with caveats**: failures, scenarios not run, or requirements not exercised.
- **Ready**: everything planned was executed and passed, and every requirement was exercised.
