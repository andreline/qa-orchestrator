# Quality report: Orders API smoke and validation

- Run: `20261201-orders-api-smoke-and-validation`
- Source: file requirements.md
- Environment: local
- Verdict: **Not ready** (Open critical/high defects or blocked scenarios.)

## Indicator

| Indicator | Value |
|---|---|
| Scenarios | 6 |
| Executed (passed + failed) | 6 |
| Passed / Failed / Blocked / Skipped / Not run | 5 / 1 / 0 / 0 / 0 |
| Pass rate | 83.3% |
| Requirements exercised | 100% |
| Defects (critical/high/medium/low) | 1/0/0/0 |
| Defects by priority (P1/P2/P3) | 1/0/0 |
| Risks / Questions / Improvements / Environment | 0 / 0 / 0 / 0 |
| Evidence files | 8 |
| Automated / documented | 0/6 · 0/6 |

## Traceability: requirements → scenarios → findings

| ID | Requirement | Coverage | Scenarios | Findings |
|---|---|---|---|---|
| REQ-001 | GET /health returns 200 with status ok | Verified | SCN-001 (Passed) | — |
| REQ-002 | GET /products lists the catalog with sku, name and price | Verified | SCN-002 (Passed) | — |
| REQ-003 | POST /orders with a known sku and positive quantity returns 201 with id, quantity and total = price x quantity | Verified | SCN-003 (Passed) | — |
| REQ-004 | POST /orders rejects an unknown sku with 422 | Verified | SCN-004 (Passed) | — |
| REQ-005 | POST /orders rejects a quantity lower than 1 with 422 | Failing | SCN-005 (Failed) | FND-001 |
| REQ-006 | GET /orders/{id} returns the created order, and 404 for an unknown id | Verified | SCN-006 (Passed) | — |

## Scenarios and results

| ID | Scenario | Type | Result | Execution | Evidence |
|---|---|---|---|---|---|
| SCN-001 | Health check answers ok | functional/api | Passed | EXE-001 | 1 |
| SCN-002 | Catalog exposes sku, name and price | functional/api | Passed | EXE-002 | 1 |
| SCN-003 | Order is created with the correct total | functional/api | Passed | EXE-003 | 1 |
| SCN-004 | Unknown sku is rejected | negative/api | Passed | EXE-005 | 1 |
| SCN-005 | Quantity lower than 1 is rejected | boundary/api | Failed | EXE-006 | 2 |
| SCN-006 | Created order can be read back; unknown id is 404 | functional/api | Passed | EXE-004 | 2 |

## Defects

### FND-001 Orders accept zero and negative quantities (severity critical · priority P1)

- Expected: 422 for quantity < 1
- Actual: 201 Created; quantity -3 produces total -75
- Why this severity: Money miscalculated: a negative total credits the customer; affects every order, no workaround (critical in the guide)
- Why this priority: Directly exploitable by any API client; fix before release
- Rationale: Contradicts REQ-005; validation only checks the type of quantity
- Links: REQ-005, SCN-005, EXE-006

## Recommendations

- 1 critical/high defect(s) open: release is not recommended until they are fixed or formally accepted. _(Computed from run data)_
- Residual risk: unknown-SKU rejection (REQ-004) was checked with one value only; add malformed, empty and case-variant SKUs before relying on it. _(Analyst, REC-001)_

_All indicators were computed from run.json by QA Orchestrator._
