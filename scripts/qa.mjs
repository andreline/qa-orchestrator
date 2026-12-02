#!/usr/bin/env node
// QA Orchestrator CLI: the only path through which skills and agents change validation state.
// Usage: node qa.mjs <command> [subcommand] [--option value]...   (node qa.mjs help)
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig, findProjectDir, checkEnvironmentUrl, PLUGIN_ROOT, STATE_DIR } from './lib/config.mjs';
import * as S from './lib/state.mjs';
import { computeMetrics } from './lib/metrics.mjs';
import { auditRun } from './lib/audit.mjs';
import { writeJsonAtomic, readJson } from './lib/fsutil.mjs';
import { generateReports } from './report/render.mjs';
import { writeEvidence } from './report/evidence.mjs';
import { importPlaywrightReport } from './integrations/playwright.mjs';
import { importJUnitReport } from './integrations/junit.mjs';
import { executeSpec, recordApiResults, summarize } from './integrations/api-runner.mjs';
import { fetchIssue, writeIssueDraft } from './integrations/github-issues.mjs';
import { scanForInjection, injectionNotice } from './lib/injection.mjs';

const HELP = `QA Orchestrator CLI

Setup
  init [--project NAME] [--env NAME=URL ...]     create .qa-orchestrator/config.json
  env check <url>                                 is this URL an authorized test environment?
  integrations                                    list integrations and their status

Runs (persistent, resumable)
  run new --title T --source text:"..."|file:PATH|github:OWNER/REPO#N [--env NAME] [--profiles a,b]
  run list | run status [--id RUN] | run use RUN | next
  run phase <phase> <pending|in_progress|done|blocked|skipped> [--notes "..."]

Analysis and design
  req add --text "..." [--source "..."] [--ambiguity "..."]
  risk add --description "..." --impact high|medium|low --probability high|medium|low [--reqs REQ-001,..] [--mitigation "..."]
  scenario add --title "..." [--type functional|negative|exploratory|regression|e2e|boundary|security|accessibility]
               [--layer web|api|mobile|other] [--priority P1|P2|P3] [--reqs ..] [--risks ..] [--profile ..] [--data ..]
               [--state ..] [--steps ..] [--expected ..] [--gherkin ..] [--known-bug]
  scenario link --id SCN-001 --file PATH [--test "title"]      mark as automated (importers do it automatically)
  scenario doc --id SCN-001 --link URL|PATH [--title ..] [--tool notion|wiki|md]   link the documented test case
  batch --file items.json                         bulk add {requirements, risks, scenarios, recommendations}

Execution and evidence
  result record --scenario SCN-001 --status passed|failed|blocked|skipped|not_run [--evidence f1,f2] [--notes ..] [--actual ..]
  import playwright --report results.json         import Playwright JSON reporter output
  import junit --report junit.xml [--runner NAME] import JUnit XML (Appium/WebdriverIO, Maestro, ...)
  api-run SPEC.json [--no-record]                 run a declarative HTTP spec against an authorized environment

Triage, audit and reporting
  finding add --kind defect|risk|question|improvement|environment --title ".." [--severity ..] [--priority P1|P2|P3]
              [--severity-rationale ..] [--priority-rationale ..] [--tags security,..] [--scenarios ..]
              [--executions ..] [--reqs ..] [--steps ..] [--expected ..] [--actual ..] [--rationale ..]
  finding draft-issue --id FND-001 [--repo OWNER/REPO]
  recommend --text "..." [--basis FND-001,SCN-002]
  source github OWNER/REPO#N                      print a GitHub issue (read-only)
  trace                                           traceability matrix (JSON)
  report [--lang en|pt-BR] [--bundle DIR]         report.html (dashboard), evidencias.html (expandable evidence),
                                                  report.md, metrics.json; --bundle writes a self-contained copy
  audit                                           independent audit (exit code 1 when a check fails)
  evidence archive --dest DIR [--keep ..]         move technical attachments (traces, videos, error context) out of the
                                                  repository; screenshots and logs stay with their scenario (hash kept)
  evidence restore --from DIR                     bring archived evidence back (hash verified)
`;

function parseArgs(argv) {
  const pos = [];
  const opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const v = argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : true;
      if (opt[k] !== undefined) opt[k] = [].concat(opt[k], v);
      else opt[k] = v;
    } else pos.push(a);
  }
  return { pos, opt };
}

const list = (v) => (v === undefined || v === true ? [] : [].concat(v).flatMap((x) => String(x).split(',')).map((x) => x.trim()).filter(Boolean));
const out = (o) => process.stdout.write((typeof o === 'string' ? o : JSON.stringify(o, null, 2)) + '\n');

function parseSource(src) {
  if (!src || src === true) throw new S.StateError('--source is required (text:"...", file:PATH or github:OWNER/REPO#N)');
  const i = String(src).indexOf(':');
  const type = i > 0 ? src.slice(0, i) : 'text';
  const ref = i > 0 ? src.slice(i + 1) : src;
  return { type, ref };
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { pos, opt } = parseArgs(rest);
  if (!cmd || cmd === 'help' || opt.help) return out(HELP);
  const projectDir = findProjectDir(opt.project_dir || process.cwd());
  const cfg = loadConfig(projectDir);

  switch (cmd) {
    case 'init': {
      const file = path.join(projectDir, STATE_DIR, 'config.json');
      if (fs.existsSync(file)) return out({ ok: true, message: 'Already initialized', config: file });
      const environments = {};
      for (const e of list(opt.env)) {
        const [name, url] = e.split(/=(.*)/s);
        environments[name] = { baseUrl: url, kind: 'test', allowed: true };
      }
      writeJsonAtomic(file, {
        project: { name: opt.project || path.basename(projectDir) },
        environments,
        security: { blockedHosts: [], allowDataCreationIn: ['local'] },
      });
      fs.writeFileSync(path.join(projectDir, STATE_DIR, '.gitignore'), '# local lock/temp files\n*.lock\n*.tmp\nactive-run\n');
      // evidence must stay byte-identical in Git (no line-ending conversion), or its SHA-256 would change
      fs.writeFileSync(path.join(projectDir, STATE_DIR, '.gitattributes'), 'runs/*/evidence/** -text -diff\n');
      return out({ ok: true, config: file, next: 'Declare every environment you are authorized to test under "environments" (allowed: true).' });
    }
    case 'env': {
      if (pos[0] !== 'check' || !pos[1]) throw new S.StateError('Usage: env check <url>');
      return out(checkEnvironmentUrl(pos[1], cfg));
    }
    case 'integrations':
      return out(cfg.integrations);
    case 'run': {
      const sub = pos[0];
      if (sub === 'new') {
        const source = parseSource(opt.source);
        if (source.type === 'file') source.content = fs.readFileSync(path.resolve(projectDir, source.ref), 'utf8');
        if (source.type === 'github') {
          const issue = await fetchIssue(source.ref);
          source.type = 'github-issue';
          source.ref = issue.ref;
          source.content = `${issue.title}\n\n${issue.body}`;
        }
        if (opt.env && !cfg.environments?.[opt.env]?.allowed) throw new S.StateError(`Environment "${opt.env}" is not declared as allowed in config`);
        const injection = scanForInjection(source.content || source.ref);
        const r = S.createRun(projectDir, { title: opt.title, source, environment: opt.env || null, profiles: list(opt.profiles) });
        if (injection.length && !r.run.source.injectionWarnings) S.mutateRun(projectDir, r.run.id, (run) => { run.source.injectionWarnings = injection; });
        return out({ runId: r.run.id, resumed: r.resumed, nextPhase: S.nextPhase(r.run), ...(injection.length ? { warning: injectionNotice(injection, 'The run source'), suspiciousLines: injection } : {}), sourcePreview: (r.run.source.content || r.run.source.ref).slice(0, 400) });
      }
      if (sub === 'list') return out(S.listRuns(projectDir).map((r) => ({ id: r.id, title: r.title, updatedAt: r.updatedAt, nextPhase: S.nextPhase(r) })));
      if (sub === 'use') {
        S.loadRun(projectDir, pos[1]);
        S.setActiveRun(projectDir, pos[1]);
        return out({ active: pos[1] });
      }
      if (sub === 'status') {
        const run = S.loadRun(projectDir, opt.id || opt.run || undefined);
        const m = computeMetrics(run);
        return out({ id: run.id, title: run.title, environment: run.environment, phases: Object.fromEntries(Object.entries(run.phases).map(([k, v]) => [k, v.status])), nextPhase: S.nextPhase(run), totals: m.totals, statusCount: m.statusCount, passRate: m.passRate, requirementCoverage: m.requirementCoverage, verdict: m.verdict.label });
      }
      if (sub === 'phase') {
        S.mutateRun(projectDir, opt.id || opt.run, (run) => S.setPhase(run, pos[1], pos[2], opt.notes ?? null));
        return out({ ok: true, phase: pos[1], status: pos[2] });
      }
      throw new S.StateError('Usage: run new|list|use|status|phase');
    }
    case 'next': {
      const run = S.loadRun(projectDir);
      const next = S.nextPhase(run);
      const m = computeMetrics(run);
      return out({ runId: run.id, nextPhase: next, pendingScenarios: m.scenarios.filter((s) => s.status === 'not_run').map((s) => s.id), failingUntriaged: m.scenarios.filter((s) => s.status === 'failed' && !run.findings.some((f) => f.scenarioIds.includes(s.id))).map((s) => s.id) });
    }
    case 'req': {
      if (pos[0] !== 'add') throw new S.StateError('Usage: req add --text ...');
      const inj = scanForInjection(opt.text || '');
      const res = S.mutateRun(projectDir, opt.run, (run) => S.addRequirement(run, { text: opt.text, source: opt.source ?? null, ambiguities: list(opt.ambiguity) }));
      return out(inj.length ? { ...res, warning: injectionNotice(inj, 'This requirement text') } : res);
    }
    case 'risk': {
      if (pos[0] !== 'add') throw new S.StateError('Usage: risk add ...');
      return out(S.mutateRun(projectDir, opt.run, (run) => S.addRisk(run, { description: opt.description, impact: opt.impact, probability: opt.probability, requirementIds: list(opt.reqs), mitigation: opt.mitigation ?? null })));
    }
    case 'scenario': {
      if (pos[0] === 'add') {
        return out(
          S.mutateRun(projectDir, opt.run, (run) =>
            S.addScenario(run, { title: opt.title, type: opt.type, layer: opt.layer, priority: opt.priority, requirementIds: list(opt.reqs), riskIds: list(opt.risks), profile: opt.profile, data: opt.data, state: opt.state, steps: opt.steps, expected: opt.expected, gherkin: opt.gherkin, knownBug: opt['known-bug'] ? 'expected-failure' : null }),
          ),
        );
      }
      if (pos[0] === 'link') return out(S.mutateRun(projectDir, opt.run, (run) => S.linkAutomation(run, opt.id, { file: opt.file, test: opt.test ?? null })));
      if (pos[0] === 'doc') return out(S.mutateRun(projectDir, opt.run, (run) => S.linkDocumentation(run, opt.id, { link: opt.link, title: opt.title ?? null, tool: opt.tool ?? null })));
      throw new S.StateError('Usage: scenario add|link');
    }
    case 'batch': {
      const data = readJson(path.resolve(process.cwd(), opt.file));
      const res = S.mutateRun(projectDir, opt.run, (run) => {
        const r = { requirements: [], risks: [], scenarios: [], recommendations: [] };
        for (const x of data.requirements || []) r.requirements.push(S.addRequirement(run, x));
        for (const x of data.risks || []) r.risks.push(S.addRisk(run, x));
        for (const x of data.scenarios || []) r.scenarios.push(S.addScenario(run, x));
        for (const x of data.recommendations || []) r.recommendations.push(S.addRecommendation(run, x));
        return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.map((y) => ({ id: y.item.id, created: y.created, title: y.item.title || y.item.text || y.item.description }))]));
      });
      return out(res);
    }
    case 'result': {
      if (pos[0] !== 'record') throw new S.StateError('Usage: result record ...');
      const files = list(opt.evidence).map((f) => path.resolve(process.cwd(), f));
      return out(S.mutateRun(projectDir, opt.run, (run) => S.recordExecution(projectDir, run, cfg, { scenarioId: opt.scenario, status: opt.status, evidenceFiles: files, executor: opt.executor || 'manual', notes: opt.notes ?? null, actual: opt.actual ?? null, sourceRef: opt['source-ref'] ?? null })));
    }
    case 'import': {
      const report = path.resolve(process.cwd(), opt.report || '');
      if (!fs.existsSync(report)) throw new S.StateError(`Report not found: ${report}`);
      if (pos[0] === 'playwright') return out(S.mutateRun(projectDir, opt.run, (run) => importPlaywrightReport(projectDir, run, cfg, report)));
      if (pos[0] === 'junit') return out(S.mutateRun(projectDir, opt.run, (run) => importJUnitReport(projectDir, run, cfg, report, { runner: opt.runner || 'junit' })));
      throw new S.StateError('Usage: import playwright|junit --report FILE');
    }
    case 'api-run': {
      const spec = path.resolve(process.cwd(), pos[0] || '');
      // HTTP calls happen outside the lock; recording happens inside it.
      const exec = await executeSpec(spec, cfg);
      if (opt['no-record']) return out(summarize(exec));
      return out(S.mutateRun(projectDir, opt.run, (run) => recordApiResults(projectDir, run, cfg, exec)));
    }
    case 'finding': {
      if (pos[0] === 'add') {
        return out(S.mutateRun(projectDir, opt.run, (run) => S.addFinding(run, { kind: opt.kind, title: opt.title, severity: opt.severity ?? null, priority: opt.priority ?? null, tags: list(opt.tags), scenarioIds: list(opt.scenarios), executionIds: list(opt.executions), requirementIds: list(opt.reqs), steps: opt.steps ?? null, expected: opt.expected ?? null, actual: opt.actual ?? null, rationale: opt.rationale ?? null, severityRationale: opt['severity-rationale'] ?? null, priorityRationale: opt['priority-rationale'] ?? null })));
      }
      if (pos[0] === 'draft-issue') {
        const run = S.loadRun(projectDir, opt.run || undefined);
        const f = run.findings.find((x) => x.id === opt.id);
        if (!f) throw new S.StateError(`Unknown finding ${opt.id}`);
        return out(writeIssueDraft(path.join(S.runDir(projectDir, run.id), 'reports', 'issues'), run, f, { repo: opt.repo || null }));
      }
      throw new S.StateError('Usage: finding add|draft-issue');
    }
    case 'recommend':
      return out(S.mutateRun(projectDir, opt.run, (run) => S.addRecommendation(run, { text: opt.text, basis: list(opt.basis) })));
    case 'source': {
      if (pos[0] !== 'github') throw new S.StateError('Usage: source github OWNER/REPO#N');
      return out(await fetchIssue(pos[1]));
    }
    case 'trace': {
      const m = computeMetrics(S.loadRun(projectDir, opt.run || undefined));
      return out(m.requirements);
    }
    case 'report': {
      const run = S.loadRun(projectDir, opt.run || undefined);
      const lang = opt.lang || cfg.project?.language;
      const r = generateReports(projectDir, run, { lang });
      const ev = writeEvidence(projectDir, run, { lang, owner: cfg.project?.owner ?? null, bundle: opt.bundle && opt.bundle !== true ? path.resolve(process.cwd(), opt.bundle) : null });
      return out({ ...r, ...ev, verdict: r.verdict.label });
    }
    case 'audit': {
      const run = S.loadRun(projectDir, opt.run || undefined);
      const a = auditRun(projectDir, run);
      writeJsonAtomic(path.join(S.runDir(projectDir, run.id), 'reports', 'audit.json'), a);
      out(a);
      process.exitCode = a.status === 'fail' ? 1 : 0;
      return;
    }
    case 'evidence': {
      if (pos[0] === 'restore') return out(S.mutateRun(projectDir, opt.run, (run) => S.restoreEvidence(projectDir, run, { from: opt.from, types: list(opt.types).length ? list(opt.types) : null })));
      if (pos[0] !== 'archive') throw new S.StateError('Usage: evidence archive --dest DIR [--keep screenshots-and-logs|failed-screenshots] | evidence restore --from DIR [--types screenshot,log]');
      return out(S.mutateRun(projectDir, opt.run, (run) => S.archiveEvidence(projectDir, run, { dest: opt.dest, keep: opt.keep || 'screenshots-and-logs' })));
    }
    case 'where':
      return out({ pluginRoot: PLUGIN_ROOT, projectDir, config: cfg.__projectConfigFile });
    default:
      throw new S.StateError(`Unknown command "${cmd}". Run: node qa.mjs help`);
  }
}

main().catch((err) => {
  process.stderr.write(`qa: ${err.message}\n`);
  process.exitCode = err instanceof S.StateError ? 2 : 1;
});
