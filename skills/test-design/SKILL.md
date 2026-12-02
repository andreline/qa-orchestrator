---
name: test-design
description: Design test scenarios from requirements and risks - functional, negative, boundary, exploratory charters, regression and end-to-end journeys - covering user profiles, data variations, application states and impacted features, optionally in Gherkin. Use in the design phase of a validation or when the user asks for test cases or scenarios.
---

# Test design

Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`. CLI: `node "$QA_ORCH_CLI"`.

## Techniques (apply what fits each requirement)
- **Functional / happy path** for each requirement.
- **Negative**: invalid inputs, missing fields, wrong format, unauthorized profile.
- **Boundary**: limits, empty/max length, leading/trailing spaces, zero/negative values.
- **State-based**: each relevant state (first access, pending, suspended, logged out, expired session)
  and transitions (logout then browser back, deep link while logged out).
- **Profiles**: one scenario per profile whose behaviour differs (`--profile`).
- **End-to-end journey**: the user's full path across features (`--type e2e`).
- **Regression**: related features listed by the impact analysis (`--type regression`).
- **Exploratory charters**: for areas with high uncertainty (`--type exploratory`, steps = charter).
- **Absence claims** ("must not", "never", access control, session, caching): never one scenario. Build the
  variation matrix from standards §4 (entry points × history/state depth × engines × timing) and keep the
  scenarios that are cheap and distinct; name what you left out as residual risk.
- **Techniques that commonly miss bugs** (standards §4): vary input channels (type and paste), submission
  timing (same-instant clicks), use visual oracles for visual requirements and independent oracles always.
- **Beyond the text** (standards §4): identity features get account-enumeration and identifier-normalization
  scenarios (OWASP WSTG-IDNT-04); money gets rounding, limits and double-submit; permissions get direct-URL
  access with every profile; shared data gets cross-user and cross-feature effects. Record each as an
  implicit requirement (`--source "implicit: ..."`) so it is visible and can be challenged.

## Rules for each scenario
- Title states behaviour and context: "Suspended account is refused with a clear message".
- Link requirements (`requirementIds`) and risks (`riskIds`).
- `expected` is observable and specific (message text, URL, status code, value).
- If a requirement is already known to be broken (documented bug), still assert the **correct**
  behaviour and mark `knownBug: "expected-failure"`.
- Priority from risk: high risk or main flow → P1.

## Persist
Use `batch --file <items.json>` with a `scenarios` array (shape in
`${CLAUDE_PLUGIN_ROOT}/references/cli-cheatsheet.md`). Then check `qa trace`: every requirement should
list at least one scenario; justify any that do not.

`run phase design done --notes "<n> scenarios: <by type>"`.
