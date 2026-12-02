# `qa` CLI cheatsheet

The SessionStart hook exports `QA_ORCH_CLI` with the absolute path of `scripts/qa.mjs`.
Call it as `node "$QA_ORCH_CLI" <command>` (Bash) or `node $env:QA_ORCH_CLI <command>` (PowerShell).
If the variable is missing, use the path shown in the session context. `node "$QA_ORCH_CLI" help` lists everything.

| Goal | Command |
|---|---|
| Initialize a project | `qa init --project my-app --env staging=https://staging.example.test` |
| Is this URL authorized? | `qa env check https://staging.example.test/login` |
| Start or resume a run | `qa run new --title "Checkout" --source file:docs/checkout.md --env staging --profiles guest,member` |
| Run from a GitHub issue | `qa run new --title "Issue 42" --source github:owner/repo#42` |
| Where am I? | `qa run status` · `qa next` |
| Mark a phase | `qa run phase design done --notes "14 scenarios"` |
| Bulk add items | `qa batch --file items.json` (keys: requirements, risks, scenarios, recommendations) |
| Record a manual result | `qa result record --scenario SCN-003 --status failed --evidence shot.png --actual "..."` |
| Import Playwright | `qa import playwright --report test-results/results.json` |
| Import JUnit (Appium, Maestro…) | `qa import junit --report reports/junit.xml --runner appium` |
| Run an API spec | `qa api-run specs/orders.api.json` |
| Classify a defect | `qa finding add --kind defect --severity high --priority P1 --severity-rationale "..." --priority-rationale "..." --title "..." --scenarios SCN-003 --executions EXE-007 --reqs REQ-002 --expected "..." --actual "..."` |
| Security grading | `--tags security` with `--kind question` (doubt), `--kind risk` (observed, not exploited; needs `--executions` and `--rationale`) or `--kind defect` (exploit demonstrated) |
| Mark automation / documentation | `qa scenario link --id SCN-003 --file tests/login.spec.ts` (importers do it automatically) · `qa scenario doc --id SCN-003 --link https://wiki.example.test/CT-003 --tool wiki` |
| Evidence report and bundle | `qa report --bundle ./artefato` → `evidencias.html` (one expandable card per scenario) |
| Report language | `qa report --lang pt-BR` (default: `project.language`) |
| Draft an issue (no API call) | `qa finding draft-issue --id FND-001 --repo owner/repo` |
| Traceability | `qa trace` |
| Reports | `qa report` → `reports/report.html`, `report.md`, `metrics.json` |
| Audit | `qa audit` (exit code 1 on failure) |

## `batch` file shape

```json
{
  "requirements": [{ "text": "Blocked users must not access the system", "source": "requirements page" }],
  "risks": [{ "description": "Access control bypass", "impact": "high", "probability": "medium", "requirementIds": ["REQ-001"] }],
  "scenarios": [{
    "title": "Blocked user is denied access",
    "type": "negative", "layer": "web", "priority": "P1",
    "requirementIds": ["REQ-001"], "riskIds": ["RSK-001"],
    "profile": "blocked", "data": "public test account", "state": "logged out",
    "expected": "Login is refused with a clear message",
    "knownBug": "expected-failure"
  }]
}
```
Add requirements first, read the returned IDs, then add risks and scenarios that reference them.

## API spec shape (`*.api.json`)

```json
{
  "baseUrl": "http://localhost:4010",
  "variables": { "sku": "BOOK-001" },
  "requests": [
    { "scenario": "SCN-010", "name": "create order", "method": "POST", "path": "/orders",
      "json": { "sku": "{{sku}}", "quantity": 2 },
      "expect": { "status": 201, "jsonPath": { "$.quantity": 2 }, "jsonPathExists": ["$.id"], "maxMs": 2000 },
      "capture": { "orderId": "$.id" } },
    { "scenario": "SCN-011", "name": "read order", "method": "GET", "path": "/orders/{{orderId}}", "expect": { "status": 200 } }
  ]
}
```
`{{env.NAME}}` reads an environment variable (for tokens), so secrets never live in the spec.
