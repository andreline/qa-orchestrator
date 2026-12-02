import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJson } from './fsutil.mjs';

export const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const STATE_DIR = '.qa-orchestrator';

function isObject(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}

export function deepMerge(base, over) {
  if (!isObject(base) || !isObject(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = isObject(v) && isObject(base[k]) ? deepMerge(base[k], v) : v;
  return out;
}

/** Walk up from `start` looking for a .qa-orchestrator directory; fall back to CLAUDE_PROJECT_DIR or start. */
export function findProjectDir(start = process.cwd()) {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, STATE_DIR, 'config.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(process.env.CLAUDE_PROJECT_DIR || start);
}

export function loadConfig(projectDir = findProjectDir()) {
  const defaults = readJson(path.join(PLUGIN_ROOT, 'config', 'defaults.json'));
  const projectFile = path.join(projectDir, STATE_DIR, 'config.json');
  const project = readJson(projectFile, {});
  const cfg = deepMerge(defaults, project);
  cfg.__projectDir = projectDir;
  cfg.__projectConfigFile = fs.existsSync(projectFile) ? projectFile : null;
  return cfg;
}

/** Resolve whether a URL targets an authorized test environment. */
export function checkEnvironmentUrl(url, cfg) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return { allowed: false, reason: `Invalid URL: ${url}` };
  }
  const host = u.hostname.toLowerCase();
  const blocked = (cfg.security?.blockedHosts || []).map((h) => h.toLowerCase());
  if (blocked.some((b) => host === b || host.endsWith('.' + b))) {
    return { allowed: false, reason: `Host ${host} is in security.blockedHosts` };
  }
  for (const [name, env] of Object.entries(cfg.environments || {})) {
    if (!env.allowed) continue;
    let eu;
    try {
      eu = new URL(env.baseUrl);
    } catch {
      continue;
    }
    const ehost = eu.hostname.toLowerCase();
    const isLocal = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(ehost);
    if (host === ehost || (isLocal && ['localhost', '127.0.0.1', '[::1]', '::1'].includes(host))) {
      return { allowed: true, environment: name };
    }
  }
  return {
    allowed: false,
    reason: `Host ${host} is not declared as an allowed environment in .qa-orchestrator/config.json`,
  };
}
