// Persistence, resume/idempotency and the evidence policy.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as S from '../scripts/lib/state.mjs';
import { tempProject, writeFile, cli } from './helpers.mjs';

const p = tempProject();
after(p.cleanup);

function freshRun(title = 'Login') {
  return S.createRun(p.dir, { title, source: { type: 'text', ref: `${title} spec` }, environment: 'staging' }).run;
}

describe('runs', () => {
  test('same source resumes the same run instead of creating a new one', () => {
    const a = S.createRun(p.dir, { title: 'Resume me', source: { type: 'text', ref: 'abc' } });
    const b = S.createRun(p.dir, { title: 'Resume me', source: { type: 'text', ref: 'abc' } });
    assert.equal(a.resumed, false);
    assert.equal(b.resumed, true);
    assert.equal(a.run.id, b.run.id);
  });
  test('different source creates a different run id', () => {
    const a = S.createRun(p.dir, { title: 'Same title', source: { type: 'text', ref: 'v1' } });
    const b = S.createRun(p.dir, { title: 'Same title', source: { type: 'text', ref: 'v2' } });
    assert.notEqual(a.run.id, b.run.id);
  });
  test('phases advance and nextPhase reports the first pending one', () => {
    const run = freshRun('Phases');
    assert.equal(S.nextPhase(run), 'requirements');
    S.setPhase(run, 'requirements', 'done');
    S.setPhase(run, 'risks', 'skipped');
    assert.equal(S.nextPhase(run), 'strategy');
    assert.throws(() => S.setPhase(run, 'bogus', 'done'), /Invalid phase/);
  });
});

describe('idempotent upserts', () => {
  test('requirements, risks and scenarios are not duplicated on re-run', () => {
    const run = freshRun('Upserts');
    const r1 = S.addRequirement(run, { text: 'Blocked users cannot log in' });
    const r2 = S.addRequirement(run, { text: '  blocked users cannot log in ' });
    assert.equal(r1.item.id, 'REQ-001');
    assert.equal(r2.created, false);
    const k1 = S.addRisk(run, { description: 'Access bypass', impact: 'high', probability: 'high', requirementIds: ['REQ-001'] });
    assert.equal(k1.item.level, 'high');
    assert.equal(S.addRisk(run, { description: 'Access bypass', impact: 'high', probability: 'high' }).created, false);
    S.addScenario(run, { title: 'Blocked login', requirementIds: ['REQ-001'], riskIds: ['RSK-001'] });
    assert.equal(S.addScenario(run, { title: 'Blocked login' }).created, false);
    assert.equal(run.scenarios.length, 1);
  });
  test('rejects references to unknown items and invalid enums', () => {
    const run = freshRun('Refs');
    assert.throws(() => S.addScenario(run, { title: 'x', requirementIds: ['REQ-999'] }), /Unknown requirement/);
    assert.throws(() => S.addScenario(run, { title: 'x', type: 'smoke-ish' }), /Invalid scenario type/);
    assert.throws(() => S.addRisk(run, { description: 'r', impact: 'huge', probability: 'low' }), /Invalid/);
  });
});

describe('evidence policy', () => {
  const run = freshRun('Evidence');
  S.addRequirement(run, { text: 'R' });
  S.addScenario(run, { title: 'S1', requirementIds: ['REQ-001'] });
  S.addScenario(run, { title: 'S2', requirementIds: ['REQ-001'] });

  test('passed without evidence is rejected', () => {
    assert.throws(() => S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'passed' }), /Evidence policy/);
  });
  test('failed without evidence is rejected', () => {
    assert.throws(() => S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'failed' }), /Evidence policy/);
  });
  test('blocked needs a reason, not evidence', () => {
    assert.throws(() => S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-002', status: 'blocked' }), /needs --notes/);
    const r = S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-002', status: 'blocked', notes: 'env down' });
    assert.equal(r.created, true);
  });
  test('evidence is copied, hashed and de-duplicated by fingerprint', () => {
    const f = writeFile(p.dir, 'shot.png', 'fake-png-bytes');
    const a = S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'passed', evidenceFiles: [f], sourceRef: 'pw:1' });
    const b = S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'passed', evidenceFiles: [f], sourceRef: 'pw:1' });
    assert.equal(a.item.evidence[0].type, 'screenshot');
    assert.match(a.item.evidence[0].sha256, /^[a-f0-9]{64}$/);
    assert.ok(fs.existsSync(path.join(S.runDir(p.dir, run.id), a.item.evidence[0].path)));
    assert.equal(b.created, false, 'same execution imported twice is not duplicated');
    assert.equal(run.executions.filter((e) => e.scenarioId === 'SCN-001').length, 1);
  });
  test('missing evidence file is an error, not a silent pass', () => {
    assert.throws(() => S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'passed', evidenceFiles: ['nope.png'] }), /not found/);
  });
  test('latest execution defines the scenario status', () => {
    const f = writeFile(p.dir, 'shot2.png', 'second');
    S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'failed', evidenceFiles: [f], executedAt: '2999-01-01T00:00:00.000Z' });
    assert.equal(S.latestExecution(run, 'SCN-001').status, 'failed');
  });
});

describe('findings', () => {
  const run = freshRun('Findings');
  S.addRequirement(run, { text: 'R' });
  S.addScenario(run, { title: 'S', requirementIds: ['REQ-001'] });
  const ok = writeFile(p.dir, 'ok.png', 'ok');
  const passed = S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'passed', evidenceFiles: [ok] }).item;

  test('a defect cannot point to a passed execution', () => {
    assert.throws(() => S.addFinding(run, { kind: 'defect', severity: 'high', priority: 'P2', severityRationale: 'test severity rationale', priorityRationale: 'test priority rationale', title: 'Bug', executionIds: [passed.id], expected: 'a', actual: 'b' }), /failed execution with evidence/);
  });
  test('a defect needs expected, actual and severity', () => {
    const bad = writeFile(p.dir, 'bad.png', 'bad');
    const failed = S.recordExecution(p.dir, run, p.cfg, { scenarioId: 'SCN-001', status: 'failed', evidenceFiles: [bad] }).item;
    assert.throws(() => S.addFinding(run, { kind: 'defect', title: 'Bug', executionIds: [failed.id], expected: 'a', actual: 'b' }), /Invalid severity/);
    assert.throws(() => S.addFinding(run, { kind: 'defect', severity: 'low', priority: 'P2', severityRationale: 'test severity rationale', priorityRationale: 'test priority rationale', title: 'Bug', executionIds: [failed.id] }), /--expected and --actual/);
    const f = S.addFinding(run, { kind: 'defect', severity: 'low', priority: 'P2', severityRationale: 'test severity rationale', priorityRationale: 'test priority rationale', title: 'Bug', executionIds: [failed.id], scenarioIds: ['SCN-001'], expected: 'a', actual: 'b' });
    assert.equal(f.item.id, 'FND-001');
  });
  test('a question needs no evidence', () => {
    assert.equal(S.addFinding(run, { kind: 'question', title: 'Which message?' }).created, true);
  });
});

describe('CLI', () => {
  test('exit code 2 and a clear message on policy violations', () => {
    const q = tempProject();
    cli(q.dir, ['run', 'new', '--title', 'CLI', '--source', 'text:x']);
    cli(q.dir, ['req', 'add', '--text', 'x']);
    cli(q.dir, ['scenario', 'add', '--title', 'y', '--reqs', 'REQ-001']);
    const r = cli(q.dir, ['result', 'record', '--scenario', 'SCN-001', '--status', 'passed']);
    assert.equal(r.code, 2);
    assert.match(r.stderr, /Evidence policy/);
    q.cleanup();
  });
  test('batch adds everything once and is safe to repeat', () => {
    const q = tempProject();
    cli(q.dir, ['run', 'new', '--title', 'Batch', '--source', 'text:x']);
    const f = writeFile(q.dir, 'items.json', JSON.stringify({ requirements: [{ text: 'A' }, { text: 'B' }] }));
    const first = cli(q.dir, ['batch', '--file', f]).json;
    const second = cli(q.dir, ['batch', '--file', f]).json;
    assert.deepEqual(first.requirements.map((x) => x.created), [true, true]);
    assert.deepEqual(second.requirements.map((x) => x.created), [false, false]);
    q.cleanup();
  });
  test('concurrent writers do not lose updates (lock)', async () => {
    const q = tempProject();
    cli(q.dir, ['run', 'new', '--title', 'Lock', '--source', 'text:x']);
    const { spawn } = await import('node:child_process');
    const { CLI } = await import('./helpers.mjs');
    await Promise.all(
      Array.from({ length: 8 }, (_, i) => new Promise((res) => spawn(process.execPath, [CLI, 'req', 'add', '--text', `Requirement ${i}`], { cwd: q.dir }).on('exit', res))),
    );
    const status = cli(q.dir, ['run', 'status']).json;
    assert.equal(status.totals.requirements, 8);
    q.cleanup();
  });
});

describe('active run fallback', () => {
  test('without an active-run pointer, the only existing run is used', () => {
    const q = tempProject();
    cli(q.dir, ['run', 'new', '--title', 'Only', '--source', 'text:x']);
    fs.unlinkSync(path.join(q.dir, '.qa-orchestrator', 'active-run'));
    assert.match(cli(q.dir, ['run', 'status']).json.id, /only$/);
    cli(q.dir, ['run', 'new', '--title', 'Second', '--source', 'text:y']);
    fs.unlinkSync(path.join(q.dir, '.qa-orchestrator', 'active-run'));
    assert.equal(cli(q.dir, ['run', 'status']).code, 2, 'ambiguous with two runs');
    q.cleanup();
  });
});
