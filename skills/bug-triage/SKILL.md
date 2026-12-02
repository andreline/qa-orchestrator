---
name: bug-triage
description: Investigate failed or blocked scenarios and classify each one as a defect, question, improvement or environment problem, with severity, reproduction steps, expected vs. actual and evidence links; optionally draft a GitHub issue. Use in the triage phase, or when the user asks whether something is a bug, to investigate a failure or to write a bug report.
---

# Bug investigation and triage

Rules (classification order, severity table): `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md` §3.
CLI: `node "$QA_ORCH_CLI"`.

For each scenario returned by `qa next` → `failingUntriaged`, and each `blocked` scenario:

1. **Read the evidence first**: open the screenshots and logs of the execution (`run.json` → executions →
   evidence paths under the run folder). Read the error, not only the status.
2. **Reproduce** once more when cheap and allowed (same environment, same data). A failure that does
   not reproduce is reported as `environment` (flaky) or `question`, never as a confirmed defect.
3. **Isolate**: is it the product, the test (wrong selector, wrong assumption), the data or the
   environment? A broken test is not a product defect: fix the automation (automation-engineer) and
   re-run.
4. **Compare with the requirement**. If the requirement is silent or ambiguous → `question`.
4b. **Question the passes too**: for each *passed* scenario whose observation depends on a feature that has a
   finding (standards §4, "Dependent observation"), or whose oracle is the behaviour under test ("Independent
   oracle"), the pass is not evidence. Re-run it with an independent oracle or record it as `blocked`.
5. **Classify** (standards §3: environment → question → risk → defect → improvement) and, for defects,
   decide **severity** and **priority separately**, each with its own justification. Weigh: business impact,
   which access rule is broken, data or money exposure, how many users/profiles, whether there is a
   workaround or a mitigating factor. Do not default to high/critical.
   ```bash
   node "$QA_ORCH_CLI" finding add --kind defect --severity high --priority P1 \
     --title "Blocked account can log in" --reqs REQ-001 --scenarios SCN-002 --executions EXE-004 \
     --steps "1. Open /login 2. Use the 'blocked' test account 3. Submit" \
     --expected "Access is refused with a message" --actual "User is redirected to the logged-in area" \
     --severity-rationale "Access-control rule bypassed for every blocked account; no data of other users exposed" \
     --priority-rationale "Blocking is a business control; must be fixed before release" \
     --rationale "Contradicts REQ-001; reproduced in chromium and firefox"
   ```
   Security findings get `--tags security` and are graded by what was demonstrated: a doubt is a
   `question`, an observed but unexploited exposure is a `risk`, a demonstrated exploit is a `defect`.
6. **Impact**: note in the rationale which related features or profiles may be affected and whether
   a regression scenario should be added.
7. GitHub issue (only if the user wants it): `finding draft-issue --id FND-001 --repo owner/repo` writes
   a Markdown draft and prints the `gh issue create` command. Creating the issue needs the user's
   approval (the hook asks).

Output: a table finding → kind → severity → scenario → execution, and the open questions to send to
product/development.
