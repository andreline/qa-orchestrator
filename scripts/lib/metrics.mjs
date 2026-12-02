// Single source of truth for every indicator shown in reports and checked by the audit.
// Reports never compute numbers on their own: they render the object returned here.
import { latestExecutionsByConfiguration, automationOf, documentationOf } from './state.mjs';

// When a scenario ran in several configurations (browsers, devices), its status is the WORST of the latest
// result of each configuration: a failure in one browser is never hidden by a later pass in another.
const SEVERITY_ORDER = ['failed', 'blocked', 'passed', 'skipped', 'not_run'];

export function scenarioStatus(run, scenarioId) {
  const latest = latestExecutionsByConfiguration(run, scenarioId);
  if (!latest.length) return { status: 'not_run', execution: null, configurations: [] };
  const worst = [...latest].sort((a, b) => SEVERITY_ORDER.indexOf(a.status) - SEVERITY_ORDER.indexOf(b.status) || b.executedAt.localeCompare(a.executedAt))[0];
  return { status: worst.status, execution: worst, configurations: latest.map((e) => ({ executor: e.executor, status: e.status, executionId: e.id })) };
}

export function computeMetrics(run) {
  const scenarios = run.scenarios.map((s) => {
    const { status, execution, configurations } = scenarioStatus(run, s.id);
    return { ...s, status, lastExecutionId: execution?.id ?? null, evidenceCount: execution ? execution.evidence.length : 0, configurations, automated: !!automationOf(s), documented: !!documentationOf(s) };
  });
  const by = (arr, k) => arr.reduce((m, x) => ((m[x[k] ?? 'none'] = (m[x[k] ?? 'none'] || 0) + 1), m), {});
  const statusCount = { passed: 0, failed: 0, blocked: 0, skipped: 0, not_run: 0, ...by(scenarios, 'status') };
  const executed = statusCount.passed + statusCount.failed;
  const passRate = executed ? round((statusCount.passed / executed) * 100) : null;
  const executionRate = scenarios.length ? round((executed / scenarios.length) * 100) : null;

  const requirements = run.requirements.map((r) => {
    const linked = scenarios.filter((s) => s.requirementIds.includes(r.id));
    const executedLinked = linked.filter((s) => ['passed', 'failed'].includes(s.status));
    const findings = run.findings.filter((f) => f.requirementIds.includes(r.id) || f.scenarioIds.some((id) => linked.some((s) => s.id === id)));
    let coverage = 'not_covered';
    if (linked.length && !executedLinked.length) coverage = 'planned';
    if (executedLinked.length) coverage = linked.some((s) => s.status === 'failed') ? 'failing' : executedLinked.length === linked.length ? 'verified' : 'partially_verified';
    return { id: r.id, text: r.text, scenarioIds: linked.map((s) => s.id), executedScenarioIds: executedLinked.map((s) => s.id), findingIds: findings.map((f) => f.id), coverage };
  });
  const reqCoverage = { not_covered: 0, planned: 0, partially_verified: 0, verified: 0, failing: 0, ...by(requirements, 'coverage') };
  const exercised = requirements.filter((r) => r.executedScenarioIds.length > 0).length;
  const requirementCoverage = requirements.length ? round((exercised / requirements.length) * 100) : null;

  const findingsByKind = { defect: 0, risk: 0, question: 0, improvement: 0, environment: 0, ...by(run.findings, 'kind') };
  const defects = run.findings.filter((f) => f.kind === 'defect');
  const defectsBySeverity = { critical: 0, high: 0, medium: 0, low: 0, ...by(defects, 'severity') };
  const defectsByPriority = { P1: 0, P2: 0, P3: 0, ...by(defects.filter((d) => d.priority), 'priority') };
  const securityFindings = { question: 0, risk: 0, vulnerability: 0, ...by(run.findings.filter((f) => f.securityClass), 'securityClass') };

  const evidenceFiles = new Set(run.executions.flatMap((e) => e.evidence.map((x) => x.path))).size;
  const blockers = scenarios.filter((s) => s.status === 'blocked').map((s) => ({ scenarioId: s.id, title: s.title, notes: run.executions.find((e) => e.id === s.lastExecutionId)?.notes }));

  // Verdict and recommendations are language-neutral codes; scripts/lib/i18n.mjs renders them.
  const openDefects = defects.filter((f) => f.status !== 'closed');
  let verdict = { code: 'ready' };
  if (!executed) verdict = { code: 'no-evidence' };
  else if (openDefects.some((f) => ['critical', 'high'].includes(f.severity)) || statusCount.blocked) verdict = { code: 'not-ready' };
  else if (statusCount.failed || statusCount.not_run || (requirementCoverage ?? 0) < 100) verdict = { code: 'caveats' };

  return {
    generatedFrom: { runId: run.id, updatedAt: run.updatedAt },
    verdict,
    totals: {
      requirements: run.requirements.length,
      risks: run.risks.length,
      scenarios: scenarios.length,
      executions: run.executions.length,
      findings: run.findings.length,
      evidenceFiles,
    },
    statusCount,
    executed,
    passRate,
    executionRate,
    requirementCoverage,
    reqCoverage,
    findingsByKind,
    defectsBySeverity,
    defectsByPriority,
    automationCount: { automated: scenarios.filter((s) => s.automated).length, manual: scenarios.filter((s) => !s.automated).length },
    documentationCount: { documented: scenarios.filter((s) => s.documented).length, undocumented: scenarios.filter((s) => !s.documented).length },
    securityFindings,
    risksByLevel: { high: 0, medium: 0, low: 0, ...by(run.risks, 'level') },
    scenarioTypes: by(scenarios, 'type'),
    layers: by(scenarios, 'layer'),
    blockers,
    scenarios,
    requirements,
    autoRecommendations: autoRecommendations(run, { requirements, scenarios, statusCount, defectsBySeverity }),
  };
}

function autoRecommendations(run, m) {
  const out = [];
  const ids = (xs) => xs.map((x) => x.id).join(', ');
  const uncovered = m.requirements.filter((r) => r.coverage === 'not_covered');
  if (uncovered.length) out.push({ code: 'uncovered', n: uncovered.length, ids: ids(uncovered) });
  const planned = m.requirements.filter((r) => r.coverage === 'planned');
  if (planned.length) out.push({ code: 'planned', n: planned.length, ids: ids(planned) });
  if (m.statusCount.blocked) out.push({ code: 'blocked', n: m.statusCount.blocked });
  const sev = m.defectsBySeverity;
  if (sev.critical || sev.high) out.push({ code: 'severe-defects', n: sev.critical + sev.high });
  const risks = run.findings.filter((f) => f.kind === 'risk' && f.status === 'open');
  if (risks.length) out.push({ code: 'observed-risks', n: risks.length, ids: ids(risks) });
  const questions = run.findings.filter((f) => f.kind === 'question' && f.status === 'open');
  if (questions.length) out.push({ code: 'questions', n: questions.length, ids: ids(questions) });
  const highRiskUntested = run.risks.filter((r) => r.level === 'high' && !m.scenarios.some((s) => s.riskIds.includes(r.id) && ['passed', 'failed'].includes(s.status)));
  if (highRiskUntested.length) out.push({ code: 'high-risk-untested', n: highRiskUntested.length, ids: ids(highRiskUntested) });
  return out;
}

function round(n) {
  return Math.round(n * 10) / 10;
}
