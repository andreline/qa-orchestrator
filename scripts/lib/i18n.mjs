// Report language support. Metrics stay language-neutral (codes); this module turns them into text.
// Supported: 'en' and 'pt-BR'. Unknown languages fall back to English.

const STR = {
  en: {
    qualityReport: 'Quality report', verdict: 'Verdict', source: 'Source', environment: 'Environment', profiles: 'Profiles', dataUpdated: 'Data updated',
    scenarios: 'Scenarios', executed: 'executed', passRate: 'Pass rate', ofExecuted: 'of executed scenarios', reqExercised: 'Requirements exercised',
    reqExercisedSub: '{a} of {b} have an executed scenario', defects: 'Defects', criticalHigh: 'critical/high', openQuestions: 'Open questions', forProduct: 'for product/dev',
    blocked: 'Blocked', evidenceFiles: 'Evidence files', shaTracked: 'SHA-256 tracked', executionStatus: 'Execution status', requirementCoverage: 'Requirement coverage',
    recommendations: 'Recommendations', none: 'None.', blockers: 'Blockers', traceability: 'Traceability: requirements → scenarios → findings',
    requirement: 'Requirement', coverage: 'Coverage', findings: 'Findings', scenariosAndResults: 'Scenarios and results', scenario: 'Scenario', type: 'Type',
    req: 'Req.', latestResult: 'Latest result', evidence: 'Evidence', profile: 'Profile', knownBug: 'Known bug: asserts the correct behaviour (expected to fail)',
    expected: 'Expected', actual: 'Actual', steps: 'Steps', triageRationale: 'Triage rationale', severityRationale: 'Why this severity', priorityRationale: 'Why this priority',
    noFindings: 'No findings recorded.', risks: 'Risks', risk: 'Risk', level: 'Level', impact: 'impact', probability: 'probability', screenshotEvidence: 'Screenshot evidence',
    audit: 'Independent audit', auditedAt: 'Audited at', computed: 'Computed from run data', analyst: 'Analyst', basedOn: 'based on', security: 'Security',
    securityTitle: 'Security assessment', securityIntro: 'Graded by what was actually demonstrated.', priority: 'priority', severity: 'severity',
    footer: 'Every indicator on this page is computed from <code>run.json</code> (sha256 {sha}…) by QA Orchestrator. Results come only from recorded executions; scenarios without execution are shown as <i>Not run</i>.',
    indicator: 'Indicator', value: 'Value', run: 'Run', allComputed: 'All indicators were computed from run.json by QA Orchestrator.',
    executedPF: 'Executed (passed + failed)', statusLine: 'Passed / Failed / Blocked / Skipped / Not run', defectsSev: 'Defects (critical/high/medium/low)',
    defectsPrio: 'Defects by priority (P1/P2/P3)', otherFindings: 'Risks / Questions / Improvements / Environment', links: 'Links', rationale: 'Rationale', result: 'Result', execution: 'Execution',
  },
  'pt-BR': {
    qualityReport: 'Relatório de qualidade', verdict: 'Veredito', source: 'Fonte', environment: 'Ambiente', profiles: 'Perfis', dataUpdated: 'Dados atualizados em',
    scenarios: 'Cenários', executed: 'executados', passRate: 'Taxa de aprovação', ofExecuted: 'dos cenários executados', reqExercised: 'Requisitos exercitados',
    reqExercisedSub: '{a} de {b} têm cenário executado', defects: 'Defeitos', criticalHigh: 'críticos/altos', openQuestions: 'Dúvidas abertas', forProduct: 'para produto/dev',
    blocked: 'Bloqueados', evidenceFiles: 'Evidências', shaTracked: 'com SHA-256', executionStatus: 'Status da execução', requirementCoverage: 'Cobertura dos requisitos',
    recommendations: 'Recomendações', none: 'Nenhuma.', blockers: 'Bloqueios', traceability: 'Rastreabilidade: requisitos → cenários → achados',
    requirement: 'Requisito', coverage: 'Cobertura', findings: 'Achados', scenariosAndResults: 'Cenários e resultados', scenario: 'Cenário', type: 'Tipo',
    req: 'Req.', latestResult: 'Último resultado', evidence: 'Evidências', profile: 'Perfil', knownBug: 'Bug conhecido: afirma o comportamento correto (falha esperada)',
    expected: 'Esperado', actual: 'Obtido', steps: 'Passos', triageRationale: 'Justificativa da triagem', severityRationale: 'Por que esta severidade', priorityRationale: 'Por que esta prioridade',
    noFindings: 'Nenhum achado registrado.', risks: 'Riscos', risk: 'Risco', level: 'Nível', impact: 'impacto', probability: 'probabilidade', screenshotEvidence: 'Evidências em screenshot',
    audit: 'Auditoria independente', auditedAt: 'Auditado em', computed: 'Calculada a partir dos dados', analyst: 'Analista', basedOn: 'com base em', security: 'Segurança',
    securityTitle: 'Avaliação de segurança', securityIntro: 'Graduada pelo que foi efetivamente demonstrado.', priority: 'prioridade', severity: 'severidade',
    footer: 'Todos os indicadores desta página são calculados a partir de <code>run.json</code> (sha256 {sha}…) pelo QA Orchestrator. Resultados vêm apenas de execuções registradas; cenários sem execução aparecem como <i>Não executado</i>.',
    indicator: 'Indicador', value: 'Valor', run: 'Execução', allComputed: 'Todos os indicadores foram calculados a partir de run.json pelo QA Orchestrator.',
    executedPF: 'Executados (aprovados + reprovados)', statusLine: 'Aprovados / Reprovados / Bloqueados / Ignorados / Não executados', defectsSev: 'Defeitos (crítico/alto/médio/baixo)',
    defectsPrio: 'Defeitos por prioridade (P1/P2/P3)', otherFindings: 'Riscos / Dúvidas / Melhorias / Ambiente', links: 'Vínculos', rationale: 'Justificativa', result: 'Resultado', execution: 'Execução',
  },
};

const ENUMS = {
  en: {
    status: { passed: 'Passed', failed: 'Failed', blocked: 'Blocked', skipped: 'Skipped', not_run: 'Not run' },
    coverage: { verified: 'Verified', partially_verified: 'Partially verified', failing: 'Failing', planned: 'Planned, not run', not_covered: 'Not covered' },
    kind: { defect: 'Defects', risk: 'Observed risks', question: 'Questions', improvement: 'Improvements', environment: 'Environment problems' },
    severity: { critical: 'critical', high: 'high', medium: 'medium', low: 'low' },
    securityClass: { question: 'Security question', risk: 'Identified security risk', vulnerability: 'Proven vulnerability' },
    securityClassHelp: {
      question: 'A doubt about the requirement or design. Nothing was observed yet.',
      risk: 'An exposure was observed with evidence, but exploitation or harm was not demonstrated.',
      vulnerability: 'Exploitation was demonstrated by a failed security scenario.',
    },
    verdict: {
      ready: ['Ready', 'All planned scenarios were executed and passed, and every requirement was exercised.'],
      'no-evidence': ['No verdict', 'No scenario has been executed with evidence yet.'],
      'not-ready': ['Not ready', 'Open critical/high defects or blocked scenarios.'],
      caveats: ['Ready with caveats', 'There are failures, scenarios not run or requirements not exercised. See recommendations.'],
    },
    rec: {
      uncovered: '{n} requirement(s) have no scenario yet: {ids}.',
      planned: '{n} requirement(s) have scenarios that were not executed: {ids}.',
      blocked: '{n} scenario(s) are blocked; resolve the blockers before sign-off.',
      'severe-defects': '{n} critical/high defect(s) open: release is not recommended until they are fixed or formally accepted.',
      'observed-risks': '{n} observed risk(s) need a decision (accept, mitigate or investigate further): {ids}.',
      questions: '{n} open question(s) need an answer from product/development: {ids}.',
      'high-risk-untested': 'High risk(s) without executed scenarios: {ids}.',
    },
  },
  'pt-BR': {
    status: { passed: 'Aprovado', failed: 'Reprovado', blocked: 'Bloqueado', skipped: 'Ignorado', not_run: 'Não executado' },
    coverage: { verified: 'Verificado', partially_verified: 'Parcialmente verificado', failing: 'Com falha', planned: 'Planejado, não executado', not_covered: 'Sem cobertura' },
    kind: { defect: 'Defeitos', risk: 'Riscos observados', question: 'Dúvidas', improvement: 'Melhorias', environment: 'Problemas de ambiente' },
    severity: { critical: 'crítica', high: 'alta', medium: 'média', low: 'baixa' },
    securityClass: { question: 'Dúvida de segurança', risk: 'Risco de segurança identificado', vulnerability: 'Vulnerabilidade comprovada' },
    securityClassHelp: {
      question: 'Dúvida sobre o requisito ou o desenho. Nada foi observado ainda.',
      risk: 'Uma exposição foi observada com evidência, mas a exploração ou o dano não foram demonstrados.',
      vulnerability: 'A exploração foi demonstrada por um cenário de segurança que falhou.',
    },
    verdict: {
      ready: ['Pronto', 'Todos os cenários planejados foram executados e aprovados, e todos os requisitos foram exercitados.'],
      'no-evidence': ['Sem veredito', 'Nenhum cenário foi executado com evidência ainda.'],
      'not-ready': ['Não liberar', 'Há defeitos críticos/altos abertos ou cenários bloqueados.'],
      caveats: ['Liberar com ressalvas', 'Há falhas, cenários não executados ou requisitos não exercitados. Veja as recomendações.'],
    },
    rec: {
      uncovered: '{n} requisito(s) ainda sem cenário: {ids}.',
      planned: '{n} requisito(s) com cenários não executados: {ids}.',
      blocked: '{n} cenário(s) bloqueado(s); resolva os bloqueios antes do aceite.',
      'severe-defects': '{n} defeito(s) crítico(s)/alto(s) aberto(s): a liberação não é recomendada até a correção ou aceite formal.',
      'observed-risks': '{n} risco(s) observado(s) precisam de decisão (aceitar, mitigar ou investigar mais): {ids}.',
      questions: '{n} dúvida(s) aberta(s) aguardam resposta de produto/desenvolvimento: {ids}.',
      'high-risk-untested': 'Risco(s) alto(s) sem cenário executado: {ids}.',
    },
  },
};

export const SUPPORTED_LANGUAGES = Object.keys(STR);

export function normalizeLang(lang) {
  if (!lang) return 'en';
  const l = String(lang).toLowerCase();
  if (l.startsWith('pt')) return 'pt-BR';
  return 'en';
}

const fill = (s, p = {}) => String(s).replace(/\{(\w+)\}/g, (_, k) => (p[k] ?? `{${k}}`));

export function i18n(lang) {
  const L = normalizeLang(lang);
  const s = STR[L];
  const e = ENUMS[L];
  return {
    lang: L,
    t: (key, params) => fill(s[key] ?? STR.en[key] ?? key, params),
    status: (v) => e.status[v] ?? v,
    coverage: (v) => e.coverage[v] ?? v,
    kind: (v) => e.kind[v] ?? v,
    severity: (v) => e.severity[v] ?? v,
    securityClass: (v) => e.securityClass[v] ?? v,
    securityClassHelp: (v) => e.securityClassHelp[v] ?? '',
    verdict: (code) => {
      const [label, reason] = e.verdict[code] ?? [code, ''];
      return { code, label, reason };
    },
    rec: (r) => fill(e.rec[r.code] ?? r.code, r),
  };
}
