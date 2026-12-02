---
name: exploratory-testing
description: Run time-boxed, charter-based exploratory testing sessions (SBTM) on an authorized environment, taking notes and screenshots as evidence and turning observations into scenarios and findings. Use for exploratory scenarios or when the user asks to explore a feature looking for bugs.
---

# Exploratory testing

Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`. CLI: `node "$QA_ORCH_CLI"`.

1. **Charter** (from the scenario's steps): "Explore <area> with <resources/profiles> to discover <information>".
   Time-box: 20–45 minutes of tool calls; stop earlier if the charter is satisfied.
2. Use heuristics: CRUD, boundaries, interruptions (back/refresh/double click), state changes, profiles,
   error messages, data persistence, consistency between screens, accessibility basics (labels, focus order).
3. **Notes file** `session-<SCN>.md`: setup, what was tried, observations (O), questions (Q), bugs (B),
   with the screenshot file name for each B and Q.
4. Record the session: `result record --scenario SCN-xxx --status passed|failed --evidence session-SCN.md,shot1.png,...`
   (`failed` when at least one bug was observed).
5. New behaviour worth keeping becomes new scenarios (`scenario add --type regression ...`) so it
   is re-tested later; bugs and doubts go to triage.
6. Debrief: charter met?, coverage, bugs, questions, what remains unexplored.
