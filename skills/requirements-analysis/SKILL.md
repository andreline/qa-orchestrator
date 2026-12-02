---
name: requirements-analysis
description: Investigate and analyze requirements from a user story, issue, document, page or description - extract atomic, testable requirements, acceptance criteria, implicit rules, actors/profiles, data and states, and record ambiguities as questions. Use in the requirements phase of a validation or whenever the user asks to analyze or break down a requirement.
---

# Requirements analysis

Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`. CLI: `node "$QA_ORCH_CLI"`.

## Inputs
The run source (`run status` shows the type; the content is in the run's `source.content`), plus any
documentation the user points to. Read the real application or documentation when available
(only authorized environments). Do not import rules from other products or from memory.

## Method
1. **Split** the source into atomic statements: one behaviour, one condition, one observable result.
2. For each statement decide: testable as written? If yes, add it as a requirement:
   `req add --text "<statement>" --source "<where it came from>"`.
3. **Make the implicit explicit**, but label it: rules that are only implied (e.g. "error message must
   be clear") are added with `--source "implicit: <reason>"` so reviewers can challenge them.
4. **Ambiguity** (missing value, contradictory sources, undefined message, unclear actor): add the
   requirement with `--ambiguity "<what is unclear>"` and also a `question` finding:
   `finding add --kind question --title "<question>" --reqs REQ-xxx --rationale "<why it blocks a verdict>"`.
5. Identify, for the next phases: actors/profiles, data variations, application states, integrations
   and the related features that may be impacted.
6. Prefer `batch --file` for more than 5 requirements; read the returned IDs.

## Output
- Requirements persisted (`qa trace` lists them).
- A short summary for the orchestrator: count, implicit ones, open questions, profiles/data/states
  discovered, related features.
- Mark the phase: `run phase requirements done --notes "<n> requirements, <q> questions"`.

Do not design test cases here and do not judge whether the product meets the requirement.
