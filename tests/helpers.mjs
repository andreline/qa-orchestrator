import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../scripts/lib/config.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CLI = path.join(ROOT, 'scripts', 'qa.mjs');

// Fake credentials are assembled at runtime so that no secret-shaped literal exists in the repository.
export const FAKE = {
  github: 'gh' + 'p_' + 'A1b2C3d4E5'.repeat(4),
  aws: 'AK' + 'IA' + 'QWERTYUIOPASDFGH',
  privateKey: '-----BEGIN ' + 'RSA PRIVATE KEY-----',
  anthropic: 'sk-' + 'ant-' + 'x'.repeat(30),
  slack: 'xo' + 'xb-' + '1234567890-abcdefghij',
};

export function tempProject({ envs = { local: 'http://localhost:4010', staging: 'https://staging.example.test' }, security = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-orch-test-'));
  const environments = Object.fromEntries(Object.entries(envs).map(([k, v]) => [k, { baseUrl: v, kind: 'test', allowed: true }]));
  fs.mkdirSync(path.join(dir, '.qa-orchestrator'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, '.qa-orchestrator', 'config.json'),
    JSON.stringify({ project: { name: 'test' }, environments, security: { blockedHosts: ['prod.example.com'], allowDataCreationIn: ['local'], ...security } }),
  );
  return { dir, cfg: loadConfig(dir), cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

export function writeFile(dir, name, content) {
  const f = path.join(dir, name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
  return f;
}

export function cli(dir, args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8' });
  let json = null;
  try {
    json = JSON.parse(r.stdout);
  } catch {}
  return { code: r.status, stdout: r.stdout, stderr: r.stderr, json };
}

export function runHook(script, payload, env = {}) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'hooks', script)], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  let json = null;
  try {
    json = r.stdout ? JSON.parse(r.stdout) : null;
  } catch {}
  return { code: r.status, stdout: r.stdout, stderr: r.stderr, json };
}
