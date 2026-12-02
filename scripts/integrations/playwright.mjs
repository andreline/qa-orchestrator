// Import a Playwright JSON report (reporter: [['json', { outputFile }]]) into a run.
// Mapping: a test belongs to a scenario when its title or tags contain the scenario id, e.g. "[SCN-003]" or "@SCN-003".
// Known bugs follow the test.fail() convention: the test asserts the CORRECT behaviour and is expected to fail.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { recordExecution, StateError } from '../lib/state.mjs';
import { slugify, sanitizeLocalPaths } from '../lib/fsutil.mjs';

const SCN = /(?:\[|@)(SCN-\d{3,})\]?/;

function* walk(suite, parents = []) {
  for (const spec of suite.specs || []) yield { spec, parents: [...parents, suite.title].filter(Boolean), file: spec.file || suite.file };
  for (const s of suite.suites || []) yield* walk(s, [...parents, suite.title].filter(Boolean));
}

function stripAnsi(s) {
  return String(s || '').replace(/\u001b\[[0-9;]*m/g, '');
}

export function importPlaywrightReport(projectDir, run, cfg, reportFile, { reportBaseDir = path.dirname(reportFile) } = {}) {
  let report;
  try {
    report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
  } catch (err) {
    throw new StateError(`Invalid Playwright JSON report (${path.basename(reportFile)}): ${err.message}. Configure reporter: [['json', { outputFile }]] and re-run.`);
  }
  if (!Array.isArray(report.suites)) throw new StateError(`${path.basename(reportFile)} is not a Playwright JSON report (no "suites").`);
  const summary = { imported: 0, duplicates: 0, unmapped: [], errors: [] };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-orch-pw-'));
  for (const top of report.suites || []) {
    for (const { spec, parents, file } of walk(top)) {
      const label = [...parents, spec.title].join(' › ');
      const m = spec.title.match(SCN) || (spec.tags || []).join(' ').match(SCN);
      if (!m) {
        summary.unmapped.push(label);
        continue;
      }
      const scenarioId = m[1];
      const scenario = run.scenarios.find((x) => x.id === scenarioId);
      if (scenario && !scenario.automation) scenario.automation = { file, test: spec.title, runner: 'playwright' };
      for (const test of spec.tests || []) {
        const result = (test.results || []).at(-1);
        if (!result) continue;
        const expectedFail = test.expectedStatus === 'failed' || (test.annotations || []).some((a) => a.type === 'fail');
        const errors = (result.errors || []).map((e) => sanitizeLocalPaths(stripAnsi(e.message), [projectDir, reportBaseDir])).filter(Boolean);
        let status;
        let notes = null;
        if (result.status === 'skipped') {
          status = 'skipped';
          notes = 'Skipped by the Playwright test definition';
        } else if (result.status === 'interrupted') {
          status = 'blocked';
          notes = 'Run interrupted before the test finished';
        } else if (expectedFail) {
          // test.fail(): assertion of the correct behaviour is expected to fail while the bug exists
          status = result.status === 'passed' ? 'passed' : 'failed';
          notes = result.status === 'passed' ? 'Known-bug test passed: the expected behaviour now holds. Confirm whether the bug was fixed.' : 'Known bug reproduced: the correct behaviour assertion failed as documented (test.fail()).';
        } else {
          status = result.status === 'passed' ? 'passed' : 'failed';
          if (result.status === 'timedOut') notes = 'Timed out';
        }
        // per-test execution log (evidence of the run itself)
        const logFile = path.join(tmp, `${slugify(scenarioId + '-' + test.projectName + '-' + spec.title, 90)}.json`);
        fs.writeFileSync(
          logFile,
          JSON.stringify({ runner: 'playwright', test: label, file, project: test.projectName, expectedStatus: test.expectedStatus, outcome: test.status, result: { status: result.status, durationMs: result.duration, startTime: result.startTime, retry: result.retry }, errors }, null, 2),
        );
        const evidenceFiles = [{ path: logFile, type: 'log', label: 'Playwright result' }];
        for (const a of result.attachments || []) {
          if (!a.path) continue;
          const p = path.isAbsolute(a.path) ? a.path : path.resolve(reportBaseDir, a.path);
          if (fs.existsSync(p)) evidenceFiles.push({ path: p, type: a.contentType?.startsWith('image/') ? 'screenshot' : a.name === 'trace' ? 'trace' : a.contentType?.startsWith('video/') ? 'video' : 'file', label: `${a.name} (${test.projectName})` });
        }
        try {
          const r = recordExecution(projectDir, run, cfg, {
            scenarioId,
            status,
            evidenceFiles,
            executor: `playwright/${test.projectName}`,
            notes,
            actual: errors.length ? errors[0].split('\n').slice(0, 6).join('\n') : null,
            sourceRef: `playwright:${file}:${label}:${test.projectName}:${result.startTime}:${result.retry}`,
            executedAt: result.startTime || undefined,
            durationMs: result.duration ?? null,
          });
          r.created ? summary.imported++ : summary.duplicates++;
        } catch (err) {
          if (!(err instanceof StateError)) throw err;
          summary.errors.push(`${label}: ${err.message}`);
        }
      }
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  return summary;
}
