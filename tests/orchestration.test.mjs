// End-to-end orchestration through the real CLI (as skills and agents call it): a full quality cycle,
// an interrupted run that is resumed, duplicate prevention, report integrity, language and error handling.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import path from 'node:path';
import { tempProject, writeFile, cli } from './helpers.mjs';

// The fake API runs in its own process: the CLI is called synchronously, which would block a server
// living in this test process.
const SERVER = `
const http = require('http');
const s = http.createServer((req, res) => {
  res.setHeader('content-type', 'application/json');
  if (req.url === '/health') return res.end('{"status":"ok"}');
  if (req.url === '/orders' && req.method === 'POST') { res.statusCode = 201; return res.end('{"id":"o-1","total":-10}'); }
  res.statusCode = 404; res.end('{}');
});
s.listen(0, '127.0.0.1', () => console.log(s.address().port));`;
let server;
let port;
before(async () => {
  const { spawn } = await import('node:child_process');
  server = spawn(process.execPath, ['-e', SERVER]);
  port = await new Promise((resolve) => server.stdout.once('data', (d) => resolve(Number(String(d).trim()))));
});
after(() => server.kill());

function playwrightReport(dir, results) {
  const specs = results.map(([id, status], i) => {
    const shot = writeFile(dir, `pw/shots/${id}.png`, `png-${id}-${status}`);
    return {
      title: `[${id}] scenario ${i + 1}`,
      tests: [{ projectName: 'chromium', expectedStatus: 'passed', status: status === 'passed' ? 'expected' : 'unexpected', annotations: [], results: [{ status, duration: 100, startTime: `2026-12-01T10:00:0${i}.000Z`, retry: 0, errors: status === 'failed' ? [{ message: 'Expected visible' }] : [], attachments: [{ name: 'screenshot', contentType: 'image/png', path: shot }] }] }],
    };
  });
  return writeFile(dir, 'pw/results.json', JSON.stringify({ suites: [{ title: 'a.spec.ts', file: 'a.spec.ts', specs }] }));
}

describe('full quality cycle through the CLI', () => {
  const p = tempProject({ envs: { local: 'http://127.0.0.1:1' } });
  after(p.cleanup);
  const run = (...a) => {
    const r = cli(p.dir, a);
    assert.equal(r.code, 0, `${a.join(' ')}\n${r.stderr}`);
    return r.json;
  };

  test('intake → requirements → risks → design → web + API execution → triage → report → audit', () => {
    writeFile(p.dir, 'story.md', '# Orders\n1. Health endpoint answers ok\n2. Orders never have a negative total\n3. Users see their order list');
    const created = run('run', 'new', '--title', 'Orders', '--source', 'file:story.md', '--env', 'local');
    assert.equal(created.resumed, false);
    assert.equal(created.nextPhase, 'requirements');

    writeFile(p.dir, 'items.json', JSON.stringify({ requirements: [{ text: 'Health endpoint answers ok' }, { text: 'Orders never have a negative total' }, { text: 'Users see their order list' }] }));
    run('batch', '--file', 'items.json');
    run('run', 'phase', 'requirements', 'done');
    run('risk', 'add', '--description', 'Money miscalculated', '--impact', 'high', '--probability', 'medium', '--reqs', 'REQ-002');
    run('run', 'phase', 'risks', 'done');
    run('run', 'phase', 'strategy', 'done', '--notes', 'web + api');
    writeFile(p.dir, 'scn.json', JSON.stringify({ scenarios: [
      { title: 'Health ok', layer: 'api', requirementIds: ['REQ-001'] },
      { title: 'Negative total rejected', layer: 'api', type: 'negative', priority: 'P1', requirementIds: ['REQ-002'], riskIds: ['RSK-001'] },
      { title: 'Order list visible', layer: 'web', requirementIds: ['REQ-003'] },
      { title: 'Order list empty state', layer: 'web', requirementIds: ['REQ-003'] },
    ] }));
    run('batch', '--file', 'scn.json');
    run('run', 'phase', 'design', 'done');

    // API execution (the fake server returns a negative total: SCN-002 must fail)
    writeFile(p.dir, 'orders.api.json', JSON.stringify({ baseUrl: `http://127.0.0.1:${port}`, requests: [
      { scenario: 'SCN-001', method: 'GET', path: '/health', expect: { status: 200, jsonPath: { '$.status': 'ok' } } },
      { scenario: 'SCN-002', method: 'POST', path: '/orders', json: { qty: -1 }, expect: { status: 422 } },
    ] }));
    // the project allows any port on local hosts
    const api = run('api-run', 'orders.api.json');
    assert.equal(api.passed, 1, JSON.stringify(api));
    // web execution: SCN-003 passed, SCN-004 failed
    const report = playwrightReport(p.dir, [['SCN-003', 'passed'], ['SCN-004', 'failed']]);
    const imp = run('import', 'playwright', '--report', report);
    assert.equal(imp.imported, 2);
    run('run', 'phase', 'execution', 'done');

    const next = run('next');
    assert.deepEqual(next.failingUntriaged.sort(), ['SCN-002', 'SCN-004']);
    const st = run('run', 'status');
    const exe = (sc) => JSON.parse(fs.readFileSync(path.join(p.dir, '.qa-orchestrator', 'runs', st.id, 'run.json'), 'utf8')).executions.find((e) => e.scenarioId === sc).id;
    run('finding', 'add', '--kind', 'defect', '--severity', 'critical', '--priority', 'P1', '--title', 'Negative order total accepted', '--scenarios', 'SCN-002', '--executions', exe('SCN-002'), '--reqs', 'REQ-002',
      '--expected', '422', '--actual', '201 with total -10', '--severity-rationale', 'Money calculation error', '--priority-rationale', 'Blocks release');
    run('finding', 'add', '--kind', 'question', '--title', 'Is the empty state required?', '--scenarios', 'SCN-004', '--reqs', 'REQ-003');
    run('run', 'phase', 'triage', 'done');
    assert.deepEqual(run('next').failingUntriaged, []);

    const rep = run('report');
    assert.equal(rep.verdict, 'Not ready');
    const audit = cli(p.dir, ['audit']);
    assert.equal(audit.code, 0, audit.stdout);
    assert.equal(audit.json.checks.find((c) => c.id === 'report-consistency').status, 'pass');
    assert.equal(audit.json.checks.find((c) => c.id === 'evidence-integrity').status, 'pass');
  });

  test('the same cycle renders in Portuguese on request, with identical numbers', () => {
    const en = run('report', '--lang', 'en');
    const enMetrics = JSON.parse(fs.readFileSync(en.metrics, 'utf8'));
    const pt = run('report', '--lang', 'pt-BR');
    const ptMetrics = JSON.parse(fs.readFileSync(pt.metrics, 'utf8'));
    assert.equal(pt.verdict, 'Não liberar');
    const html = fs.readFileSync(pt.html, 'utf8');
    assert.match(html, /<html lang="pt-BR">/);
    assert.match(html, /Relatório de qualidade/);
    assert.match(html, /Rastreabilidade/);
    for (const k of ['totals', 'statusCount', 'passRate', 'requirementCoverage', 'findingsByKind', 'defectsBySeverity']) assert.deepEqual(ptMetrics[k], enMetrics[k], k);
    assert.match(fs.readFileSync(pt.md, 'utf8'), /\| Taxa de aprovação \|/);
  });
});

describe('interrupted run is resumed without duplicates', () => {
  test('re-running every step after a crash keeps a single copy of everything', () => {
    const p = tempProject();
    const go = (...a) => cli(p.dir, a);
    writeFile(p.dir, 'req.md', 'Login requirement');
    const first = go('run', 'new', '--title', 'Crash', '--source', 'file:req.md').json;
    writeFile(p.dir, 'half.json', JSON.stringify({ requirements: [{ text: 'A' }], scenarios: [] }));
    go('batch', '--file', 'half.json');
    // "crash" here; a new session starts and replays the whole plan
    fs.unlinkSync(path.join(p.dir, '.qa-orchestrator', 'active-run'));
    const resumed = go('run', 'new', '--title', 'Crash', '--source', 'file:req.md').json;
    assert.equal(resumed.resumed, true);
    assert.equal(resumed.runId, first.runId);
    writeFile(p.dir, 'all.json', JSON.stringify({ requirements: [{ text: 'A' }, { text: 'B' }], scenarios: [{ title: 'S1', requirementIds: ['REQ-001'] }, { title: 'S2', requirementIds: ['REQ-002'] }] }));
    go('batch', '--file', 'all.json');
    go('batch', '--file', 'all.json');
    const rpt = playwrightReport(p.dir, [['SCN-001', 'passed'], ['SCN-002', 'failed']]);
    go('import', 'playwright', '--report', rpt);
    const again = go('import', 'playwright', '--report', rpt).json;
    assert.equal(again.duplicates, 2);
    const s = go('run', 'status').json;
    assert.equal(s.totals.requirements, 2);
    assert.equal(s.totals.scenarios, 2);
    assert.equal(s.totals.executions, 2);
    assert.equal(go('run', 'list').json.length, 1);
    p.cleanup();
  });
});

describe('integration failures are reported, never turned into results', () => {
  const p = tempProject({ envs: { local: 'http://127.0.0.1:1' } });
  after(p.cleanup);
  cli(p.dir, ['run', 'new', '--title', 'Errors', '--source', 'text:x']);
  cli(p.dir, ['req', 'add', '--text', 'x']);
  cli(p.dir, ['scenario', 'add', '--title', 'api', '--layer', 'api', '--reqs', 'REQ-001']);

  test('unreachable service → blocked with a reason (environment), not failed', () => {
    writeFile(p.dir, 'down.api.json', JSON.stringify({ baseUrl: 'http://127.0.0.1:9', requests: [{ scenario: 'SCN-001', path: '/health', timeoutMs: 2000, expect: { status: 200 } }] }));
    const r = cli(p.dir, ['api-run', 'down.api.json']);
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.json.recorded[0], /blocked/);
  });
  test('malformed Playwright report → clear error, nothing recorded', () => {
    writeFile(p.dir, 'bad.json', '{ not json');
    const r = cli(p.dir, ['import', 'playwright', '--report', 'bad.json']);
    assert.equal(r.code, 2);
    assert.match(r.stderr, /Invalid Playwright JSON report/);
    writeFile(p.dir, 'other.json', '{"hello":1}');
    assert.match(cli(p.dir, ['import', 'playwright', '--report', 'other.json']).stderr, /not a Playwright JSON report/);
  });
  test('malformed JUnit report → clear error', () => {
    writeFile(p.dir, 'bad.xml', '<html>nope</html>');
    assert.match(cli(p.dir, ['import', 'junit', '--report', 'bad.xml']).stderr, /not a JUnit XML report/);
  });
  test('missing report file → clear error', () => {
    assert.match(cli(p.dir, ['import', 'playwright', '--report', 'nope.json']).stderr, /Report not found/);
  });
  test('undeclared environment for a run → refused', () => {
    assert.match(cli(p.dir, ['run', 'new', '--title', 'X', '--source', 'text:y', '--env', 'production']).stderr, /not declared as allowed/);
  });
  test('unknown command → help hint, exit 2', () => {
    const r = cli(p.dir, ['frobnicate']);
    assert.equal(r.code, 2);
    assert.match(r.stderr, /Unknown command/);
  });
  test('after all those errors the run is still consistent', () => {
    const status = cli(p.dir, ['run', 'status']).json;
    assert.equal(status.totals.executions, 1);
    assert.equal(cli(p.dir, ['audit']).json.checks.find((c) => c.id === 'traceability-integrity').status, 'pass');
  });
});

describe('severity, priority and security grading', () => {
  const p = tempProject();
  after(p.cleanup);
  cli(p.dir, ['run', 'new', '--title', 'Sec', '--source', 'text:x']);
  cli(p.dir, ['req', 'add', '--text', 'Login errors must not reveal which accounts exist']);
  cli(p.dir, ['scenario', 'add', '--title', 'enumeration', '--type', 'security', '--reqs', 'REQ-001']);
  const ev = writeFile(p.dir, 'shot.png', 'enumeration-evidence');
  cli(p.dir, ['result', 'record', '--scenario', 'SCN-001', '--status', 'passed', '--evidence', ev]);

  test('a defect without priority or rationales is refused', () => {
    const r = cli(p.dir, ['finding', 'add', '--kind', 'defect', '--severity', 'high', '--title', 'x', '--executions', 'EXE-001', '--expected', 'a', '--actual', 'b']);
    assert.equal(r.code, 2);
    assert.match(r.stderr, /--priority/);
  });
  test('security question / observed risk / proven vulnerability are distinguished', () => {
    const q = cli(p.dir, ['finding', 'add', '--kind', 'question', '--tags', 'security', '--title', 'Should the message differ?']).json.item;
    assert.equal(q.securityClass, 'question');
    assert.match(cli(p.dir, ['finding', 'add', '--kind', 'risk', '--tags', 'security', '--title', 'Registration reveals e-mails', '--rationale', 'r']).stderr, /must reference an execution/);
    const r = cli(p.dir, ['finding', 'add', '--kind', 'risk', '--tags', 'security', '--severity', 'medium', '--priority', 'P2', '--title', 'Registration reveals e-mails', '--executions', 'EXE-001', '--rationale', 'Observed, not exploited at scale']).json.item;
    assert.equal(r.securityClass, 'risk');
    // a vulnerability needs a FAILED security scenario: the passed execution is not enough
    assert.match(cli(p.dir, ['finding', 'add', '--kind', 'defect', '--tags', 'security', '--severity', 'high', '--priority', 'P1', '--severity-rationale', 's', '--priority-rationale', 'p', '--title', 'Enumeration', '--executions', 'EXE-001', '--expected', 'e', '--actual', 'a']).stderr, /failed execution/);
    const rep = cli(p.dir, ['report', '--lang', 'pt-BR']).json;
    const html = fs.readFileSync(rep.html, 'utf8');
    assert.match(html, /Avaliação de segurança/);
    assert.match(html, /Dúvida de segurança/);
    assert.match(html, /Risco de segurança identificado/);
    const m = JSON.parse(fs.readFileSync(rep.metrics, 'utf8'));
    assert.deepEqual(m.securityFindings, { question: 1, risk: 1, vulnerability: 0 });
  });
});
