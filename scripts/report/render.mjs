// Renders the quality report from run.json. All numbers come from computeMetrics(); this file only formats.
// Language: config.project.language or `qa report --lang en|pt-BR`.
import fs from 'node:fs';
import path from 'node:path';
import { computeMetrics } from '../lib/metrics.mjs';
import { runDir } from '../lib/state.mjs';
import { writeJsonAtomic, sha256Text, readJson } from '../lib/fsutil.mjs';
import { i18n } from '../lib/i18n.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pct = (n) => (n === null || n === undefined ? '—' : `${n}%`);

const LOGO = `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect x="1" y="1" width="30" height="30" rx="8" fill="var(--brand)"/><path d="M8 20.5h3.2l2.3-7 3.4 11 2.6-7.5H24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="17" r="2.2" fill="var(--accent)"/></svg>`;

function stacked(parts, total) {
  if (!total) return '<div class="bar empty"></div>';
  return `<div class="bar" role="img" aria-label="${esc(parts.map((p) => `${p.label}: ${p.value}`).join(', '))}">${parts
    .filter((p) => p.value)
    .map((p) => `<span class="seg ${p.cls}" style="flex:${p.value}" title="${esc(p.label)}: ${p.value}"></span>`)
    .join('')}</div><div class="legend">${parts.map((p) => `<span><i class="dot ${p.cls}"></i>${esc(p.label)} <b>${p.value}</b></span>`).join('')}</div>`;
}

export function renderHtml(run, m, audit = null, lang = 'en') {
  const L = i18n(lang);
  const chip = (status) => `<span class="chip s-${esc(status)}">${esc(L.status(status))}</span>`;
  const s = m.statusCount;
  const v = L.verdict(m.verdict.code);
  const exeById = Object.fromEntries(run.executions.map((e) => [e.id, e]));
  const shots = run.executions.flatMap((e) => e.evidence.filter((ev) => ev.type === 'screenshot' && !ev.archived).map((ev) => ({ e, ev })));
  const exercised = m.requirements.filter((r) => r.executedScenarioIds.length).length;

  const kpis = [
    [L.t('scenarios'), m.totals.scenarios, `${m.executed} ${L.t('executed')}`],
    [L.t('passRate'), pct(m.passRate), L.t('ofExecuted')],
    [L.t('reqExercised'), pct(m.requirementCoverage), L.t('reqExercisedSub', { a: exercised, b: m.totals.requirements })],
    [L.t('defects'), m.findingsByKind.defect, `${m.defectsBySeverity.critical + m.defectsBySeverity.high} ${L.t('criticalHigh')}`],
    [L.t('openQuestions'), m.findingsByKind.question, L.t('forProduct')],
    [L.t('blocked'), s.blocked, L.t('scenarios').toLowerCase()],
    [L.t('evidenceFiles'), m.totals.evidenceFiles, L.t('shaTracked')],
    [L.lang === 'pt-BR' ? 'Automatizados' : 'Automated', `${m.automationCount.automated}/${m.totals.scenarios}`, L.lang === 'pt-BR' ? 'cenários com teste automatizado' : 'scenarios with an automated test'],
    [L.lang === 'pt-BR' ? 'Documentados' : 'Documented', `${m.documentationCount.documented}/${m.totals.scenarios}`, L.lang === 'pt-BR' ? 'casos de teste escritos' : 'test cases written down'],
  ];

  const reqRows = m.requirements
    .map(
      (r) => `<tr><td class="id">${esc(r.id)}</td><td>${esc(r.text)}</td><td><span class="cov c-${r.coverage}">${esc(L.coverage(r.coverage))}</span></td><td>${
        r.scenarioIds.map((id) => `<a href="#${id}" class="ref">${id}</a> ${chip(m.scenarios.find((x) => x.id === id).status)}`).join('<br>') || '—'
      }</td><td>${r.findingIds.map((id) => `<a href="#${id}" class="ref">${id}</a>`).join(' ') || '—'}</td></tr>`,
    )
    .join('');

  const scnRows = m.scenarios
    .map((sc) => {
      const e = exeById[sc.lastExecutionId];
      const ev = e ? e.evidence.map((x) => x.archived ? `<span class="ev ev-archived" title="archived outside the repository · sha256 ${esc(x.sha256.slice(0, 12))}">${esc(x.type)} ⧉</span>` : `<a href="../${esc(x.path)}" class="ev ev-${esc(x.type)}" title="${esc(x.label || x.type)} · sha256 ${esc(x.sha256.slice(0, 12))}">${esc(x.type)}</a>`).join(' ') : '—';
      return `<tr id="${sc.id}"><td class="id">${sc.id}</td><td><b>${esc(sc.title)}</b>${sc.profile ? `<div class="muted">${esc(L.t('profile'))}: ${esc(sc.profile)}</div>` : ''}${sc.knownBug ? `<div class="muted">${esc(L.t('knownBug'))}</div>` : ''}${e?.notes ? `<div class="note">${esc(e.notes)}</div>` : ''}${e?.actual ? `<pre class="actual">${esc(e.actual)}</pre>` : ''}</td><td>${esc(sc.type)}<div class="muted">${esc(sc.layer)} · ${esc(sc.priority)}</div></td><td>${sc.requirementIds.map((r) => `<span class="ref">${r}</span>`).join(' ')}</td><td>${chip(sc.status)}${e ? `<div class="muted">${esc(e.id)} · ${esc(e.executor)}</div>` : ''}${sc.configurations?.length > 1 ? `<div class="muted">${sc.configurations.map((c) => `${esc(c.executor.split('/').pop())}: ${esc(L.status(c.status))}`).join(' · ')}</div>` : ''}</td><td class="evcell">${ev}</td></tr>`;
    })
    .join('');

  const findingCard = (f) => `<article class="finding k-${f.kind}" id="${f.id}"><header><span class="id">${f.id}</span>${f.severity ? `<span class="sev sev-${f.severity}" title="${esc(L.t('severity'))}">${esc(L.severity(f.severity))}</span>` : ''}${f.priority ? `<span class="prio" title="${esc(L.t('priority'))}">${esc(f.priority)}</span>` : ''}${f.securityClass ? `<span class="secc sc-${f.securityClass}">${esc(L.securityClass(f.securityClass))}</span>` : ''}<h4>${esc(f.title)}</h4><span class="muted">${esc(f.status)}</span></header>
    <div class="grid2">${f.expected ? `<div><label>${esc(L.t('expected'))}</label><p>${esc(f.expected)}</p></div>` : ''}${f.actual ? `<div><label>${esc(L.t('actual'))}</label><p>${esc(f.actual)}</p></div>` : ''}</div>
    ${f.steps ? `<label>${esc(L.t('steps'))}</label><pre class="steps">${esc(f.steps)}</pre>` : ''}
    ${f.severityRationale ? `<label>${esc(L.t('severityRationale'))}</label><p>${esc(f.severityRationale)}</p>` : ''}
    ${f.priorityRationale ? `<label>${esc(L.t('priorityRationale'))}</label><p>${esc(f.priorityRationale)}</p>` : ''}
    ${f.rationale ? `<label>${esc(L.t('triageRationale'))}</label><p>${esc(f.rationale)}</p>` : ''}
    <p class="links">${[...f.requirementIds, ...f.scenarioIds].map((x) => `<a class="ref" href="#${x}">${x}</a>`).join(' ')} ${f.executionIds.map((x) => `<span class="ref">${x}</span>`).join(' ')}</p>
    <div class="thumbs">${f.executionIds.flatMap((id) => (exeById[id]?.evidence || []).filter((ev) => ev.type === 'screenshot' && !ev.archived).map((ev) => `<a href="../${esc(ev.path)}"><img loading="lazy" src="../${esc(ev.path)}" alt="${esc(id)}"></a>`)).join('')}</div></article>`;

  const findingSections = ['defect', 'risk', 'question', 'improvement', 'environment']
    .map((kind) => {
      const list = run.findings.filter((f) => f.kind === kind);
      return list.length ? `<h3>${esc(L.kind(kind))} <span class="count">${list.length}</span></h3>${list.map(findingCard).join('')}` : '';
    })
    .join('');

  const sec = run.findings.filter((f) => f.securityClass);
  const securityBlock = sec.length
    ? `<section><h2>${esc(L.t('securityTitle'))}</h2><p class="muted">${esc(L.t('securityIntro'))}</p><div class="secgrid">${['question', 'risk', 'vulnerability']
        .map((c) => `<div class="seccol sc-${c}"><b>${esc(L.securityClass(c))}</b> <span class="count">${m.securityFindings[c]}</span><p class="muted">${esc(L.securityClassHelp(c))}</p>${sec.filter((f) => f.securityClass === c).map((f) => `<a class="ref" href="#${f.id}">${f.id}</a> ${esc(f.title)}`).join('<br>') || '—'}</div>`)
        .join('')}</div></section>`
    : '';

  const riskRows = run.risks.map((r) => `<tr><td class="id">${r.id}</td><td>${esc(r.description)}</td><td><span class="lvl l-${r.level}">${esc(L.severity(r.level))}</span></td><td class="muted">${esc(L.severity(r.impact))} ${esc(L.t('impact'))} · ${esc(L.severity(r.probability))} ${esc(L.t('probability'))}</td><td>${r.requirementIds.join(' ') || '—'}</td></tr>`).join('');

  const gallery = shots
    .map(({ e, ev }) => `<figure><a href="../${esc(ev.path)}"><img loading="lazy" src="../${esc(ev.path)}" alt="${esc(e.scenarioId)}"></a><figcaption><b>${esc(e.scenarioId)}</b> · ${esc(e.id)} ${chip(e.status)}<br><span class="muted">${esc(ev.label || '')} · sha256 ${esc(ev.sha256.slice(0, 10))}…</span></figcaption></figure>`)
    .join('');

  const recs = [...m.autoRecommendations.map((r) => ({ t: L.rec(r), src: L.t('computed') })), ...run.recommendations.map((r) => ({ t: r.text, src: `${L.t('analyst')} · ${r.id}${r.basis.length ? ` · ${L.t('basedOn')} ${r.basis.join(', ')}` : ''}` }))];

  const auditBlock = audit
    ? `<section><h2>${esc(L.t('audit'))} <span class="audit a-${esc(audit.status)}">${esc(audit.status)}</span></h2><ul class="checks">${audit.checks.map((c) => `<li class="ck-${c.status}"><b>${esc(c.status.toUpperCase())}</b> ${esc(c.title)}${c.details.length ? `<ul>${c.details.slice(0, 8).map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul><p class="muted">${esc(L.t('auditedAt'))} ${esc(audit.auditedAt)}</p></section>`
    : '';

  return `<!doctype html><html lang="${L.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(L.t('qualityReport'))} · ${esc(run.title)}</title><style>${CSS}</style></head><body>
<header class="top"><div class="brand">${LOGO}<span>QA Orchestrator</span><span class="muted">${esc(L.t('qualityReport'))}</span></div><div class="muted mono">${esc(run.id)}</div></header>
<main>
<section class="hero"><div><h1>${esc(run.title)}</h1>
<p class="meta"><span>${esc(L.t('source'))}: <b>${esc(run.source.type)}</b> ${esc(run.source.ref)}</span><span>${esc(L.t('environment'))}: <b>${esc(run.environment ?? 'n/a')}</b></span>${run.profiles?.length ? `<span>${esc(L.t('profiles'))}: ${esc(run.profiles.join(', '))}</span>` : ''}<span>${esc(L.t('dataUpdated'))}: ${esc(run.updatedAt)}</span></p></div>
<div class="verdict v-${m.verdict.code}"><label>${esc(L.t('verdict'))}</label><b>${esc(v.label)}</b><span>${esc(v.reason)}</span></div></section>
<section class="kpis">${kpis.map(([l, val, sub]) => `<div class="kpi"><label>${esc(l)}</label><b>${esc(val)}</b><span>${esc(sub)}</span></div>`).join('')}</section>
<section class="two"><div><h2>${esc(L.t('executionStatus'))}</h2>${stacked(['passed', 'failed', 'blocked', 'skipped', 'not_run'].map((k) => ({ label: L.status(k), value: s[k], cls: `s-${k}` })), m.totals.scenarios)}</div><div><h2>${esc(L.t('requirementCoverage'))}</h2>${stacked(['verified', 'partially_verified', 'failing', 'planned', 'not_covered'].map((k) => ({ label: L.coverage(k), value: m.reqCoverage[k], cls: `c-${k}` })), m.totals.requirements)}</div></section>
<section><h2>${esc(L.t('recommendations'))}</h2>${recs.length ? `<ul class="recs">${recs.map((r) => `<li>${esc(r.t)}<span class="muted"> · ${esc(r.src)}</span></li>`).join('')}</ul>` : `<p class="muted">${esc(L.t('none'))}</p>`}
${m.blockers.length ? `<h3>${esc(L.t('blockers'))}</h3><ul class="recs">${m.blockers.map((b) => `<li><a class="ref" href="#${b.scenarioId}">${b.scenarioId}</a> ${esc(b.title)}: ${esc(b.notes)}</li>`).join('')}</ul>` : ''}</section>
${securityBlock}
<section><h2>${esc(L.t('traceability'))}</h2><div class="tbl"><table><thead><tr><th>ID</th><th>${esc(L.t('requirement'))}</th><th>${esc(L.t('coverage'))}</th><th>${esc(L.t('scenarios'))}</th><th>${esc(L.t('findings'))}</th></tr></thead><tbody>${reqRows}</tbody></table></div></section>
<section><h2>${esc(L.t('scenariosAndResults'))}</h2><div class="tbl"><table><thead><tr><th>ID</th><th>${esc(L.t('scenario'))}</th><th>${esc(L.t('type'))}</th><th>${esc(L.t('req'))}</th><th>${esc(L.t('latestResult'))}</th><th>${esc(L.t('evidence'))}</th></tr></thead><tbody>${scnRows}</tbody></table></div></section>
<section><h2>${esc(L.t('findings'))}</h2>${findingSections || `<p class="muted">${esc(L.t('noFindings'))}</p>`}</section>
${run.risks.length ? `<section><h2>${esc(L.t('risks'))}</h2><div class="tbl"><table><thead><tr><th>ID</th><th>${esc(L.t('risk'))}</th><th>${esc(L.t('level'))}</th><th></th><th>${esc(L.t('req'))}</th></tr></thead><tbody>${riskRows}</tbody></table></div></section>` : ''}
${gallery ? `<section><h2>${esc(L.t('screenshotEvidence'))}</h2><div class="gallery">${gallery}</div></section>` : ''}
${auditBlock}
</main><footer><p>${L.t('footer', { sha: esc(m.__runSha?.slice(0, 16) ?? '') })}</p></footer>
</body></html>`;
}

export function renderMarkdown(run, m, lang = 'en') {
  const L = i18n(lang);
  const v = L.verdict(m.verdict.code);
  const out = [];
  const md = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  out.push(`# ${L.t('qualityReport')}: ${run.title}`, '', `- ${L.t('run')}: \`${run.id}\``, `- ${L.t('source')}: ${run.source.type} ${run.source.ref}`, `- ${L.t('environment')}: ${run.environment ?? 'n/a'}`, `- ${L.t('verdict')}: **${v.label}** (${v.reason})`, '');
  out.push(`## ${L.t('indicator')}`, '', `| ${L.t('indicator')} | ${L.t('value')} |`, '|---|---|');
  out.push(
    `| ${L.t('scenarios')} | ${m.totals.scenarios} |`,
    `| ${L.t('executedPF')} | ${m.executed} |`,
    `| ${L.t('statusLine')} | ${m.statusCount.passed} / ${m.statusCount.failed} / ${m.statusCount.blocked} / ${m.statusCount.skipped} / ${m.statusCount.not_run} |`,
    `| ${L.t('passRate')} | ${pct(m.passRate)} |`,
    `| ${L.t('reqExercised')} | ${pct(m.requirementCoverage)} |`,
    `| ${L.t('defectsSev')} | ${m.defectsBySeverity.critical}/${m.defectsBySeverity.high}/${m.defectsBySeverity.medium}/${m.defectsBySeverity.low} |`,
    `| ${L.t('defectsPrio')} | ${m.defectsByPriority.P1}/${m.defectsByPriority.P2}/${m.defectsByPriority.P3} |`,
    `| ${L.t('otherFindings')} | ${m.findingsByKind.risk} / ${m.findingsByKind.question} / ${m.findingsByKind.improvement} / ${m.findingsByKind.environment} |`,
    `| ${L.t('evidenceFiles')} | ${m.totals.evidenceFiles} |`,
    `| ${L.lang === 'pt-BR' ? 'Automatizados / documentados' : 'Automated / documented'} | ${m.automationCount.automated}/${m.totals.scenarios} · ${m.documentationCount.documented}/${m.totals.scenarios} |`,
    '',
  );
  out.push(`## ${L.t('traceability')}`, '', `| ID | ${L.t('requirement')} | ${L.t('coverage')} | ${L.t('scenarios')} | ${L.t('findings')} |`, '|---|---|---|---|---|');
  m.requirements.forEach((r) => out.push(`| ${r.id} | ${md(r.text)} | ${L.coverage(r.coverage)} | ${r.scenarioIds.map((id) => `${id} (${L.status(m.scenarios.find((x) => x.id === id).status)})`).join(', ') || '—'} | ${r.findingIds.join(', ') || '—'} |`));
  out.push('', `## ${L.t('scenariosAndResults')}`, '', `| ID | ${L.t('scenario')} | ${L.t('type')} | ${L.t('result')} | ${L.t('execution')} | ${L.t('evidence')} |`, '|---|---|---|---|---|---|');
  m.scenarios.forEach((x) => out.push(`| ${x.id} | ${md(x.title)} | ${x.type}/${x.layer} | ${L.status(x.status)} | ${x.lastExecutionId ?? '—'} | ${x.evidenceCount} |`));
  for (const kind of ['defect', 'risk', 'question', 'improvement', 'environment']) {
    const list = run.findings.filter((f) => f.kind === kind);
    if (!list.length) continue;
    out.push('', `## ${L.kind(kind)}`, '');
    for (const f of list) {
      const head = [f.severity && `${L.t('severity')} ${L.severity(f.severity)}`, f.priority && `${L.t('priority')} ${f.priority}`, f.securityClass && L.securityClass(f.securityClass)].filter(Boolean).join(' · ');
      out.push(`### ${f.id} ${f.title}${head ? ` (${head})` : ''}`, '');
      if (f.expected) out.push(`- ${L.t('expected')}: ${md(f.expected)}`);
      if (f.actual) out.push(`- ${L.t('actual')}: ${md(f.actual)}`);
      if (f.severityRationale) out.push(`- ${L.t('severityRationale')}: ${md(f.severityRationale)}`);
      if (f.priorityRationale) out.push(`- ${L.t('priorityRationale')}: ${md(f.priorityRationale)}`);
      if (f.rationale) out.push(`- ${L.t('rationale')}: ${md(f.rationale)}`);
      out.push(`- ${L.t('links')}: ${[...f.requirementIds, ...f.scenarioIds, ...f.executionIds].join(', ') || '—'}`, '');
    }
  }
  out.push(`## ${L.t('recommendations')}`, '');
  [...m.autoRecommendations.map((r) => `${L.rec(r)} _(${L.t('computed')})_`), ...run.recommendations.map((r) => `${r.text} _(${L.t('analyst')}, ${r.id})_`)].forEach((t) => out.push(`- ${t}`));
  out.push('', `_${L.t('allComputed')}_`, '');
  return out.join('\n');
}

const CSS = `:root{--brand:#0f6e6a;--accent:#f2a93b;--ink:#14202b;--ink2:#4a5a68;--line:#e3e8ec;--bg:#f6f8f9;--card:#fff;--pass:#1f8a4c;--fail:#c43d3d;--block:#c98410;--skip:#7b8794;--nr:#b8c2cc;--part:#5aa9a4;--plan:#9db7c9;
--font:"Inter","Segoe UI",system-ui,-apple-system,sans-serif;--mono:"JetBrains Mono","Cascadia Code",Consolas,monospace}
@media (prefers-color-scheme:dark){:root{--ink:#e6edf2;--ink2:#9fb0bd;--line:#26333d;--bg:#0d1419;--card:#131d24;--nr:#3e4c57;--plan:#3d5a6c}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 var(--font)}
.top{display:flex;justify-content:space-between;align-items:center;padding:14px 32px;border-bottom:1px solid var(--line);background:var(--card);position:sticky;top:0;z-index:2}@media print{.top{position:static}}
.brand{display:flex;gap:10px;align-items:center;font-weight:700;letter-spacing:.2px}.brand .muted{font-weight:400}
main{max-width:1240px;margin:0 auto;padding:28px 32px 48px}section{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:22px 24px;margin-bottom:18px}
h1{margin:0 0 8px;font-size:26px;letter-spacing:-.3px}h2{font-size:16px;margin:0 0 14px}h3{font-size:14px;margin:18px 0 10px;color:var(--ink2);text-transform:uppercase;letter-spacing:.6px}h4{margin:0;font-size:15px}
.muted{color:var(--ink2);font-size:12.5px}.mono,.id,code{font-family:var(--mono);font-size:12.5px}.id{white-space:nowrap;color:var(--ink2)}
.hero{display:flex;gap:24px;justify-content:space-between;align-items:stretch;border-top:4px solid var(--brand)}.meta{display:flex;flex-wrap:wrap;gap:6px 18px;color:var(--ink2);margin:0}
.verdict{min-width:260px;border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:2px;background:var(--bg);border:1px solid var(--line)}.verdict label,.kpi label,.finding label{font-size:11px;text-transform:uppercase;letter-spacing:.7px;color:var(--ink2)}
.verdict b{font-size:20px}.v-not-ready b{color:var(--fail)}.v-caveats b{color:var(--block)}.v-ready b{color:var(--pass)}.verdict span{font-size:12.5px;color:var(--ink2)}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;background:none;border:0;padding:0}.kpi{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px;display:flex;flex-direction:column}.kpi b{font-size:26px;letter-spacing:-.5px}.kpi span{font-size:12px;color:var(--ink2)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:28px}@media(max-width:800px){.two{grid-template-columns:1fr}.hero{flex-direction:column}}
.bar{display:flex;height:14px;border-radius:7px;overflow:hidden;gap:2px;background:var(--line)}.seg{display:block}.legend{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:10px;font-size:12.5px;color:var(--ink2)}.dot{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px}
.s-passed,.c-verified{background:var(--pass)}.s-failed,.c-failing{background:var(--fail)}.s-blocked{background:var(--block)}.s-skipped{background:var(--skip)}.s-not_run,.c-not_covered{background:var(--nr)}.c-partially_verified{background:var(--part)}.c-planned{background:var(--plan)}
.chip,.cov,.sev,.lvl,.audit{display:inline-block;padding:1px 8px;border-radius:99px;font-size:11.5px;font-weight:600;color:#fff;white-space:nowrap}.cov.c-not_covered,.chip.s-not_run{color:var(--ink)}
.sev-critical,.l-high{background:var(--fail)}.sev-high{background:#d9622b}.sev-medium,.l-medium{background:var(--block)}.sev-low,.l-low{background:var(--skip)}
.tbl{overflow-x:auto}table{border-collapse:collapse;width:100%}th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.6px;color:var(--ink2);border-bottom:1px solid var(--line);padding:8px 10px}td{border-bottom:1px solid var(--line);padding:10px;vertical-align:top}tr:last-child td{border-bottom:0}
.ref{white-space:nowrap;font-family:var(--mono);font-size:12px;color:var(--brand);text-decoration:none;background:color-mix(in srgb,var(--brand) 10%,transparent);padding:0 5px;border-radius:5px}
.note{margin-top:4px;font-size:12.5px;color:var(--block)}pre{white-space:pre-wrap;word-break:break-word;font-family:var(--mono);font-size:12px;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px 10px;margin:6px 0 0}
.ev{display:inline-block;font-size:11px;font-family:var(--mono);border:1px solid var(--line);border-radius:6px;padding:0 6px;margin:0 4px 4px 0;color:var(--ink2);text-decoration:none}.ev-screenshot{border-color:var(--brand);color:var(--brand)}
.finding{border:1px solid var(--line);border-left:4px solid var(--skip);border-radius:10px;padding:14px 16px;margin-bottom:12px}.k-defect{border-left-color:var(--fail)}.k-question{border-left-color:#4b7bd6}.k-improvement{border-left-color:var(--part)}.k-environment{border-left-color:var(--block)}
.finding header{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px}.finding p{margin:2px 0 8px}.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}.count{font-weight:400;color:var(--ink2)}
.thumbs{display:flex;gap:8px;flex-wrap:wrap}.thumbs img{height:90px;border-radius:6px;border:1px solid var(--line)}
.gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}figure{margin:0}figure img{width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top;border-radius:8px;border:1px solid var(--line)}figcaption{font-size:12.5px;margin-top:6px}
.recs li{margin-bottom:6px}.checks{list-style:none;padding:0}.checks>li{padding:6px 0;border-bottom:1px solid var(--line)}.ck-pass b{color:var(--pass)}.ck-warn b{color:var(--block)}.ck-fail b{color:var(--fail)}.a-pass{background:var(--pass)}.a-pass-with-warnings{background:var(--block)}.a-fail{background:var(--fail)}
footer{max-width:1240px;margin:0 auto;padding:0 32px 40px;color:var(--ink2);font-size:12.5px}.prio{display:inline-block;padding:1px 7px;border-radius:6px;font-size:11.5px;font-weight:700;font-family:var(--mono);border:1px solid var(--ink2);color:var(--ink)}.secc{display:inline-block;padding:1px 8px;border-radius:99px;font-size:11.5px;font-weight:600;border:1px solid}.sc-question{color:#4b7bd6;border-color:#4b7bd6}.sc-risk{color:var(--block);border-color:var(--block)}.sc-vulnerability{color:var(--fail);border-color:var(--fail)}.k-risk{border-left-color:var(--block)}.secgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}@media(max-width:800px){.secgrid{grid-template-columns:1fr}}.seccol{border:1px solid var(--line);border-top:3px solid;border-radius:10px;padding:12px 14px}.seccol.sc-question{border-top-color:#4b7bd6}.seccol.sc-risk{border-top-color:var(--block)}.seccol.sc-vulnerability{border-top-color:var(--fail)}.seccol b{color:var(--ink)}`;

export function generateReports(projectDir, run, { lang = 'en' } = {}) {
  const m = computeMetrics(run);
  m.__runSha = sha256Text(JSON.stringify(run));
  const L = i18n(lang);
  const dir = path.join(runDir(projectDir, run.id), 'reports');
  fs.mkdirSync(dir, { recursive: true });
  const auditFile = path.join(dir, 'audit.json');
  const audit = fs.existsSync(auditFile) ? readJson(auditFile) : null;
  const { __runSha, ...publishable } = m;
  const verdict = L.verdict(m.verdict.code);
  writeJsonAtomic(path.join(dir, 'metrics.json'), { ...publishable, language: L.lang, verdict: { ...m.verdict, label: verdict.label, reason: verdict.reason }, autoRecommendationsText: m.autoRecommendations.map((r) => L.rec(r)), runSha256: __runSha });
  fs.writeFileSync(path.join(dir, 'report.html'), renderHtml(run, m, audit, L.lang));
  fs.writeFileSync(path.join(dir, 'report.md'), renderMarkdown(run, m, L.lang));
  return { dir, html: path.join(dir, 'report.html'), md: path.join(dir, 'report.md'), metrics: path.join(dir, 'metrics.json'), verdict, language: L.lang };
}
