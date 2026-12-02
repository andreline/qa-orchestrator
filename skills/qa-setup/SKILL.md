---
name: qa-setup
description: Configure QA Orchestrator for a project - create .qa-orchestrator/config.json, declare the authorized test environments, blocked hosts and which integrations (Playwright, JUnit/Appium/Maestro, API runner, GitHub Issues) are enabled. Use when the plugin is used in a new project, when an environment must be added, or when the user asks how to configure the plugin.
---

# QA setup

Rules: `${CLAUDE_PLUGIN_ROOT}/references/quality-standards.md`. CLI: `node "$QA_ORCH_CLI"`.

1. Ask the user which environments they are **authorized** to test and their base URLs. Do not guess
   and do not add production unless the user states it is authorized and explains the constraints.
2. Initialize: `node "$QA_ORCH_CLI" init --project <name> --env <name>=<url> [--env ...]`.
3. Show the generated `.qa-orchestrator/config.json` and explain the keys:
   - `environments.<name>.allowed`: only `true` environments can be targeted by tests and browser tools.
   - `security.blockedHosts`: hosts that are always denied (e.g. production domains).
   - `security.allowDataCreationIn`: environments where POST/PUT/PATCH/DELETE can run without asking
     (default only `local`).
   - `project.language`: language of generated artifacts.
4. Any later change to this file goes through the user: the PreToolUse hook asks for confirmation.
5. Integrations: `node "$QA_ORCH_CLI" integrations` lists each one with its status
   (`implemented`, `experimental`, `planned`). Explain that `planned` integrations (Jira, Notion, Hurl)
   do not work yet, and never present them as available.
6. Recommend committing `.qa-orchestrator/config.json` and deciding with the user whether run folders
   (evidence) should be versioned or ignored.
7. Credentials: tell the user to set them as environment variables (e.g. `GITHUB_TOKEN`) outside Claude.
   Never ask them to paste a secret in the chat; the prompt hook blocks it.
