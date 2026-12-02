// Built-in declarative HTTP runner. Specs are JSON, so they are easy to review in a PR and easy for
// an agent to generate. Every request/response pair is saved as evidence (secrets redacted).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkEnvironmentUrl } from '../lib/config.mjs';
import { recordExecution, StateError } from '../lib/state.mjs';
import { slugify } from '../lib/fsutil.mjs';

export function jsonPath(obj, expr) {
  if (!expr.startsWith('$')) throw new Error(`JSONPath must start with $: ${expr}`);
  const parts = expr.slice(1).match(/\.[^.[\]]+|\[\d+\]/g) || [];
  let cur = obj;
  for (const p of parts) {
    if (cur == null) return undefined;
    cur = p.startsWith('[') ? cur[Number(p.slice(1, -1))] : cur[p.slice(1)];
  }
  if (expr.endsWith('.length') && Array.isArray(cur)) return cur.length;
  return cur;
}

function interpolate(value, vars) {
  if (typeof value === 'string') {
    return value.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => {
      if (k.startsWith('env.')) return process.env[k.slice(4)] ?? '';
      return vars[k] !== undefined ? String(vars[k]) : `{{${k}}}`;
    });
  }
  if (Array.isArray(value)) return value.map((v) => interpolate(v, vars));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, interpolate(v, vars)]));
  return value;
}

const SENSITIVE_HEADER = /^(authorization|cookie|set-cookie|x-api-key|proxy-authorization)$/i;
function redactHeaders(h) {
  return Object.fromEntries(Object.entries(h || {}).map(([k, v]) => [k, SENSITIVE_HEADER.test(k) ? '[REDACTED]' : v]));
}

function check(name, ok, expected, actual) {
  return { name, ok, expected, actual };
}

export async function executeRequest(baseUrl, req, vars) {
  const r = interpolate(req, vars);
  const url = new URL(r.path || '/', baseUrl).toString();
  const headers = { ...(r.headers || {}) };
  let body;
  if (r.json !== undefined) {
    body = JSON.stringify(r.json);
    headers['content-type'] ??= 'application/json';
  } else if (r.body !== undefined) body = String(r.body);
  const started = Date.now();
  let res;
  let text = '';
  let error = null;
  try {
    res = await fetch(url, { method: (r.method || 'GET').toUpperCase(), headers, body, signal: AbortSignal.timeout(r.timeoutMs || 15000) });
    text = await res.text();
  } catch (err) {
    error = err.message;
  }
  const elapsedMs = Date.now() - started;
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  const assertions = [];
  const exp = r.expect || {};
  if (error) assertions.push(check('request completed', false, 'HTTP response', error));
  else {
    if (exp.status !== undefined) assertions.push(check('status', [].concat(exp.status).includes(res.status), exp.status, res.status));
    // statusClass: "2xx" | "4xx" | ... (e.g. invalid input must be a client error, never a server error)
    if (exp.statusClass) assertions.push(check('status class', String(res.status)[0] === String(exp.statusClass)[0], exp.statusClass, res.status));
    for (const [p, v] of Object.entries(exp.jsonPath || {})) {
      const actual = json ? jsonPath(json, p) : undefined;
      // values that come from {{variables}} are strings: compare them as text against primitives
      const same = JSON.stringify(actual) === JSON.stringify(v) || (typeof v === 'string' && actual !== null && typeof actual !== 'object' && String(actual) === v);
      assertions.push(check(`jsonPath ${p}`, same, v, actual));
    }
    for (const t of [].concat(exp.bodyNotContains || [])) assertions.push(check(`body does not contain ${JSON.stringify(t)}`, !text.toLowerCase().includes(String(t).toLowerCase()), `no "${t}"`, text.toLowerCase().includes(String(t).toLowerCase()) ? text.slice(0, 200) : 'absent'));
    for (const p of exp.jsonPathExists || []) {
      const actual = json ? jsonPath(json, p) : undefined;
      assertions.push(check(`jsonPath ${p} exists`, actual !== undefined && actual !== null, 'present', actual));
    }
    if (exp.bodyContains) assertions.push(check('body contains', text.includes(exp.bodyContains), exp.bodyContains, text.slice(0, 200)));
    for (const [h, v] of Object.entries(exp.headers || {})) assertions.push(check(`header ${h}`, (res.headers.get(h) || '').includes(v), v, res.headers.get(h)));
    if (exp.maxMs) assertions.push(check('response time', elapsedMs <= exp.maxMs, `<= ${exp.maxMs} ms`, `${elapsedMs} ms`));
  }
  const captured = {};
  for (const [k, p] of Object.entries(r.capture || {})) if (json) captured[k] = jsonPath(json, p);
  return {
    name: r.name,
    request: { method: (r.method || 'GET').toUpperCase(), url, headers: redactHeaders(headers), body: r.json ?? r.body ?? null },
    response: error ? null : { status: res.status, headers: redactHeaders(Object.fromEntries(res.headers)), body: json ?? text.slice(0, 20000), elapsedMs },
    assertions,
    passed: assertions.length > 0 && assertions.every((a) => a.ok),
    captured,
  };
}

/** Execute every request of a spec (no state changes). Refuses environments that are not authorized. */
export async function executeSpec(specFile, cfg) {
  const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
  const env = checkEnvironmentUrl(spec.baseUrl, cfg);
  if (!env.allowed) throw new StateError(`Refusing to run: ${env.reason}`);
  const vars = interpolate({ ...(spec.variables || {}) }, {}); // resolves {{env.X}} inside variables
  const results = [];
  for (const req of spec.requests || []) {
    const r = await executeRequest(spec.baseUrl, req, vars);
    Object.assign(vars, r.captured);
    results.push({ scenario: req.scenario || null, ...r });
  }
  return { spec: path.basename(specFile), environment: env.environment, stamp: new Date().toISOString(), results };
}

export function summarize(exec) {
  return {
    spec: exec.spec,
    environment: exec.environment,
    requests: exec.results.length,
    passed: exec.results.filter((r) => r.passed).length,
    results: exec.results.map((r) => ({ scenario: r.scenario, name: r.name, passed: r.passed, failed: r.assertions.filter((a) => !a.ok) })),
  };
}

/** Record executed results as one execution per scenario, with each request/response pair as evidence. */
export function recordApiResults(projectDir, run, cfg, exec) {
  const { results, stamp } = exec;
  const env = { environment: exec.environment };
  const summary = { ...summarize(exec), recorded: [] };
  {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-orch-api-'));
    const byScenario = new Map();
    results.filter((r) => r.scenario).forEach((r) => byScenario.set(r.scenario, [...(byScenario.get(r.scenario) || []), r]));
    for (const [scenarioId, rs] of byScenario) {
      const scenario = run.scenarios.find((x) => x.id === scenarioId);
      if (scenario && !scenario.automation) scenario.automation = { file: exec.spec, test: rs.map((r) => r.name).filter(Boolean).join(' + ') || null, runner: 'qa-api-runner' };
      const files = rs.map((r, i) => {
        const f = path.join(tmp, `${slugify(`${scenarioId}-${i + 1}-${r.name || r.request.method}`, 80)}.json`);
        fs.writeFileSync(f, JSON.stringify({ runner: 'qa-api-runner', executedAt: stamp, environment: env.environment, ...r }, null, 2));
        return { path: f, type: 'log', label: `HTTP ${r.request.method} ${new URL(r.request.url).pathname}` };
      });
      const failed = rs.filter((r) => !r.passed);
      // Could not reach the service at all: an environment/integration problem, not a product failure.
      const unreachable = failed.length > 0 && failed.every((r) => r.response === null);
      const status = unreachable ? 'blocked' : failed.length ? 'failed' : 'passed';
      const actual = failed.length ? failed.flatMap((r) => r.assertions.filter((a) => !a.ok).map((a) => `${r.name}: ${a.name} expected ${JSON.stringify(a.expected)} got ${JSON.stringify(a.actual)}`)).join('\n') : null;
      try {
        const notes = unreachable ? `Service unreachable: ${failed[0].assertions[0]?.actual ?? 'no response'}` : null;
        const rec = recordExecution(projectDir, run, cfg, { scenarioId, status, notes, evidenceFiles: files, executor: 'qa-api-runner', actual, sourceRef: `api:${summary.spec}:${scenarioId}:${stamp}`, environment: env.environment, executedAt: stamp });
        summary.recorded.push(`${rec.item.id} ${scenarioId} ${status}${rec.created ? '' : ' (already recorded)'}`);
      } catch (err) {
        if (!(err instanceof StateError)) throw err;
        summary.recorded.push(`${scenarioId}: ${err.message}`);
      }
    }
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  return summary;
}
