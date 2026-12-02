---
name: api-testing
description: Design and execute API tests with the built-in declarative HTTP runner (qa api-run) against an authorized environment, validating status codes, payloads, headers and response time, and storing every request/response as evidence. Use in the execution phase for API scenarios, or when the user asks to test an API or endpoint.
---

# API testing

Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`. Spec format:
`${CLAUDE_PLUGIN_ROOT}/references/cli-cheatsheet.md` (section "API spec shape").

1. Confirm the base URL with `qa env check`. The runner refuses hosts that are not allowed.
2. Write a spec `<area>.api.json` in the project's test folder. One or more requests per scenario
   (`"scenario": "SCN-xxx"`). Cover: success, validation errors (400/422), authorization (401/403),
   not found (404), boundaries, idempotency where relevant, and contract fields (`jsonPathExists`).
3. Secrets: use `{{env.TOKEN_NAME}}` in headers. Never write a token in the spec (the hook blocks it).
4. Requests that create or change data (POST/PUT/PATCH/DELETE) run without asking only in
   environments listed in `security.allowDataCreationIn`; elsewhere the hook asks the user.
5. Run and record: `node "$QA_ORCH_CLI" api-run <spec>`. Use `--no-record` for a dry run while
   building the spec. Each scenario becomes one execution; each request/response pair is evidence
   (sensitive headers redacted).
6. A failed assertion is a failed result, not automatically a defect: pass it to triage with the
   expected vs. actual values printed by the runner.

Hurl is on the roadmap (status `planned`); do not claim Hurl support.
