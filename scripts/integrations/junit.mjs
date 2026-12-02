// Import a JUnit XML report. This is the common output of WebdriverIO/Appium (@wdio/junit-reporter),
// Maestro (`maestro test --format junit`), pytest, Jest and many other runners.
// Mapping: the testcase name (or classname) must contain the scenario id, e.g. "[SCN-007] ...".
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { recordExecution, StateError } from '../lib/state.mjs';
import { sha256File, slugify, sanitizeLocalPaths } from '../lib/fsutil.mjs';

const SCN = /(SCN-\d{3,})/;

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? decode(m[1]) : null;
}

function decode(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

export function parseJUnit(xml) {
  const cases = [];
  const re = /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g;
  let m;
  while ((m = re.exec(xml))) {
    const head = `<testcase${m[1]}>`;
    const body = m[3] || '';
    const failure = body.match(/<(failure|error)\b([^>]*)>?([\s\S]*?)(<\/\1>|$)/);
    const skipped = /<skipped\b/.test(body);
    cases.push({
      name: attr(head, 'name') || '',
      classname: attr(head, 'classname') || '',
      time: Number(attr(head, 'time') || 0),
      status: failure ? 'failed' : skipped ? 'skipped' : 'passed',
      message: failure ? decode(attr(`<x${failure[2]}>`, 'message') || failure[3].replace(/<!\[CDATA\[|\]\]>/g, '').trim()).slice(0, 2000) : null,
    });
  }
  return cases;
}

export function importJUnitReport(projectDir, run, cfg, reportFile, { runner = 'junit', attachments = [] } = {}) {
  const xml = fs.readFileSync(reportFile, 'utf8');
  if (!/<testsuites?[\s>]|<testcase[\s>]/.test(xml)) throw new StateError(`${path.basename(reportFile)} is not a JUnit XML report (no <testsuite>/<testcase>).`);
  const fileHash = sha256File(reportFile);
  const summary = { imported: 0, duplicates: 0, unmapped: [], errors: [] };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-orch-junit-'));
  for (const c of parseJUnit(xml)) {
    const m = c.name.match(SCN) || c.classname.match(SCN);
    if (!m) {
      summary.unmapped.push(`${c.classname} › ${c.name}`);
      continue;
    }
    const scenario = run.scenarios.find((x) => x.id === m[1]);
    if (scenario && !scenario.automation) scenario.automation = { file: c.classname || path.basename(reportFile), test: c.name, runner };
    const logFile = path.join(tmp, `${slugify(m[1] + '-' + c.name, 80)}.json`);
    fs.writeFileSync(logFile, sanitizeLocalPaths(JSON.stringify({ runner, report: path.basename(reportFile), reportSha256: fileHash, testcase: c }, null, 2), [projectDir]));
    try {
      const r = recordExecution(projectDir, run, cfg, {
        scenarioId: m[1],
        status: c.status,
        evidenceFiles: [{ path: logFile, type: 'log', label: `${runner} testcase result` }, { path: reportFile, type: 'log', label: `${runner} JUnit report` }, ...attachments],
        executor: runner,
        notes: c.status === 'skipped' ? `Skipped in ${runner} report` : null,
        actual: sanitizeLocalPaths(c.message, [projectDir]),
        sourceRef: `junit:${fileHash}:${c.classname}:${c.name}`,
        durationMs: Math.round(c.time * 1000),
      });
      r.created ? summary.imported++ : summary.duplicates++;
    } catch (err) {
      if (!(err instanceof StateError)) throw err;
      summary.errors.push(`${c.name}: ${err.message}`);
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  return summary;
}
