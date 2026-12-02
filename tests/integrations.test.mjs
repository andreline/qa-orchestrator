// Integration adapters: Playwright JSON, JUnit XML, the API runner and GitHub issues.
import { test, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import * as S from '../scripts/lib/state.mjs';
import { importPlaywrightReport } from '../scripts/integrations/playwright.mjs';
import { parseJUnit, importJUnitReport } from '../scripts/integrations/junit.mjs';
import { executeSpec, recordApiResults, jsonPath } from '../scripts/integrations/api-runner.mjs';
import { parseIssueRef, fetchIssue, findingToIssueDraft } from '../scripts/integrations/github-issues.mjs';
import { tempProject, writeFile } from './helpers.mjs';

const p = tempProject();
after(p.cleanup);

function runWith(n) {
  const run = S.createRun(p.dir, { title: `Integration ${Math.random()}`, source: { type: 'text', ref: String(Math.random()) } }).run;
  S.addRequirement(run, { text: 'R' });
  for (let i = 1; i <= n; i++) S.addScenario(run, { title: `S${i}`, requirementIds: ['REQ-001'], knownBug: i === 3 ? 'expected-failure' : null });
  return run;
}

describe('Playwright importer', () => {
  const shot = writeFile(p.dir, 'pw/test-results/a/test-finished-1.png', 'png-1');
  const shot2 = writeFile(p.dir, 'pw/test-results/b/test-finished-1.png', 'png-2');
  const shot3 = writeFile(p.dir, 'pw/test-results/c/test-finished-1.png', 'png-3');
  const r = (status, attachments, extra = {}) => ({ projectName: 'chromium', expectedStatus: 'passed', status: 'expected', annotations: [], results: [{ status, duration: 1200, startTime: '2026-12-01T10:00:00.000Z', retry: 0, errors: status === 'failed' ? [{ message: '\u001b[31mExpected: "/login"\u001b[39m\nReceived: "/app"' }] : [], attachments }], ...extra });
  const report = {
    suites: [
      {
        title: 'login.spec.ts',
        file: 'login.spec.ts',
        specs: [
          { title: '[SCN-001] valid login', tests: [r('passed', [{ name: 'screenshot', contentType: 'image/png', path: shot }])] },
          { title: '[SCN-002] suspended account', tests: [r('failed', [{ name: 'screenshot', contentType: 'image/png', path: shot2 }])] },
          { title: '[SCN-003] blocked account (known bug)', tests: [r('failed', [{ name: 'screenshot', contentType: 'image/png', path: shot3 }], { expectedStatus: 'failed', annotations: [{ type: 'fail' }] })] },
          { title: 'test without scenario id', tests: [r('passed', [])] },
        ],
        suites: [{ title: 'nested', specs: [{ title: 'skipped one', tags: ['@SCN-004'], tests: [r('skipped', [])] }] }],
      },
    ],
  };
  const file = writeFile(p.dir, 'pw/results.json', JSON.stringify(report));

  test('maps by [SCN-xxx] and @SCN-xxx, stores screenshots, handles test.fail()', () => {
    const run = runWith(4);
    const sum = importPlaywrightReport(p.dir, run, p.cfg, file);
    assert.equal(sum.imported, 4);
    assert.deepEqual(sum.unmapped, ['login.spec.ts › test without scenario id']);
    const st = (id) => S.latestExecution(run, id);
    assert.equal(st('SCN-001').status, 'passed');
    assert.ok(st('SCN-001').evidence.some((e) => e.type === 'screenshot'));
    assert.equal(st('SCN-002').status, 'failed');
    assert.doesNotMatch(st('SCN-002').actual, /\u001b/, 'ANSI codes stripped');
    assert.equal(st('SCN-003').status, 'failed');
    assert.match(st('SCN-003').notes, /Known bug reproduced/);
    assert.equal(st('SCN-004').status, 'skipped');
    // re-import is idempotent
    const again = importPlaywrightReport(p.dir, run, p.cfg, file);
    assert.equal(again.imported, 0);
    assert.equal(again.duplicates, 4);
  });
});

describe('JUnit importer (Appium/WebdriverIO, Maestro)', () => {
  const xml = `<?xml version="1.0"?><testsuites><testsuite name="mobile">
    <testcase classname="Login" name="[SCN-001] login works" time="3.2"/>
    <testcase classname="Login" name="[SCN-002] blocked user" time="1.1"><failure message="expected error &amp; stay on login">stack</failure></testcase>
    <testcase classname="Login" name="[SCN-003] later" time="0"><skipped/></testcase>
    <testcase classname="Other" name="no id here" time="0.1"/>
  </testsuite></testsuites>`;
  test('parses cases and statuses', () => {
    const cases = parseJUnit(xml);
    assert.equal(cases.length, 4);
    assert.deepEqual(cases.map((c) => c.status), ['passed', 'failed', 'skipped', 'passed']);
    assert.equal(cases[1].message, 'expected error & stay on login');
  });
  test('imports with the report as evidence', () => {
    const run = runWith(3);
    const f = writeFile(p.dir, 'junit/maestro.xml', xml);
    const sum = importJUnitReport(p.dir, run, p.cfg, f, { runner: 'maestro' });
    assert.equal(sum.imported, 3);
    assert.equal(sum.unmapped.length, 1);
    assert.equal(S.latestExecution(run, 'SCN-002').actual, 'expected error & stay on login');
    assert.equal(importJUnitReport(p.dir, run, p.cfg, f, { runner: 'maestro' }).duplicates, 3);
  });
});

describe('API runner', () => {
  let server;
  let base;
  before(async () => {
    server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        res.setHeader('content-type', 'application/json');
        if (req.method === 'POST' && req.url === '/orders') {
          const j = JSON.parse(body || '{}');
          res.statusCode = 201;
          return res.end(JSON.stringify({ id: 'o-1', quantity: j.quantity, total: j.quantity * 10 }));
        }
        if (req.url === '/orders/o-1') return res.end(JSON.stringify({ id: 'o-1', items: [1, 2] }));
        res.statusCode = 404;
        res.end('{}');
      });
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  after(() => server.close());

  test('jsonPath', () => {
    assert.equal(jsonPath({ a: { b: [{ c: 5 }] } }, '$.a.b[0].c'), 5);
    assert.equal(jsonPath({ a: [1, 2, 3] }, '$.a.length'), 3);
  });

  test('runs requests, captures variables, records evidence and redacts auth headers', async () => {
    process.env.QA_TEST_TOKEN = 'dummy-value';
    const spec = writeFile(p.dir, 'api/orders.api.json', JSON.stringify({
      baseUrl: base,
      requests: [
        { scenario: 'SCN-001', name: 'create', method: 'POST', path: '/orders', headers: { authorization: 'Bearer {{env.QA_TEST_TOKEN}}' }, json: { quantity: 2 }, expect: { status: 201, jsonPath: { '$.total': 20 } }, capture: { id: '$.id' } },
        { scenario: 'SCN-001', name: 'read', method: 'GET', path: '/orders/{{id}}', expect: { status: 200, jsonPath: { '$.items.length': 2 } } },
        { scenario: 'SCN-002', name: 'wrong expectation', method: 'GET', path: '/missing', expect: { status: 200 } },
      ],
    }));
    const run = runWith(2);
    const exec = await executeSpec(spec, p.cfg);
    const sum = recordApiResults(p.dir, run, p.cfg, exec);
    assert.equal(sum.passed, 2);
    assert.equal(S.latestExecution(run, 'SCN-001').status, 'passed');
    assert.equal(S.latestExecution(run, 'SCN-001').evidence.length, 2);
    assert.equal(S.latestExecution(run, 'SCN-002').status, 'failed');
    assert.match(S.latestExecution(run, 'SCN-002').actual, /expected 200 got 404/);
    assert.equal(exec.results[0].request.headers.authorization, '[REDACTED]');
  });

  test('refuses hosts that are not authorized', async () => {
    const spec = writeFile(p.dir, 'api/evil.api.json', JSON.stringify({ baseUrl: 'https://not-declared.example.org', requests: [{ path: '/' }] }));
    await assert.rejects(() => executeSpec(spec, p.cfg), /Refusing to run/);
  });
});

describe('GitHub issues', () => {
  test('parses references', () => {
    assert.deepEqual(parseIssueRef('octo/repo#12'), { owner: 'octo', repo: 'repo', number: 12 });
    assert.deepEqual(parseIssueRef('https://github.com/octo/repo/issues/7'), { owner: 'octo', repo: 'repo', number: 7 });
    assert.throws(() => parseIssueRef('nope'), /Invalid issue reference/);
  });
  test('fetches an issue with an optional token (read-only GET)', async () => {
    let seen;
    const fake = async (url, opts) => {
      seen = { url, opts };
      return { ok: true, json: async () => ({ html_url: 'https://github.com/o/r/issues/1', title: 'T', body: 'B', labels: [{ name: 'bug' }], state: 'open' }) };
    };
    const issue = await fetchIssue('o/r#1', { token: 'dummy', fetchImpl: fake });
    assert.equal(issue.title, 'T');
    assert.equal(seen.url, 'https://api.github.com/repos/o/r/issues/1');
    assert.equal(seen.opts.method, undefined, 'GET only');
  });
  test('issue draft contains the evidence trail and never calls an API', () => {
    const run = runWith(1);
    const f = writeFile(p.dir, 'bug.png', 'bug');
    const exe = S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'failed', evidenceFiles: [f] }).item;
    const fnd = S.addFinding(run, { kind: 'defect', severity: 'high', priority: 'P2', severityRationale: 'test severity rationale', priorityRationale: 'test priority rationale', title: 'Broken', scenarioIds: ['SCN-001'], executionIds: [exe.id], requirementIds: ['REQ-001'], expected: 'e', actual: 'a' }).item;
    const d = findingToIssueDraft(run, fnd, { repo: 'o/r' });
    assert.match(d.title, /\[defect\/high\] Broken/);
    assert.match(d.body, /sha256/);
    assert.match(d.command, /^gh issue create --repo o\/r/);
  });
});

describe('evidence privacy', () => {
  test('absolute local paths are removed from imported error messages', async () => {
    const os = await import('node:os');
    const { sanitizeLocalPaths } = await import('../scripts/lib/fsutil.mjs');
    const home = os.homedir();
    const bs = String.fromCharCode(92); // backslash
    const winApp = [home, 'work', 'app', 'tests', 'login.spec.ts'].join(bs);
    const msg = [
      'Error: boom',
      `    at ${winApp}:10:5`,
      `    at ${home.split(bs).join('/')}/x.ts:1`,
      ` "file": "${home.split(bs).join(bs + bs)}${bs}${bs}a.ts"`,
      ` C:${bs}Users${bs}someone${bs}b.ts /home/someone/c.ts`,
    ].join('\n');
    const out = sanitizeLocalPaths(msg, [path.join(home, 'work', 'app')]);
    assert.ok(!out.includes(home), out);
    assert.ok(!out.includes(home.split(bs).join('/')), out);
    assert.ok(!/someone/.test(out), out);
    assert.match(out, /<project>.tests.login\.spec\.ts/);
  });
  test('Playwright importer stores sanitized errors', async () => {
    const os = await import('node:os');
    const run = runWith(1);
    const shotFile = writeFile(p.dir, 'pw2/s.png', 'png-priv');
    const report = { suites: [{ title: 'a', file: 'a.spec.ts', specs: [{ title: '[SCN-001] x', tests: [{ projectName: 'chromium', expectedStatus: 'passed', status: 'unexpected', annotations: [], results: [{ status: 'failed', duration: 1, startTime: '2026-12-01T11:00:00.000Z', retry: 0, errors: [{ message: `Expected x\n at ${path.join(os.homedir(), 'proj', 'a.spec.ts')}:3:1` }], attachments: [{ name: 'screenshot', contentType: 'image/png', path: shotFile }] }] }] }] }] };
    const f = writeFile(p.dir, 'pw2/results.json', JSON.stringify(report));
    importPlaywrightReport(p.dir, run, p.cfg, f);
    const exe = S.latestExecution(run, 'SCN-001');
    assert.ok(!exe.actual.includes(os.homedir()));
    const fs = await import('node:fs');
    const log = exe.evidence.find((e) => e.type === 'log');
    assert.ok(!fs.readFileSync(path.join(S.runDir(p.dir, run.id), log.path), 'utf8').includes(JSON.stringify(os.homedir()).slice(1, -1)));
  });
});
