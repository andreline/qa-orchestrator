# Demo: API testing with a fictitious Orders API

QARENA has no backend, so API testing is demonstrated with a tiny **fictitious** Orders API
([`server.mjs`](server.mjs), in-memory, no dependencies) that contains one planted bug: it accepts
zero and negative quantities.

```bash
node server.mjs &                                   # http://127.0.0.1:4010
node ../../scripts/qa.mjs api-run specs/orders.api.json
```

Recorded run (`.qa-orchestrator/runs/20261201-orders-api-smoke-and-validation/`):

- 6 requirements, 6 scenarios, 8 HTTP requests (spec: [`specs/orders.api.json`](specs/orders.api.json)).
- 5 scenarios passed, 1 failed (SCN-005): `quantity: 0` and `quantity: -3` returned **201** instead of 422.
- FND-001, defect (critical / P1): negative quantity produces a negative order total (money miscalculated).
- Every request/response pair is stored as evidence, with sensitive headers redacted.

The environment `local` is declared in `.qa-orchestrator/config.json`, and `allowDataCreationIn: ["local"]`
lets POST requests run without approval only there. A spec that points anywhere else is refused by
the runner and by the PreToolUse hook.
