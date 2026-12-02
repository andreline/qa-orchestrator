---
name: test-strategy
description: Define the test plan and strategy for a validation - scope and out of scope, test levels and types, environments, profiles, test data, automation approach, entry/exit criteria and evidence plan. Use in the strategy phase of a validation or when the user asks for a test plan or test strategy.
---

# Test strategy

Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`. CLI: `node "$QA_ORCH_CLI"`.

Build the strategy from the persisted requirements and risks (`qa trace`, `qa run status`), never from
assumptions. Write it as a compact document with these sections:

1. **Objective and scope**: requirements in scope (IDs); explicitly **out of scope** and why.
2. **Environments**: only those declared allowed; base URLs; constraints (shared data, rate limits).
3. **Profiles and data**: which user profiles, data sets and application states are needed; where the
   data comes from (fixtures, public test accounts, generated fictitious data). Never real personal data.
4. **Approach by layer**: web (Playwright), API (`qa api-run`), mobile (Appium/Maestro via JUnit,
   experimental), exploratory sessions (charters and time-box). Which scenarios are automated,
   which are manual or exploratory, and why.
5. **Prioritization**: P1 from high risks and main flows first.
5b. **Configurations**: which browsers/engines, devices and viewports. Behaviour that depends on caching,
   storage, history or rendering (sessions, logout, back button) needs at least two engines. State which
   configurations were *not* covered; a pass only holds for the configurations exercised.
5c. **Security scope**: which OWASP checks apply (account enumeration, identifier normalization,
   authorization by direct URL, session termination) and the limits (no brute force, no load, fictitious data).
6. **Entry criteria**: environment reachable, data available, build/version identified.
7. **Exit criteria**: all P1 executed; no open critical/high defect without a decision; every failure
   triaged; audit without failures.
8. **Evidence plan**: what evidence each layer produces (see standards §5).
9. **Risks of the test effort itself** (e.g. shared environment, flaky dependency).

Save the document next to the run (e.g. `docs/test-strategy-<run-id>.md` in the project, if the user
agrees) and record the phase: `run phase strategy done --notes "<one-line summary + file path>"`.
Show the strategy to the user and wait for confirmation before the execution phase.
