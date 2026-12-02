---
name: test-automation
description: Generate and maintain automated tests (Playwright TypeScript for web, API specs, Appium/Maestro flows) from the designed scenarios, following the target repository's existing conventions, and link each test to its scenario for traceability. Use when the user asks to automate scenarios, fix broken tests or keep automation in sync with requirements.
---

# Test automation

Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`. CLI: `node "$QA_ORCH_CLI"`.

## Generate
1. **Learn the repo first**: config, folder layout, Page Objects, fixtures, data factories, selector
   strategy (`data-testid` preferred when the app provides it), naming, how known bugs are expressed.
   Follow it. Only if no automation exists, start from `${CLAUDE_PLUGIN_ROOT}/templates/playwright/`.
2. One test per scenario (or a parametrized test per profile), title prefixed with `[SCN-xxx]`.
3. Assert the observable expected result from the scenario. No assertions on implementation details,
   no arbitrary waits (`waitForTimeout`), no test interdependence.
4. Known bugs: assert the correct behaviour inside `test.fail()` with a comment pointing to the finding.
5. Test data: fictitious, generated or public fixtures. Never real personal data, never secrets in code
   (`process.env.X`); the write hook blocks secrets.
6. Link: `scenario link --id SCN-xxx --file tests/login.spec.ts --test "[SCN-xxx] ..."` (`qa import` also links
   automatically). Link the written test case too: `scenario doc --id SCN-xxx --link <document>`.

## Maintain
- When a test fails, decide first if the product or the test is wrong (see bug-triage). Fix selectors
  and timing in the test; never weaken an assertion to make a real failure pass.
- When a requirement changes, update the scenario's expected result first, then the test.
- Remove obsolete tests only with the user's agreement, and mark their scenarios `skipped` with the reason.

## Done when
The new tests run green or fail only for confirmed defects / known bugs, results were imported with
`qa import`, and every automated scenario has `automation` linked.
