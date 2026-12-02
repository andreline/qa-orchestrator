# Integrations

No integration depends on a specific organization. Each one is configured per project through
`.qa-orchestrator/config.json` and environment variables. `qa integrations` prints the status below.

| Integration | Status | What works today | How it was verified |
|---|---|---|---|
| Playwright | ✅ implemented | Import the JSON reporter output; map tests by `[SCN-xxx]`/`@SCN-xxx`; screenshots, traces, videos and error context become evidence; `test.fail()` = known bug | Unit tests + QARENA demo |
| Built-in API runner | ✅ implemented | Declarative JSON specs: status, JSONPath values/existence, body text, headers, response time, captures between requests, `{{env.X}}` secrets, header redaction | Unit tests with a local server + fictitious API demo |
| JUnit XML | ✅ implemented | Generic import (passed/failed/skipped, failure message) | Unit tests |
| GitHub Issues (source) | ✅ implemented | `run new --source github:owner/repo#N` and `qa source github …` (read-only GET; optional `GITHUB_TOKEN`) | Unit tests with a mocked API |
| GitHub Issues (create) | 🟡 experimental | `finding draft-issue` writes a Markdown draft with the evidence trail and prints a `gh issue create` command. It never calls a write API; running the command requires approval (hook) | Unit tests |
| Appium / WebdriverIO | 🟡 experimental | Results through `@wdio/junit-reporter` → `qa import junit --runner appium` | JUnit import unit-tested; not demonstrated on a device |
| Maestro | 🟡 experimental | `maestro test --format junit` → `qa import junit --runner maestro` | JUnit import unit-tested; not demonstrated on a device |
| Hurl | ⏳ planned | Not working yet. Planned: import `hurl --report-json` | — |
| Jira | ⏳ planned | Not working yet. Planned: through an MCP server; write actions always require approval | — |
| Notion | ⏳ planned | Not working yet. Planned: publish reports through an MCP server, with approval | — |

## Adding an integration

1. Write an adapter in `scripts/integrations/` that converts the tool's output into
   `recordExecution()` calls (one per scenario execution, with evidence files and a stable `sourceRef`).
2. Never bypass `recordExecution`: it enforces the evidence policy and de-duplication.
3. Add a status entry in `config/defaults.json` (`planned` → `experimental` → `implemented`).
4. Add tests with fixture reports in `tests/`. Promote to `implemented` only after a real demonstration.
