#!/usr/bin/env node
// SessionStart hook: tells Claude where the qa CLI is and, if a validation was interrupted, how to resume it.
import fs from 'node:fs';
import path from 'node:path';
import { readStdin } from '../lib/fsutil.mjs';
import { PLUGIN_ROOT, findProjectDir, loadConfig } from '../lib/config.mjs';
import { getActiveRunId, loadRun, nextPhase } from '../lib/state.mjs';
import { computeMetrics } from '../lib/metrics.mjs';

const cli = path.join(PLUGIN_ROOT, 'scripts', 'qa.mjs');
const lines = [`QA Orchestrator plugin is active. CLI: node "${cli}" <command> (also exported as $QA_ORCH_CLI). Shared rules: ${path.join(PLUGIN_ROOT, 'references', 'quality-standards.md')}.`];

try {
  const payload = JSON.parse((await readStdin()) || '{}');
  if (process.env.CLAUDE_ENV_FILE) fs.appendFileSync(process.env.CLAUDE_ENV_FILE, `export QA_ORCH_CLI="${cli.replace(/\\/g, '/')}"\n`);
  const projectDir = findProjectDir(payload.cwd || process.cwd());
  const cfg = loadConfig(projectDir);
  if (!cfg.__projectConfigFile) {
    lines.push('This project has no .qa-orchestrator/config.json yet: run `qa init` before validating.');
  } else {
    const runId = getActiveRunId(projectDir);
    if (runId) {
      const run = loadRun(projectDir, runId);
      const m = computeMetrics(run);
      const next = nextPhase(run);
      lines.push(
        `Active validation run: ${run.id} "${run.title}". Next phase: ${next ?? 'none (completed)'}. ` +
          `Scenarios ${m.totals.scenarios} (passed ${m.statusCount.passed}, failed ${m.statusCount.failed}, blocked ${m.statusCount.blocked}, not run ${m.statusCount.not_run}); findings ${m.totals.findings}. ` +
          'To resume, use the qa-orchestrate skill: it continues from the next pending phase without re-creating items that already exist.',
      );
    }
  }
} catch (err) {
  lines.push(`(QA Orchestrator could not read run state: ${err.message})`);
}
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: lines.join('\n') } }));
process.exit(0);
