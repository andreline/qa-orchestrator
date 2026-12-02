// End-to-end tests of the hook scripts exactly as Claude Code runs them (JSON on stdin, JSON on stdout).
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { tempProject, runHook, cli, writeFile, FAKE } from './helpers.mjs';

const p = tempProject();
after(p.cleanup);

const decisionOf = (r) => r.json?.hookSpecificOutput?.permissionDecision ?? 'allow';

describe('PreToolUse hook (pretool-guard.mjs)', () => {
  test('denies reading .env and explains why', () => {
    const r = runHook('pretool-guard.mjs', { hook_event_name: 'PreToolUse', cwd: p.dir, tool_name: 'Read', tool_input: { file_path: path.join(p.dir, '.env') } });
    assert.equal(r.code, 0);
    assert.equal(decisionOf(r), 'deny');
    assert.match(r.json.hookSpecificOutput.permissionDecisionReason, /QA Orchestrator/);
  });
  test('asks before git push', () => {
    const r = runHook('pretool-guard.mjs', { cwd: p.dir, tool_name: 'Bash', tool_input: { command: 'git push origin main' } });
    assert.equal(decisionOf(r), 'ask');
  });
  test('prints nothing for allowed calls (normal permission flow applies)', () => {
    const r = runHook('pretool-guard.mjs', { cwd: p.dir, tool_name: 'Bash', tool_input: { command: 'npm test' } });
    assert.equal(r.stdout, '');
    assert.equal(r.code, 0);
  });
  test('fails closed (ask) when the project config is corrupt', () => {
    const broken = tempProject();
    fs.writeFileSync(path.join(broken.dir, '.qa-orchestrator', 'config.json'), '{ not json');
    const r = runHook('pretool-guard.mjs', { cwd: broken.dir, tool_name: 'Bash', tool_input: { command: 'ls' } });
    assert.equal(decisionOf(r), 'ask');
    broken.cleanup();
  });
  test('uses project-specific blocked hosts', () => {
    const r = runHook('pretool-guard.mjs', { cwd: p.dir, tool_name: 'Bash', tool_input: { command: 'curl https://prod.example.com/api' } });
    assert.equal(decisionOf(r), 'deny');
  });
});

describe('UserPromptSubmit hook (prompt-guard.mjs)', () => {
  test('blocks a prompt with a token', () => {
    const r = runHook('prompt-guard.mjs', { prompt: `use this token ${FAKE.github} to open the issue` });
    assert.equal(r.json?.decision, 'block');
    assert.ok(!r.stdout.includes(FAKE.github), 'the token must not be echoed back');
  });
  test('lets a normal prompt through', () => {
    const r = runHook('prompt-guard.mjs', { prompt: 'validate the login requirement on staging' });
    assert.equal(r.stdout, '');
  });
});

describe('SessionStart hook', () => {
  test('announces the CLI, exports it and summarizes the active run', () => {
    cli(p.dir, ['run', 'new', '--title', 'Hook run', '--source', 'text:Users can log in']);
    const envFile = writeFile(p.dir, 'env-file.sh', '');
    const r = runHook('session-start.mjs', { cwd: p.dir, source: 'startup' }, { CLAUDE_ENV_FILE: envFile });
    const ctx = r.json.hookSpecificOutput.additionalContext;
    assert.match(ctx, /qa\.mjs/);
    assert.match(ctx, /Active validation run: \d{8}-hook-run/);
    assert.match(fs.readFileSync(envFile, 'utf8'), /export QA_ORCH_CLI=/);
  });
  test('tells Claude to initialize when there is no config', () => {
    const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-orch-bare-'));
    const r = runHook('session-start.mjs', { cwd: bare }, { CLAUDE_PROJECT_DIR: bare });
    assert.match(r.json.hookSpecificOutput.additionalContext, /qa init/);
  });
});

describe('Stop hook (stop-gate.mjs)', () => {
  test('blocks the stop when recorded evidence was altered', () => {
    const q = tempProject();
    cli(q.dir, ['run', 'new', '--title', 'Gate', '--source', 'text:x']);
    cli(q.dir, ['req', 'add', '--text', 'x']);
    cli(q.dir, ['scenario', 'add', '--title', 's', '--reqs', 'REQ-001']);
    const ev = writeFile(q.dir, 'shot.txt', 'original evidence');
    assert.equal(cli(q.dir, ['result', 'record', '--scenario', 'SCN-001', '--status', 'passed', '--evidence', ev]).code, 0);
    let r = runHook('stop-gate.mjs', { cwd: q.dir, stop_hook_active: false });
    assert.equal(r.stdout, '', 'clean run must not block');
    // tamper with the stored evidence
    const runId = fs.readFileSync(path.join(q.dir, '.qa-orchestrator', 'active-run'), 'utf8').trim();
    const evDir = path.join(q.dir, '.qa-orchestrator', 'runs', runId, 'evidence');
    fs.writeFileSync(path.join(evDir, fs.readdirSync(evDir)[0]), 'edited later');
    r = runHook('stop-gate.mjs', { cwd: q.dir, stop_hook_active: false });
    assert.equal(r.json?.decision, 'block');
    assert.match(r.json.reason, /hash mismatch/);
    // no infinite loop: when Claude is already continuing because of this hook, it does not block again
    r = runHook('stop-gate.mjs', { cwd: q.dir, stop_hook_active: true });
    assert.equal(r.stdout, '');
    q.cleanup();
  });
});

describe('hooks.json wiring', () => {
  test('every hook command points to an existing script', () => {
    const root = path.resolve(import.meta.dirname, '..');
    const hooks = JSON.parse(fs.readFileSync(path.join(root, 'hooks', 'hooks.json'), 'utf8')).hooks;
    for (const groups of Object.values(hooks))
      for (const g of groups)
        for (const h of g.hooks) {
          const rel = h.command.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"]+)/)[1];
          assert.ok(fs.existsSync(path.join(root, rel)), rel);
        }
  });
  test('PreToolUse matcher covers shell, file, search and MCP tools', () => {
    const root = path.resolve(import.meta.dirname, '..');
    const m = JSON.parse(fs.readFileSync(path.join(root, 'hooks', 'hooks.json'), 'utf8')).hooks.PreToolUse[0].matcher;
    const re = new RegExp(`^(${m})$`);
    for (const t of ['Bash', 'PowerShell', 'Read', 'Write', 'Edit', 'MultiEdit', 'Grep', 'mcp__github__create_issue']) assert.ok(re.test(t), t);
  });
});
