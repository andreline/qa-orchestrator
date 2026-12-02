#!/usr/bin/env node
// Stop hook: Claude cannot finish a turn while the active run violates the evidence policy
// (a passed/failed result without evidence, or evidence that was altered after it was recorded).
import { readStdin } from '../lib/fsutil.mjs';
import { findProjectDir, loadConfig } from '../lib/config.mjs';
import { getActiveRunId, loadRun } from '../lib/state.mjs';
import { auditRun } from '../lib/audit.mjs';

try {
  const payload = JSON.parse((await readStdin()) || '{}');
  if (payload.stop_hook_active) process.exit(0); // avoid loops: one reminder per stop
  const projectDir = findProjectDir(payload.cwd || process.cwd());
  const cfg = loadConfig(projectDir);
  const runId = cfg.__projectConfigFile && getActiveRunId(projectDir);
  if (!runId) process.exit(0);
  const audit = auditRun(projectDir, loadRun(projectDir, runId));
  const blocking = audit.checks.filter((c) => ['evidence-integrity', 'evidence-policy', 'defects-backed'].includes(c.id) && c.status === 'fail');
  if (blocking.length) {
    process.stdout.write(
      JSON.stringify({
        decision: 'block',
        reason: `[QA Orchestrator] Run ${runId} violates the evidence policy: ${blocking.map((c) => `${c.title}: ${c.details.slice(0, 5).join('; ')}`).join(' | ')}. Re-execute the affected scenarios or record them as blocked/not_run. Never report them as approved.`,
      }),
    );
  }
} catch {
  // a broken state file is reported by `qa audit`, not by blocking every stop
}
process.exit(0);
