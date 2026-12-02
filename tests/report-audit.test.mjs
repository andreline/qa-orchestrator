// Metrics, report generation and the independent audit.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as S from '../scripts/lib/state.mjs';
import { computeMetrics } from '../scripts/lib/metrics.mjs';
import { auditRun } from '../scripts/lib/audit.mjs';
import { generateReports, renderHtml } from '../scripts/report/render.mjs';
import { scanText } from '../scripts/lib/secrets.mjs';
import { tempProject, writeFile, FAKE } from './helpers.mjs';

const p = tempProject();
after(p.cleanup);

function sampleRun() {
  const run = S.createRun(p.dir, { title: `Report ${Math.random()}`, source: { type: 'text', ref: String(Math.random()) }, environment: 'staging' }).run;
  ['A', 'B', 'C', 'D'].forEach((t) => S.addRequirement(run, { text: `Requirement ${t}` }));
  S.addScenario(run, { title: 'pass', requirementIds: ['REQ-001'] });
  S.addScenario(run, { title: 'fail', requirementIds: ['REQ-002'] });
  S.addScenario(run, { title: 'blocked', requirementIds: ['REQ-003'] });
  S.addScenario(run, { title: 'not run', requirementIds: ['REQ-003'] });
  const ok = writeFile(p.dir, `ok-${run.id}.png`, `ok ${run.id}`);
  const bad = writeFile(p.dir, `bad-${run.id}.png`, `bad ${run.id}`);
  S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'passed', evidenceFiles: [ok] });
  const f = S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-002', status: 'failed', evidenceFiles: [bad], actual: '<script>alert(1)</script>' }).item;
  S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-003', status: 'blocked', notes: 'env down' });
  S.addFinding(run, { kind: 'defect', severity: 'high', priority: 'P2', severityRationale: 'test severity rationale', priorityRationale: 'test priority rationale', title: 'B is broken', scenarioIds: ['SCN-002'], executionIds: [f.id], requirementIds: ['REQ-002'], expected: 'x', actual: 'y' });
  S.addFinding(run, { kind: 'question', title: 'What should D do?', requirementIds: ['REQ-004'] });
  S.saveRun(p.dir, run);
  return run;
}

describe('metrics', () => {
  test('are computed only from recorded executions', () => {
    const m = computeMetrics(sampleRun());
    assert.deepEqual(m.statusCount, { passed: 1, failed: 1, blocked: 1, skipped: 0, not_run: 1 });
    assert.equal(m.executed, 2);
    assert.equal(m.passRate, 50);
    assert.equal(m.requirementCoverage, 50, 'REQ-001 and REQ-002 exercised; REQ-003 only blocked; REQ-004 uncovered');
    assert.equal(m.requirements.find((r) => r.id === 'REQ-003').coverage, 'planned');
    assert.equal(m.requirements.find((r) => r.id === 'REQ-004').coverage, 'not_covered');
    assert.equal(m.requirements.find((r) => r.id === 'REQ-002').coverage, 'failing');
    assert.equal(m.verdict.code, 'not-ready');
    assert.ok(m.autoRecommendations.some((r) => r.code === 'uncovered' && r.ids.includes('REQ-004')));
  });
  test('an empty run has no verdict instead of a fake one', () => {
    const run = S.createRun(p.dir, { title: 'Empty', source: { type: 'text', ref: 'empty' } }).run;
    const m = computeMetrics(run);
    assert.equal(m.verdict.code, 'no-evidence');
    assert.equal(m.passRate, null);
  });
});

describe('reports', () => {
  test('html, markdown and metrics.json are generated from the same data', () => {
    const run = sampleRun();
    const out = generateReports(p.dir, run);
    const metrics = JSON.parse(fs.readFileSync(out.metrics, 'utf8'));
    const html = fs.readFileSync(out.html, 'utf8');
    const md = fs.readFileSync(out.md, 'utf8');
    assert.equal(metrics.passRate, 50);
    assert.match(html, />50%</);
    assert.match(md, /\| Pass rate \| 50% \|/);
    assert.match(html, /Not ready/);
  });
  test('html escapes content coming from the application under test', () => {
    const run = sampleRun();
    const html = renderHtml(run, computeMetrics(run));
    assert.ok(!html.includes('<script>alert(1)</script>'));
    assert.ok(html.includes('&lt;script&gt;'));
  });
});

describe('audit', () => {
  test('a consistent run passes (with warnings for coverage)', () => {
    const run = sampleRun();
    generateReports(p.dir, run);
    const a = auditRun(p.dir, run);
    assert.equal(a.checks.find((c) => c.id === 'evidence-integrity').status, 'pass');
    assert.equal(a.checks.find((c) => c.id === 'report-consistency').status, 'pass');
    assert.equal(a.status, 'pass-with-warnings');
  });
  test('detects altered and deleted evidence', () => {
    const run = sampleRun();
    const base = S.runDir(p.dir, run.id);
    const [e1, e2] = run.executions.filter((e) => e.evidence.length);
    fs.writeFileSync(path.join(base, e1.evidence[0].path), 'tampered');
    fs.unlinkSync(path.join(base, e2.evidence[0].path));
    const c = auditRun(p.dir, run).checks.find((x) => x.id === 'evidence-integrity');
    assert.equal(c.status, 'fail');
    assert.equal(c.details.length, 2);
  });
  test('detects a passed result whose evidence was stripped from run.json', () => {
    const run = sampleRun();
    run.executions[0].evidence = [];
    const a = auditRun(p.dir, run);
    assert.equal(a.checks.find((x) => x.id === 'evidence-policy').status, 'fail');
    assert.equal(a.status, 'fail');
  });
  test('detects a report whose numbers no longer match the data', () => {
    const run = sampleRun();
    const out = generateReports(p.dir, run);
    const m = JSON.parse(fs.readFileSync(out.metrics, 'utf8'));
    m.passRate = 100;
    fs.writeFileSync(out.metrics, JSON.stringify(m));
    assert.equal(auditRun(p.dir, run).checks.find((x) => x.id === 'report-consistency').status, 'fail');
  });
  test('detects secrets in text evidence', () => {
    const run = sampleRun();
    const log = writeFile(p.dir, `log-${run.id}.log`, `response header x-api: ${FAKE.github}`);
    S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-004', status: 'passed', evidenceFiles: [log] });
    assert.equal(auditRun(p.dir, run).checks.find((x) => x.id === 'no-secrets').status, 'fail');
  });
  test('warns about untriaged failures', () => {
    const run = sampleRun();
    run.findings = run.findings.filter((f) => f.kind !== 'defect');
    assert.equal(auditRun(p.dir, run).checks.find((x) => x.id === 'failures-triaged').status, 'warn');
  });
});

describe('secret scanner', () => {
  test('finds well-known token formats', () => {
    for (const s of Object.values(FAKE)) assert.ok(scanText(`value: ${s}`).length > 0, s.slice(0, 8));
  });
  test('ignores placeholders and env references', () => {
    assert.equal(scanText('password = "${DB_PASSWORD}"').length, 0);
    assert.equal(scanText("api_key: 'your-api-key-here'").length, 0);
    assert.equal(scanText('const token = process.env.GITHUB_TOKEN').length, 0);
  });
  test('flags a hard-coded secret assignment', () => {
    assert.ok(scanText('client_secret = "8f3kq92hd83ks0dk3mf9"').length > 0); // qa-orchestrator:allow-secret (fake value)
  });
});

describe('multi-configuration status and absence claims', () => {
  test('a failure in one browser is not hidden by a later pass in another', async () => {
    const { scenarioStatus } = await import('../scripts/lib/metrics.mjs');
    const run = S.createRun(p.dir, { title: 'Matrix', source: { type: 'text', ref: 'matrix' } }).run;
    S.addRequirement(run, { text: 'After logout the back button must not show protected pages' });
    S.addScenario(run, { title: 'logout back', type: 'security', requirementIds: ['REQ-001'] });
    const a = writeFile(p.dir, 'ff.png', 'firefox');
    const b = writeFile(p.dir, 'cr.png', 'chromium');
    S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'failed', executor: 'playwright/firefox', evidenceFiles: [a], executedAt: '2026-12-01T10:00:00.000Z' });
    S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'passed', executor: 'playwright/chromium', evidenceFiles: [b], executedAt: '2026-12-01T10:05:00.000Z' });
    const st = scenarioStatus(run, 'SCN-001');
    assert.equal(st.status, 'failed');
    assert.equal(st.configurations.length, 2);
    // a newer firefox pass replaces only the firefox result
    const c = writeFile(p.dir, 'ff2.png', 'firefox-2');
    S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'passed', executor: 'playwright/firefox', evidenceFiles: [c], executedAt: '2026-12-01T10:10:00.000Z' });
    assert.equal(scenarioStatus(run, 'SCN-001').status, 'passed');
  });
  test('audit warns when a negative/security requirement is verified by one path in one configuration', () => {
    const run = S.createRun(p.dir, { title: 'Absence', source: { type: 'text', ref: 'absence' } }).run;
    S.addRequirement(run, { text: 'Blocked users must not access the system' });
    S.addScenario(run, { title: 'blocked denied', type: 'negative', requirementIds: ['REQ-001'] });
    const f = writeFile(p.dir, 'abs.png', 'abs');
    S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'passed', executor: 'playwright/chromium', evidenceFiles: [f] });
    assert.equal(auditRun(p.dir, run).checks.find((c) => c.id === 'absence-claims').status, 'warn');
    S.addRecommendation(run, { text: 'Residual risk: only Chromium was exercised', basis: ['REQ-001'] });
    assert.equal(auditRun(p.dir, run).checks.find((c) => c.id === 'absence-claims').status, 'pass');
  });
});

describe('evidence archive (heavy files out of the repository)', () => {
  test('moves non-essential evidence, keeps hashes and a minimum set, and the audit still passes', async () => {
    const os = await import('node:os');
    const run = S.createRun(p.dir, { title: 'Archive', source: { type: 'text', ref: 'archive' } }).run;
    S.addRequirement(run, { text: 'R' });
    S.addScenario(run, { title: 'ok', requirementIds: ['REQ-001'] });
    S.addScenario(run, { title: 'ko', requirementIds: ['REQ-001'] });
    const f = (n, c) => writeFile(p.dir, `arch/${n}`, c);
    S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'passed', evidenceFiles: [f('ok.json', '{"r":1}'), f('ok.png', 'png-ok')] });
    S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-002', status: 'failed', evidenceFiles: [f('ko.json', '{"r":2}'), f('ko-1.png', 'png-ko-1'), f('ko-2.png', 'png-ko-2')] });
    const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-orch-archive-'));
    // default policy keeps every screenshot with its scenario
    const def = S.archiveEvidence(p.dir, run, { dest });
    assert.equal(def.moved, 0, 'screenshots and logs are never archived by default');
    const res = S.archiveEvidence(p.dir, run, { dest, keep: 'failed-screenshots' });
    assert.equal(res.moved, 2, 'passed screenshot and the 2nd failed screenshot');
    const kept = run.executions.flatMap((e) => e.evidence.filter((x) => !x.archived).map((x) => x.type));
    assert.deepEqual(kept.sort(), ['log', 'log', 'screenshot']);
    assert.ok(!JSON.stringify(run).includes(dest), 'destination path is not stored');
    const a = auditRun(p.dir, run);
    assert.equal(a.checks.find((c) => c.id === 'evidence-integrity').status, 'pass');
    assert.equal(a.checks.find((c) => c.id === 'evidence-policy').status, 'pass');
    const html = renderHtml(run, computeMetrics(run));
    assert.match(html, /archived outside the repository/);
    // restore brings them back, verified by hash
    const back = S.restoreEvidence(p.dir, run, { from: dest });
    assert.equal(back.restored, 2);
    assert.ok(run.executions.every((e) => e.evidence.every((x) => !x.archived)));
    assert.equal(auditRun(p.dir, run).checks.find((c) => c.id === 'evidence-integrity').status, 'pass');
  });
});

describe('evidence report (expandable scenarios)', () => {
  test('one card per scenario with expected, actual, HTTP calls, screenshots and linked findings', async () => {
    const { renderEvidence, writeEvidence } = await import('../scripts/report/evidence.mjs');
    const os = await import('node:os');
    const run = S.createRun(p.dir, { title: 'Evidence page', source: { type: 'text', ref: 'evidence-page' }, environment: 'staging' }).run;
    S.addRequirement(run, { text: 'Orders reject negative quantity', source: 'requisitos/Pedidos #1' });
    S.addScenario(run, { title: 'negative quantity', type: 'negative', layer: 'api', requirementIds: ['REQ-001'], expected: '422' });
    S.addScenario(run, { title: 'page shows <b>total</b>', layer: 'web', requirementIds: ['REQ-001'] });
    const call = writeFile(p.dir, 'ev/call.json', JSON.stringify({ runner: 'qa-api-runner', name: 'create', passed: false, request: { method: 'POST', url: 'http://localhost:1/orders', headers: { authorization: '[REDACTED]' }, body: { q: -1 } }, response: { status: 201, headers: {}, body: { id: 1 }, elapsedMs: 12 }, assertions: [{ name: 'status', ok: false, expected: 422, actual: 201 }] }));
    const exe = S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'failed', evidenceFiles: [{ path: call, type: 'log' }], actual: 'status 201' }).item;
    S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-002', status: 'passed', evidenceFiles: [writeFile(p.dir, 'ev/s.png', 'png-ev')] });
    S.addFinding(run, { kind: 'defect', severity: 'critical', priority: 'P1', severityRationale: 'money', priorityRationale: 'now', title: 'Negative accepted', scenarioIds: ['SCN-001'], executionIds: [exe.id], expected: '422', actual: '201' });
    const html = renderEvidence(p.dir, run, { lang: 'pt-BR', owner: 'Pessoa Fictícia' });
    assert.equal((html.match(/<details class="cen"/g) || []).length, 2);
    assert.match(html, /Resultado esperado/);
    assert.match(html, /Resultado obtido/);
    assert.match(html, /method m-post/);
    assert.match(html, /esperado <code>422<\/code> · obtido <code>201<\/code>/);
    assert.match(html, /Severidade: crítica/);
    assert.match(html, /Pessoa Fictícia/);
    assert.ok(!html.includes('<b>total</b>'), 'scenario titles are escaped');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-orch-bundle-'));
    const out = writeEvidence(p.dir, run, { lang: 'en', bundle: dir });
    assert.equal(out.bundle.screenshots, 1);
    assert.ok(fs.existsSync(path.join(dir, 'index.html')));
    assert.match(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), /src="evidence\//);
  });
});

describe('automation and documentation coverage', () => {
  test('importers mark scenarios as automated; documentation is linked or inline; counts reach every report', async () => {
    const { renderEvidence } = await import('../scripts/report/evidence.mjs');
    const { importJUnitReport } = await import('../scripts/integrations/junit.mjs');
    const run = S.createRun(p.dir, { title: 'Auto/doc', source: { type: 'text', ref: 'auto-doc' } }).run;
    S.addRequirement(run, { text: 'R' });
    S.addScenario(run, { title: 'imported from junit', requirementIds: ['REQ-001'] });
    S.addScenario(run, { title: 'manual with doc link', requirementIds: ['REQ-001'] });
    S.addScenario(run, { title: 'inline test case', requirementIds: ['REQ-001'], steps: '1. open', expected: 'it opens' });
    const xml = writeFile(p.dir, 'auto/j.xml', '<testsuite><testcase classname="suite" name="[SCN-001] imported"/></testsuite>');
    importJUnitReport(p.dir, run, p.cfg, xml, { runner: 'maestro' });
    S.linkDocumentation(run, 'SCN-002', { link: 'https://wiki.example.test/case-2', title: 'Case 2', tool: 'wiki' });
    assert.throws(() => S.linkDocumentation(run, 'SCN-002', {}), /--link/);
    const m = computeMetrics(run);
    assert.deepEqual(m.automationCount, { automated: 1, manual: 2 });
    assert.deepEqual(m.documentationCount, { documented: 2, undocumented: 1 });
    const html = renderEvidence(p.dir, run, { lang: 'pt-BR' });
    assert.match(html, /data-auto="1"/);
    assert.match(html, /Automação e documentação/);
    assert.match(html, /href="https:\/\/wiki\.example\.test\/case-2"/);
    assert.match(renderHtml(run, m, null, 'pt-BR'), /Automatizados/);
  });
});
