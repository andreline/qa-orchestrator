# Security policy

## Supported versions

Only the latest release receives fixes while the project is in 0.x.

## Reporting a vulnerability

Please do **not** open a public issue for security problems (for example a way to bypass the PreToolUse
rules, a secret-detection gap or evidence tampering that the audit misses). Use GitHub's
"Report a vulnerability" (private security advisory) on this repository. Include steps to reproduce and
the impact. You should receive an answer within 7 days.

## Scope

- Hook rules (`scripts/lib/guard.mjs`), secret detection (`scripts/lib/secrets.mjs`), evidence integrity
  and audit (`scripts/lib/state.mjs`, `scripts/lib/audit.mjs`), the pre-publication audit.
- Out of scope: Claude Code itself, third-party tools (Playwright, Appium, Maestro) and the applications
  under test (including QARENA's intentional bugs, which are the point of that app).

The hooks are defence in depth, not a sandbox. See [docs/security.md](docs/security.md) for the model and
its limits.
