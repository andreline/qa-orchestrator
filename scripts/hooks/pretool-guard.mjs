#!/usr/bin/env node
// PreToolUse hook: applies the QA Orchestrator security rules to every tool call.
// Fails closed: if the rules cannot be evaluated, the call is sent to the user for approval.
import { readStdin } from '../lib/fsutil.mjs';
import { loadConfig, findProjectDir } from '../lib/config.mjs';
import { evaluateToolUse } from '../lib/guard.mjs';

function emit(decision, reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason },
    }),
  );
}

try {
  const payload = JSON.parse((await readStdin()) || '{}');
  const cfg = loadConfig(findProjectDir(payload.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd()));
  const result = evaluateToolUse(payload, cfg);
  if (result.decision === 'deny' || result.decision === 'ask') emit(result.decision, result.reason);
  // allow: print nothing, so Claude Code's normal permission flow still applies
  process.exit(0);
} catch (err) {
  emit('ask', `[QA Orchestrator] Security hook could not evaluate this call (${err.message}). Review it manually.`);
  process.exit(0);
}
