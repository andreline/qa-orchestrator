// Independent, mechanical audit of a run. It does not trust anything the executor wrote:
// it re-hashes evidence, re-computes metrics and compares them with what the report published.
import fs from 'node:fs';
import path from 'node:path';
import { sha256File, readJson } from './fsutil.mjs';
import { runDir, latestExecution } from './state.mjs';
import { computeMetrics, scenarioStatus } from './metrics.mjs';
import { scanText } from './secrets.mjs';

export function auditRun(projectDir, run) {
  const checks = [];
  const add = (id, status, title, details = []) => checks.push({ id, status, title, details });
  const base = runDir(projectDir, run.id);

  // 1. evidence integrity
  const missing = [];
  const tampered = [];
  let archived = 0;
  for (const e of run.executions) {
    for (const ev of e.evidence) {
      const f = path.join(base, ev.path);
      if (ev.archived) {
        // archived evidence lives outside the repository; its hash stays in run.json. If it is present
        // (e.g. restored), it must still match.
        archived++;
        if (fs.existsSync(f) && sha256File(f) !== ev.sha256) tampered.push(`${e.id}: ${ev.path}`);
        continue;
      }
      if (!fs.existsSync(f)) missing.push(`${e.id}: ${ev.path}`);
      else if (sha256File(f) !== ev.sha256) tampered.push(`${e.id}: ${ev.path}`);
    }
  }
  add('evidence-integrity', missing.length || tampered.length ? 'fail' : 'pass', `Evidence files exist and match their recorded SHA-256${archived ? ` (${archived} archived outside the repository, hash kept)` : ''}`, [
    ...missing.map((m) => `missing ${m}`),
    ...tampered.map((t) => `hash mismatch ${t}`),
  ]);

  // 2. evidence policy: every passed/failed result keeps at least one evidence file in place (not archived)
  const noEvidence = run.executions.filter((e) => ['passed', 'failed'].includes(e.status) && e.evidence.filter((ev) => !ev.archived).length === 0);
  add('evidence-policy', noEvidence.length ? 'fail' : 'pass', 'Every passed/failed result has evidence', noEvidence.map((e) => `${e.id} (${e.scenarioId}) is ${e.status} without evidence`));

  // 3. referential integrity
  const ids = (c) => new Set(run[c].map((x) => x.id));
  const req = ids('requirements');
  const scn = ids('scenarios');
  const exe = ids('executions');
  const risk = ids('risks');
  const broken = [];
  run.scenarios.forEach((s) => {
    s.requirementIds.forEach((r) => !req.has(r) && broken.push(`${s.id} -> ${r}`));
    s.riskIds.forEach((r) => !risk.has(r) && broken.push(`${s.id} -> ${r}`));
  });
  run.executions.forEach((e) => !scn.has(e.scenarioId) && broken.push(`${e.id} -> ${e.scenarioId}`));
  run.findings.forEach((f) => {
    f.scenarioIds.forEach((x) => !scn.has(x) && broken.push(`${f.id} -> ${x}`));
    f.executionIds.forEach((x) => !exe.has(x) && broken.push(`${f.id} -> ${x}`));
    f.requirementIds.forEach((x) => !req.has(x) && broken.push(`${f.id} -> ${x}`));
  });
  add('traceability-integrity', broken.length ? 'fail' : 'pass', 'All traceability links point to existing items', broken);

  // 4. defects are backed by failed executions with evidence
  const unbacked = run.findings
    .filter((f) => f.kind === 'defect')
    .filter((f) => !f.executionIds.some((id) => {
      const e = run.executions.find((x) => x.id === id);
      return e && e.status === 'failed' && e.evidence.length;
    }));
  add('defects-backed', unbacked.length ? 'fail' : 'pass', 'Every defect is backed by a failed execution with evidence', unbacked.map((f) => f.id));

  // 5. a failing scenario must be triaged (defect/question/environment) before sign-off
  const failing = run.scenarios.filter((s) => scenarioStatus(run, s.id).status === 'failed');
  const untriaged = failing.filter((s) => !run.findings.some((f) => f.scenarioIds.includes(s.id)));
  add('failures-triaged', untriaged.length ? 'warn' : 'pass', 'Every failing scenario has a classified finding', untriaged.map((s) => `${s.id} ${s.title}`));

  // 6. known-bug scenarios that now pass (the bug may be fixed: needs human confirmation)
  const flipped = run.scenarios.filter((s) => s.knownBug && scenarioStatus(run, s.id).status === 'passed');
  add('known-bug-drift', flipped.length ? 'warn' : 'pass', 'Scenarios marked as known bugs still reproduce', flipped.map((s) => `${s.id} now passes: confirm whether the bug was fixed`));

  // 7. published metrics match a fresh computation
  const metricsFile = path.join(base, 'reports', 'metrics.json');
  if (fs.existsSync(metricsFile)) {
    const published = readJson(metricsFile);
    const fresh = computeMetrics(run);
    const diffs = [];
    for (const k of ['totals', 'statusCount', 'passRate', 'requirementCoverage', 'findingsByKind', 'defectsBySeverity']) {
      if (JSON.stringify(published[k]) !== JSON.stringify(fresh[k])) diffs.push(`${k}: report=${JSON.stringify(published[k])} recomputed=${JSON.stringify(fresh[k])}`);
    }
    if (published.generatedFrom?.updatedAt !== run.updatedAt && !diffs.length) {
      // run changed after the report but numbers are identical: fine
    }
    add('report-consistency', diffs.length ? 'fail' : 'pass', 'Report indicators match a fresh recomputation from run data', diffs);
  } else {
    add('report-consistency', 'warn', 'Report indicators match a fresh recomputation from run data', ['No report generated yet']);
  }

  // 8. secrets in run data and text evidence
  const secretHits = [];
  scanText(JSON.stringify(run, null, 2)).forEach((h) => secretHits.push(`run.json:${h.line} ${h.label}`));
  for (const e of run.executions) {
    for (const ev of e.evidence) {
      if (!['log'].includes(ev.type)) continue;
      const f = path.join(base, ev.path);
      if (!fs.existsSync(f) || fs.statSync(f).size > 5_000_000) continue;
      scanText(fs.readFileSync(f, 'utf8')).forEach((h) => secretHits.push(`${ev.path}:${h.line} ${h.label}`));
    }
  }
  add('no-secrets', secretHits.length ? 'fail' : 'pass', 'No secret-like values in run data or text evidence', secretHits);

  // 9. coverage (informative)
  const m = computeMetrics(run);
  const notCovered = m.requirements.filter((r) => ['not_covered', 'planned'].includes(r.coverage));
  add('coverage', notCovered.length ? 'warn' : 'pass', 'Every requirement was exercised by at least one executed scenario', notCovered.map((r) => `${r.id} (${r.coverage})`));

  // 10. absence claims: a negative/security requirement "verified" by a single passing configuration is weak
  // evidence (one path, one engine, one timing). Not wrong, but it must carry a residual-risk note.
  const weak = m.requirements
    .filter((r) => r.coverage === 'verified')
    .map((r) => {
      const scs = m.scenarios.filter((s) => s.requirementIds.includes(r.id));
      const absence = scs.some((s) => ['negative', 'security'].includes(s.type));
      const configs = new Set(run.executions.filter((e) => scs.some((s) => s.id === e.scenarioId) && e.status === 'passed').map((e) => e.executor));
      const residual = run.recommendations.some((x) => x.basis.includes(r.id) || scs.some((s) => x.basis.includes(s.id))) || run.risks.some((k) => k.requirementIds.includes(r.id) && /residual/i.test(k.description + (k.mitigation || '')));
      return { r, absence, configs, scs, residual };
    })
    .filter((x) => x.absence && (x.configs.size < 2 || x.scs.length < 2) && !x.residual);
  add('absence-claims', weak.length ? 'warn' : 'pass', 'Negative/security requirements are not "verified" by a single path or configuration without a residual-risk note', weak.map((x) => `${x.r.id}: ${x.scs.length} scenario(s), ${x.configs.size} configuration(s) (${[...x.configs].join(', ')})`));

  const status = checks.some((c) => c.status === 'fail') ? 'fail' : checks.some((c) => c.status === 'warn') ? 'pass-with-warnings' : 'pass';
  return { runId: run.id, auditedAt: new Date().toISOString(), status, checks };
}
