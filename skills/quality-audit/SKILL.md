---
name: quality-audit
description: Independently audit a validation run - re-hash evidence, check that no scenario was approved without evidence, that defects are backed by failed executions, that traceability links are intact, that failures were triaged and that report indicators match the data - then review a sample of evidence by eye. Use in the audit phase, before sharing a report, or when the user asks to double-check results.
---

# Independent quality audit

Run this through the `quality-auditor` agent so the audit is done by a context that did not execute
the tests. You did not execute this run: do not trust summaries; verify the data.
Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`.

1. Mechanical checks: `node "$QA_ORCH_CLI" audit` (writes `reports/audit.json`, exit code 1 on failure).
2. **Evidence review by sampling**: open at least every failed scenario's evidence and a sample of
   passed ones (all P1, plus at least 20% of the rest). For each, check that the screenshot/log really
   shows the expected (passed) or the actual (failed) behaviour of *that* scenario. A screenshot of the
   wrong page, a log of a different request or an empty file is an audit finding.
3. **Classification review**: for each finding, check the kind against standards §3 and the severity
   against the table. Disagreements are reported, not silently changed.
4. **Coverage honesty**: requirements marked *verified* must have executed scenarios that actually test
   them (read the scenario's expected result vs. the requirement text). For negative/security
   requirements, check the `absence-claims` result: one path or one configuration is "not observed",
   not "absent"; make sure the residual risk is written down.
5. **Severity vs. priority**: check that each defect's two justifications are independent and consistent
   with the guide (standards §3), and that security findings are graded by what was demonstrated.
5. Report: list of checks with pass/warn/fail, evidence reviewed (IDs), disagreements, and a clear
   statement of what the audit could not verify. You may add questions
   (`finding add --kind question ...`) for unresolved doubts; you must not change execution results.
