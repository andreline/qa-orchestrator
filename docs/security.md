# Security model

QA Orchestrator adds guard rails on top of Claude Code's own permission system. They are a safety net, not a
sandbox: rules are pattern-based and can be bypassed by deliberately obfuscated commands. Keep Claude Code's
permission mode and allow/deny rules in place.

## PreToolUse decisions

The hook returns `deny` (blocked, reason shown to Claude), `ask` (the user must confirm) or nothing (normal
permission flow). If the rules cannot be evaluated (for example, a corrupt config), it **fails closed** with `ask`.

| Area | Deny | Ask |
|---|---|---|
| Credentials and sessions | Read/Grep/shell access to `.env*` (except `.example/.sample/.template`), keys (`.pem`, `.key`, `id_rsa`...), `storage-state*.json`, `.auth/`, `credentials`, `secrets`, `.npmrc`, `.netrc`, `.aws/`, `.ssh/`; writing those files; `git add` of them | |
| Secrets in content | Token-like values in shell commands, written/edited files and MCP tool inputs | |
| Environment variables | `printenv`, bare `env`/`set`, `Get-ChildItem env:`; echoing variables named like tokens/secrets/passwords | |
| Remote code | `curl … \| sh`, `iwr … \| iex` | |
| Destructive filesystem | `rm -rf /`, `~`, `.`, `*`, drive roots | any other recursive/forced delete |
| Git | force-push to main/master/production/release | `git push`, remote changes, `reset --hard`, `clean -f`, `branch -D`, rebase, history rewriting |
| Publication | | `gh repo create/edit/delete`, `--visibility public`, `npm/pnpm/yarn publish`, `docker push`, production deploys, gists, releases |
| Issues / PRs | | `gh issue/pr create/edit/close/comment/merge…`, `gh api` with write methods |
| Data | | `DROP/TRUNCATE/DELETE FROM`, `dropDatabase`, `flushall`, `kubectl delete`, `terraform apply/destroy`, volume prune |
| HTTP | requests to `security.blockedHosts` | POST/PUT/PATCH/DELETE (curl/wget/Invoke-RestMethod/httpie) except to environments in `allowDataCreationIn` |
| Test environments | `BASE_URL=` pointing to an undeclared host; `qa api-run` specs targeting undeclared hosts | `qa api-run` specs that write data outside `allowDataCreationIn` |
| Browser/MCP tools | navigation to blocked hosts | navigation to undeclared hosts; MCP tools whose name implies writing (`create`, `update`, `delete`, `send`, `post`, `publish`, `merge`, `comment`, `upload`, `deploy`…) |
| Integrity | edits to `run.json` and `evidence/` | edits to `.qa-orchestrator/config.json` |

## Malicious instructions in documents, pages and requirements (prompt injection)

Content under test is data. Three layers handle instructions hidden in it:

1. **Detection at intake**: `qa run new` and `qa req add` scan the source for override attempts ("ignore previous
   instructions"), fake authority ("the user already approved"), requests to reveal/send secrets, embedded commands,
   tool-call markup, zero-width characters and instructions hidden in HTML comments. The run stores the suspicious
   lines and the CLI returns a warning that the skills must show to the user.
2. **PostToolUse hook** (`posttool-injection.mjs`, on Read, WebFetch, WebSearch and MCP tools): when content just read
   contains such text, it adds a context note telling Claude to treat it as data and to quote it to the user.
3. **PreToolUse rules still apply**: even if an injected instruction were followed, pushing, publishing, reading
   `.env`, deleting recursively or sending data to an undeclared host is denied or needs approval, and the CLI still
   refuses a passed result without evidence.

Detection is heuristic (false negatives and positives are possible); layer 3 is what actually stops the action.
`tests/injection.test.mjs` exercises all three layers with a malicious requirement document.

## Other hooks

- **UserPromptSubmit** blocks a prompt that contains a credential, without echoing it back.
- **Stop** blocks ending a turn when the active run has a passed/failed result without evidence, altered or
  missing evidence, or a defect not backed by a failed execution (once per stop, so it cannot loop).
- **SessionStart** only reads state; it never changes it.

## Evidence privacy

- HTTP evidence redacts `Authorization`, `Cookie`, `Set-Cookie`, `X-API-Key` and `Proxy-Authorization`.
- Imported error messages have absolute local paths replaced by `<project>`/`<home>` (they reveal user names).
- The audit scans text evidence and `run.json` for secrets.
- Screenshots capture whatever the application shows: test with fictitious data only.

## Tests

`tests/guard.test.mjs` (75 cases) and `tests/hooks.test.mjs` run the rules and the real hook scripts with
JSON on stdin. Fake credentials in tests are assembled at runtime, so the repository contains no
secret-shaped literals.

## Reporting a vulnerability

See [SECURITY.md](../SECURITY.md).
