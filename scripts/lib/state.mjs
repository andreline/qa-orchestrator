// Local, file-based persistence for validation runs.
// One run = one directory: .qa-orchestrator/runs/<runId>/{run.json, evidence/, reports/}
// Every mutation goes through this module, so IDs, de-duplication and the evidence
// policy are enforced in a single place (the hooks deny direct edits to run.json).
import fs from 'node:fs';
import path from 'node:path';
import { readJson, writeJsonAtomic, sha256File, sha256Text, slugify, nowIso, toPosix } from './fsutil.mjs';
import { STATE_DIR } from './config.mjs';

export const SCHEMA_VERSION = 1;
export const PHASES = ['intake', 'requirements', 'risks', 'strategy', 'design', 'execution', 'triage', 'audit', 'report'];
export const SCENARIO_TYPES = ['functional', 'negative', 'exploratory', 'regression', 'e2e', 'boundary', 'security', 'accessibility'];
export const LAYERS = ['web', 'api', 'mobile', 'other'];
export const EXEC_STATUSES = ['passed', 'failed', 'blocked', 'skipped', 'not_run'];
export const FINDING_KINDS = ['defect', 'risk', 'question', 'improvement', 'environment'];

/**
 * Security findings are graded by how much was actually demonstrated:
 *  question      - a security doubt about the requirement or design (nothing observed yet)
 *  risk          - an exposure was observed with evidence, but harm/exploitation was not demonstrated
 *  vulnerability - exploitation was demonstrated by a failed security scenario (a defect)
 */
export function securityClassOf(kind, tags = []) {
  if (!tags.includes('security')) return null;
  return { question: 'question', risk: 'risk', defect: 'vulnerability' }[kind] ?? null;
}
export const SEVERITIES = ['critical', 'high', 'medium', 'low'];
export const PRIORITIES = ['P1', 'P2', 'P3'];
export const KNOWN_BUG_POLICY = ['expected-failure']; // scenario flag: confirmed bug, test asserts correct behaviour

export class StateError extends Error {}

export function runsDir(projectDir) {
  return path.join(projectDir, STATE_DIR, 'runs');
}

export function runDir(projectDir, runId) {
  return path.join(runsDir(projectDir), runId);
}

function runFile(projectDir, runId) {
  return path.join(runDir(projectDir, runId), 'run.json');
}

function activeFile(projectDir) {
  return path.join(projectDir, STATE_DIR, 'active-run');
}

// ---------- locking (protects concurrent agents writing the same run) ----------
function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

export function withLock(projectDir, runId, fn) {
  const lock = path.join(runDir(projectDir, runId), '.lock');
  const deadline = Date.now() + 10_000;
  let fd;
  for (;;) {
    try {
      fd = fs.openSync(lock, 'wx');
      break;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      // stale lock (> 30 s) is removed
      try {
        if (Date.now() - fs.statSync(lock).mtimeMs > 30_000) fs.unlinkSync(lock);
      } catch {}
      if (Date.now() > deadline) throw new StateError(`Run ${runId} is locked by another process`);
      sleepSync(50);
    }
  }
  try {
    return fn();
  } finally {
    fs.closeSync(fd);
    try {
      fs.unlinkSync(lock);
    } catch {}
  }
}

// ---------- run lifecycle ----------
export function listRuns(projectDir) {
  const dir = runsDir(projectDir);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((d) => fs.existsSync(path.join(dir, d, 'run.json')))
    .map((d) => readJson(path.join(dir, d, 'run.json')))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function getActiveRunId(projectDir) {
  try {
    const id = fs.readFileSync(activeFile(projectDir), 'utf8').trim();
    if (id) return id;
  } catch {}
  // No pointer (e.g. a fresh clone, where active-run is git-ignored): use the only run, if there is exactly one.
  const runs = listRuns(projectDir);
  return runs.length === 1 ? runs[0].id : null;
}

export function setActiveRun(projectDir, runId) {
  fs.mkdirSync(path.join(projectDir, STATE_DIR), { recursive: true });
  fs.writeFileSync(activeFile(projectDir), runId + '\n');
}

export function loadRun(projectDir, runId = getActiveRunId(projectDir)) {
  if (!runId) throw new StateError('No active run. Start one with: qa run new --title "..." --source "..."');
  const f = runFile(projectDir, runId);
  if (!fs.existsSync(f)) throw new StateError(`Run not found: ${runId}`);
  const run = readJson(f);
  if (run.schemaVersion !== SCHEMA_VERSION) throw new StateError(`Unsupported run schema ${run.schemaVersion}`);
  return run;
}

export function saveRun(projectDir, run) {
  run.updatedAt = nowIso();
  writeJsonAtomic(runFile(projectDir, run.id), run);
  return run;
}

/** Apply `mutator` to the run under a lock and persist. Returns the mutator's result. */
export function mutateRun(projectDir, runId, mutator) {
  const id = runId || getActiveRunId(projectDir);
  if (!id) throw new StateError('No active run.');
  return withLock(projectDir, id, () => {
    const run = loadRun(projectDir, id);
    const result = mutator(run);
    saveRun(projectDir, run);
    return result;
  });
}

/**
 * Create a run, or resume the existing one for the same source (idempotent).
 * source: { type: 'text'|'file'|'github-issue'|'url', ref: string, content?: string }
 */
export function createRun(projectDir, { title, source, environment = null, profiles = [] }) {
  if (!title) throw new StateError('A run needs a title');
  if (!source?.type || !source?.ref) throw new StateError('A run needs a source {type, ref}');
  const sourceFingerprint = sha256Text(`${source.type}|${source.ref}|${source.content ?? ''}`);
  const existing = listRuns(projectDir).find((r) => r.source.fingerprint === sourceFingerprint && r.title === title);
  if (existing) {
    setActiveRun(projectDir, existing.id);
    return { run: existing, resumed: true };
  }
  const date = nowIso().slice(0, 10).replace(/-/g, '');
  let id = `${date}-${slugify(title, 40)}`;
  let n = 2;
  while (fs.existsSync(runDir(projectDir, id))) id = `${date}-${slugify(title, 40)}-${n++}`;
  const run = {
    schemaVersion: SCHEMA_VERSION,
    id,
    title,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    environment,
    profiles,
    source: { type: source.type, ref: source.ref, fingerprint: sourceFingerprint, content: source.content ?? null },
    phases: Object.fromEntries(PHASES.map((p) => [p, { status: 'pending', updatedAt: null, notes: null }])),
    requirements: [],
    risks: [],
    scenarios: [],
    executions: [],
    findings: [],
    recommendations: [],
    log: [],
  };
  run.phases.intake = { status: 'done', updatedAt: nowIso(), notes: `Source registered: ${source.type}:${source.ref}` };
  fs.mkdirSync(path.join(runDir(projectDir, id), 'evidence'), { recursive: true });
  fs.mkdirSync(path.join(runDir(projectDir, id), 'reports'), { recursive: true });
  saveRun(projectDir, run);
  setActiveRun(projectDir, id);
  return { run, resumed: false };
}

function nextId(list, prefix) {
  const max = list.reduce((m, x) => Math.max(m, Number(String(x.id).split('-')[1]) || 0), 0);
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

function log(run, action, detail) {
  run.log.push({ at: nowIso(), action, detail });
}

function assertIn(value, allowed, field) {
  if (!allowed.includes(value)) throw new StateError(`Invalid ${field} "${value}". Allowed: ${allowed.join(', ')}`);
}

function assertRefs(run, ids = [], collection, label) {
  for (const id of ids) {
    if (!run[collection].some((x) => x.id === id)) throw new StateError(`Unknown ${label} ${id}`);
  }
}

// ---------- phases ----------
export function setPhase(run, phase, status, notes = null) {
  assertIn(phase, PHASES, 'phase');
  assertIn(status, ['pending', 'in_progress', 'done', 'blocked', 'skipped'], 'phase status');
  run.phases[phase] = { status, updatedAt: nowIso(), notes };
  log(run, 'phase', `${phase} -> ${status}`);
}

export function nextPhase(run) {
  return PHASES.find((p) => !['done', 'skipped'].includes(run.phases[p].status)) || null;
}

// ---------- requirements / risks / scenarios (upserts keep resume idempotent) ----------
export function addRequirement(run, { text, source = null, key = null, ambiguities = [] }) {
  if (!text) throw new StateError('Requirement text is required');
  const k = key || sha256Text(text.trim().toLowerCase()).slice(0, 16);
  const existing = run.requirements.find((r) => r.key === k);
  if (existing) return { item: existing, created: false };
  const item = { id: nextId(run.requirements, 'REQ'), key: k, text: text.trim(), source, ambiguities };
  run.requirements.push(item);
  log(run, 'requirement', item.id);
  return { item, created: true };
}

export function addRisk(run, { description, impact, probability, requirementIds = [], mitigation = null }) {
  if (!description) throw new StateError('Risk description is required');
  for (const v of [impact, probability]) assertIn(v, ['high', 'medium', 'low'], 'impact/probability');
  assertRefs(run, requirementIds, 'requirements', 'requirement');
  const key = sha256Text(description.trim().toLowerCase()).slice(0, 16);
  const existing = run.risks.find((r) => r.key === key);
  if (existing) return { item: existing, created: false };
  const score = { high: 3, medium: 2, low: 1 };
  const s = score[impact] * score[probability];
  const level = s >= 6 ? 'high' : s >= 3 ? 'medium' : 'low';
  const item = { id: nextId(run.risks, 'RSK'), key, description, impact, probability, level, requirementIds, mitigation };
  run.risks.push(item);
  log(run, 'risk', item.id);
  return { item, created: true };
}

export function addScenario(run, s) {
  const { title, type = 'functional', layer = 'web', priority = 'P2', requirementIds = [], riskIds = [] } = s;
  if (!title) throw new StateError('Scenario title is required');
  assertIn(type, SCENARIO_TYPES, 'scenario type');
  assertIn(layer, LAYERS, 'layer');
  assertIn(priority, PRIORITIES, 'priority');
  assertRefs(run, requirementIds, 'requirements', 'requirement');
  assertRefs(run, riskIds, 'risks', 'risk');
  if (s.knownBug && !KNOWN_BUG_POLICY.includes(s.knownBug)) throw new StateError('knownBug must be "expected-failure"');
  const key = s.key || sha256Text(title.trim().toLowerCase()).slice(0, 16);
  const existing = run.scenarios.find((x) => x.key === key);
  if (existing) return { item: existing, created: false };
  const item = {
    id: nextId(run.scenarios, 'SCN'),
    key,
    title: title.trim(),
    type,
    layer,
    priority,
    requirementIds,
    riskIds,
    profile: s.profile ?? null,
    data: s.data ?? null,
    state: s.state ?? null,
    preconditions: s.preconditions ?? null,
    steps: s.steps ?? null,
    expected: s.expected ?? null,
    gherkin: s.gherkin ?? null,
    automation: s.automation ?? null,
    documentation: s.documentation ?? null,
    knownBug: s.knownBug ?? null,
  };
  run.scenarios.push(item);
  log(run, 'scenario', item.id);
  return { item, created: true };
}

export function linkAutomation(run, scenarioId, automation) {
  const sc = run.scenarios.find((x) => x.id === scenarioId);
  if (!sc) throw new StateError(`Unknown scenario ${scenarioId}`);
  sc.automation = { ...(sc.automation || {}), ...automation };
  log(run, 'automation', scenarioId);
  return sc;
}

/** Link the scenario's test-case documentation (wiki page, Notion, Markdown file, test management tool). */
export function linkDocumentation(run, scenarioId, { link, title = null, tool = null }) {
  const sc = run.scenarios.find((x) => x.id === scenarioId);
  if (!sc) throw new StateError(`Unknown scenario ${scenarioId}`);
  if (!link) throw new StateError('documentation needs --link <url or file path>');
  sc.documentation = { link, title, tool };
  log(run, 'documentation', scenarioId);
  return sc;
}

/**
 * Automated: the scenario is linked to an automated test (set by `scenario link` or automatically by the
 * Playwright, JUnit and API importers). Documented: the test case is written down, either linked to a
 * document (`scenario doc`) or recorded in the run with steps and expected result (or Gherkin).
 */
export function automationOf(sc) {
  return sc.automation?.file || sc.automation?.test ? sc.automation : null;
}
export function documentationOf(sc) {
  if (sc.documentation?.link) return { kind: 'link', ...sc.documentation };
  if (sc.gherkin || (sc.steps && sc.expected)) return { kind: 'inline' };
  return null;
}

// ---------- evidence + executions ----------
/** Copy a file into the run's evidence folder (content-addressed, so re-imports do not duplicate). */
export function storeEvidence(projectDir, run, file, { type = 'file', label = null } = {}) {
  if (!fs.existsSync(file)) throw new StateError(`Evidence file not found: ${file}`);
  const hash = sha256File(file);
  const ext = path.extname(file).toLowerCase();
  const name = `${hash.slice(0, 12)}-${slugify(path.basename(file, ext), 60)}${ext}`;
  const dest = path.join(runDir(projectDir, run.id), 'evidence', name);
  if (!fs.existsSync(dest)) fs.copyFileSync(file, dest);
  const inferred =
    type !== 'file' ? type : ['.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? 'screenshot' : ext === '.zip' ? 'trace' : ['.webm', '.mp4'].includes(ext) ? 'video' : ['.json', '.txt', '.log', '.xml', '.har'].includes(ext) ? 'log' : 'file';
  return { type: inferred, path: toPosix(path.join('evidence', name)), sha256: hash, label };
}

/**
 * Record one execution. Idempotent: the same fingerprint is never stored twice.
 * Evidence policy: 'passed' and 'failed' require at least one evidence file.
 */
export function recordExecution(projectDir, run, cfg, e) {
  const { scenarioId, status, evidenceFiles = [], evidence = [], executor = 'manual', notes = null, sourceRef = null, executedAt = nowIso(), durationMs = null, environment = run.environment, actual = null } = e;
  if (!run.scenarios.some((s) => s.id === scenarioId)) throw new StateError(`Unknown scenario ${scenarioId}`);
  assertIn(status, EXEC_STATUSES, 'execution status');
  const stored = [...evidence, ...evidenceFiles.map((f) => (typeof f === 'string' ? storeEvidence(projectDir, run, f) : storeEvidence(projectDir, run, f.path, f)))];
  const required = cfg?.evidence?.requiredFor || ['passed', 'failed'];
  if (required.includes(status) && stored.length === 0) {
    throw new StateError(`Evidence policy: a "${status}" result for ${scenarioId} needs at least one evidence file (screenshot, log, response or trace). Record it as "blocked" or "not_run" if it could not be executed.`);
  }
  if (['blocked', 'skipped'].includes(status) && !notes) throw new StateError(`A "${status}" result needs --notes explaining why`);
  const fingerprint = sha256Text(JSON.stringify([scenarioId, status, sourceRef || executedAt, stored.map((x) => x.sha256).sort()]));
  const existing = run.executions.find((x) => x.fingerprint === fingerprint);
  if (existing) return { item: existing, created: false };
  const item = { id: nextId(run.executions, 'EXE'), scenarioId, status, executedAt, executor, environment, durationMs, notes, actual, sourceRef, evidence: stored, fingerprint };
  run.executions.push(item);
  log(run, 'execution', `${item.id} ${scenarioId} ${status}`);
  return { item, created: true };
}

/**
 * Move non-essential evidence out of the run folder (e.g. out of the Git repository), keeping its SHA-256 in
 * run.json and an `archived` flag. Kept in place: every log, and the first screenshot of each failed execution
 * (or of every execution with keep = 'all-first-screenshots'). Nothing is deleted: files are moved to `dest`.
 * The destination path is NOT written to run.json (it may reveal local folders).
 */
export const ARCHIVE_POLICIES = ['screenshots-and-logs', 'failed-screenshots'];

export function archiveEvidence(projectDir, run, { dest, keep = 'screenshots-and-logs' }) {
  if (!dest) throw new StateError('archive needs --dest <folder outside the repository>');
  if (!ARCHIVE_POLICIES.includes(keep)) throw new StateError(`--keep must be one of: ${ARCHIVE_POLICIES.join(', ')}`);
  const base = runDir(projectDir, run.id);
  const target = path.join(path.resolve(dest), run.id);
  const keepPaths = new Set();
  for (const e of run.executions) {
    e.evidence.filter((ev) => ev.type === 'log').forEach((ev) => keepPaths.add(ev.path));
    // default: every screenshot stays with its scenario (passed and failed alike); only technical
    // attachments (traces, videos, error-context files) leave the repository
    if (keep === 'screenshots-and-logs') e.evidence.filter((ev) => ev.type === 'screenshot').forEach((ev) => keepPaths.add(ev.path));
    const firstShot = e.evidence.find((ev) => ev.type === 'screenshot');
    if (firstShot && keep === 'failed-screenshots' && e.status === 'failed') keepPaths.add(firstShot.path);
    if (!e.evidence.some((ev) => keepPaths.has(ev.path)) && e.evidence[0]) keepPaths.add(e.evidence[0].path);
  }
  let moved = 0;
  let bytes = 0;
  for (const e of run.executions) {
    for (const ev of e.evidence) {
      if (keepPaths.has(ev.path) || ev.archived) continue;
      const src = path.join(base, ev.path);
      if (fs.existsSync(src)) {
        const to = path.join(target, ev.path);
        fs.mkdirSync(path.dirname(to), { recursive: true });
        bytes += fs.statSync(src).size;
        fs.copyFileSync(src, to);
        if (sha256File(to) !== ev.sha256) throw new StateError(`Copy verification failed for ${ev.path}; nothing removed`);
        fs.unlinkSync(src);
        moved++;
      }
      ev.archived = true;
    }
  }
  log(run, 'archive', `${moved} file(s) moved out of the run folder (${keep})`);
  return { moved, megabytes: Math.round((bytes / 1e6) * 10) / 10, kept: keepPaths.size };
}

/** Bring archived evidence back into the run folder. Each file must match its recorded SHA-256. */
export function restoreEvidence(projectDir, run, { from, types = null }) {
  if (!from) throw new StateError('restore needs --from <archive folder>');
  const src = path.join(path.resolve(from), run.id);
  const base = runDir(projectDir, run.id);
  let restored = 0;
  const missing = [];
  for (const e of run.executions)
    for (const ev of e.evidence) {
      if (!ev.archived || (types && !types.includes(ev.type))) continue;
      const dst = path.join(base, ev.path);
      const f = path.join(src, ev.path);
      if (!fs.existsSync(dst)) {
        if (!fs.existsSync(f)) {
          missing.push(ev.path);
          continue;
        }
        if (sha256File(f) !== ev.sha256) throw new StateError(`Hash mismatch for ${ev.path}: archived copy was altered; nothing restored for it`);
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.copyFileSync(f, dst);
        restored++;
      }
      delete ev.archived;
    }
  log(run, 'restore', `${restored} file(s) restored`);
  return { restored, missing };
}

/** Latest execution per executor/configuration (e.g. playwright/chromium, playwright/firefox). */
export function latestExecutionsByConfiguration(run, scenarioId) {
  const byExec = new Map();
  for (const e of run.executions.filter((x) => x.scenarioId === scenarioId)) {
    const cur = byExec.get(e.executor);
    if (!cur || e.executedAt.localeCompare(cur.executedAt) > 0 || (e.executedAt === cur.executedAt && e.id.localeCompare(cur.id) > 0)) byExec.set(e.executor, e);
  }
  return [...byExec.values()];
}

export function latestExecution(run, scenarioId) {
  return run.executions.filter((x) => x.scenarioId === scenarioId).sort((a, b) => a.executedAt.localeCompare(b.executedAt) || a.id.localeCompare(b.id)).at(-1) || null;
}

// ---------- findings ----------
export function addFinding(run, f) {
  const {
    kind, title, severity = null, priority = null, scenarioIds = [], executionIds = [], requirementIds = [], steps = null,
    expected = null, actual = null, environment = run.environment, rationale = null, severityRationale = null, priorityRationale = null, tags = [],
  } = f;
  assertIn(kind, FINDING_KINDS, 'finding kind');
  if (!title) throw new StateError('Finding title is required');
  assertRefs(run, scenarioIds, 'scenarios', 'scenario');
  assertRefs(run, executionIds, 'executions', 'execution');
  assertRefs(run, requirementIds, 'requirements', 'requirement');
  if (priority !== null) assertIn(priority, PRIORITIES, 'priority');
  const exes = executionIds.map((id) => run.executions.find((x) => x.id === id)).filter(Boolean);
  if (kind === 'defect') {
    assertIn(severity, SEVERITIES, 'severity');
    if (!priority) throw new StateError('A defect needs --priority (P1|P2|P3): severity is the technical impact, priority is how urgently it must be fixed');
    if (!severityRationale || !priorityRationale) throw new StateError('A defect needs --severity-rationale and --priority-rationale');
    const backed = exes.filter((x) => x.status === 'failed' && x.evidence.length > 0);
    if (backed.length === 0) throw new StateError('A defect must reference at least one failed execution with evidence (--executions EXE-xxx). Unverified suspicions are recorded as kind "question"; observed but unexploited exposures as kind "risk".');
    if (!expected || !actual) throw new StateError('A defect needs --expected and --actual');
  }
  if (kind === 'risk') {
    if (!exes.some((x) => x.evidence.length > 0)) throw new StateError('A risk finding must reference an execution whose evidence shows the observed condition');
    if (!rationale) throw new StateError('A risk finding needs --rationale describing the possible harm and why it was not demonstrated');
    if (severity !== null) assertIn(severity, SEVERITIES, 'severity');
  }
  if (kind === 'environment' && executionIds.length === 0) throw new StateError('An environment problem must reference the blocked/failed execution it affected');
  const key = sha256Text(`${kind}|${title.trim().toLowerCase()}`).slice(0, 16);
  const existing = run.findings.find((x) => x.key === key);
  if (existing) return { item: existing, created: false };
  const cleanTags = [...new Set(tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean))];
  const item = {
    id: nextId(run.findings, 'FND'), key, kind, title, severity, priority, status: 'open', tags: cleanTags,
    securityClass: securityClassOf(kind, cleanTags),
    scenarioIds, executionIds, requirementIds, steps, expected, actual, environment, rationale, severityRationale, priorityRationale, createdAt: nowIso(),
  };
  run.findings.push(item);
  log(run, 'finding', `${item.id} ${kind}`);
  return { item, created: true };
}

export function addRecommendation(run, { text, basis = [] }) {
  if (!text) throw new StateError('Recommendation text is required');
  const key = sha256Text(text.trim().toLowerCase()).slice(0, 16);
  const existing = run.recommendations.find((x) => x.key === key);
  if (existing) return { item: existing, created: false };
  const item = { id: nextId(run.recommendations, 'REC'), key, text, basis };
  run.recommendations.push(item);
  return { item, created: true };
}
