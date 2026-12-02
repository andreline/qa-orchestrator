# Contributing

Thank you for helping improve QA Orchestrator.

## Ground rules

- **Only contribute content you have the right to share.** Do not submit code, prompts, documents,
  screenshots or data from employers, clients or any private source. No real personal data, credentials,
  internal domains or product names.
- Use fictitious data (`example.test`, `*.example`) in tests, docs and fixtures. Build fake credentials at
  runtime, as in `tests/helpers.mjs`, so no secret-shaped literal enters the repository.
- Keep the plugin runtime free of dependencies (Node built-ins only).
- Every rule lives in one place: quality rules in `references/quality-standards.md`, defaults in
  `config/defaults.json`, metrics in `scripts/lib/metrics.mjs`.
- A feature is "implemented" only after it has tests and a real demonstration. Otherwise mark it
  `experimental` or `planned` in `config/defaults.json` and in the docs.

## Workflow

```bash
npm test                  # all suites must pass
npm run validate          # claude plugin validate . --strict
npm run audit:prepublish  # must have no failing checks
```

1. Open an issue describing the problem or proposal.
2. Create a branch, add tests first for behaviour changes (especially security rules).
3. Update the docs and the feature status table if anything user-visible changed.
4. Open a pull request with what changed, how it was tested and any new limitation.

## Security rule changes

Changes to `scripts/lib/guard.mjs` or `scripts/lib/secrets.mjs` need tests for both sides: what must be
blocked/asked and what must still be allowed (to avoid approval fatigue).
