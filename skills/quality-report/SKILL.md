---
name: quality-report
description: Generate the quality report and dashboard (HTML, Markdown and metrics JSON) from the run data - executed scenarios, results, evidence, defects, questions, requirement coverage, blockers and recommendations - and document the behaviours that were actually validated. Use in the report phase or when the user asks for a test report, quality indicators or a summary of what was validated.
---

# Quality report

Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`. CLI: `node "$QA_ORCH_CLI"`.

1. Add analyst recommendations that the data supports, citing their basis:
   `recommend --text "..." --basis FND-002,SCN-005`. Computed recommendations are added automatically.
1b. Make automation and documentation visible: importers link automated tests automatically; link each
   written test case with `scenario doc --id SCN-xxx --link <wiki/Notion/file>` (or record steps and expected
   result in the scenario). The reports show how many scenarios are automated and documented.
2. Generate: `node "$QA_ORCH_CLI" report` (add `--bundle <folder>` for a self-contained copy). Outputs in the run folder `reports/`:
   `report.html` (dashboard), `report.md` (for PRs/wikis), `metrics.json` (structured indicators).
3. If an audit exists (`reports/audit.json`), the HTML shows it. Run the audit before the final report.
4. **Validated behaviour document** (`validated-behaviour.md` in the run's `reports/`, only on request
   or at the end of a full cycle): for each requirement with status *verified*, describe the behaviour
   that was observed, citing execution IDs and evidence files. Requirements that were not verified are
   listed separately as "not validated". Never describe expected behaviour as if it had been observed.
5. Answer the user with the numbers from `metrics.json` (verdict, executed/planned, pass rate,
   requirement coverage, defects by severity, questions, blockers) and the path to `report.html`.
   Do not restate or recompute numbers by hand.
