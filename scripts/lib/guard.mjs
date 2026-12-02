// Security rules evaluated by the PreToolUse hook. Pure functions: easy to unit test.
// Decision precedence: deny > ask > allow.
import fs from 'node:fs';
import path from 'node:path';
import { scanText } from './secrets.mjs';
import { checkEnvironmentUrl, STATE_DIR } from './config.mjs';
import { toPosix } from './fsutil.mjs';

const ALLOW = { decision: 'allow' };
const RANK = { allow: 0, ask: 1, deny: 2 };

export function strongest(...ds) {
  return ds.filter(Boolean).reduce((a, b) => (RANK[b.decision] > RANK[a.decision] ? b : a), ALLOW);
}

const d = (decision, rule, reason) => ({ decision, rule, reason: `[QA Orchestrator] ${reason}` });

// ------------------------------------------------------------------ paths
export function isProtectedPath(p, cfg) {
  if (!p) return false;
  const norm = toPosix(String(p)).toLowerCase();
  const exceptions = (cfg.security?.allowedPathExceptions || []).map((r) => new RegExp(r, 'i'));
  if (exceptions.some((r) => r.test(norm))) return false;
  return (cfg.security?.protectedPathPatterns || []).some((r) => new RegExp(r, 'i').test(norm));
}

function isRunStateFile(p) {
  const n = toPosix(String(p));
  return new RegExp(`(^|/)${STATE_DIR.replace('.', '\\.')}/runs/[^/]+/run\\.json$`).test(n) || new RegExp(`(^|/)${STATE_DIR.replace('.', '\\.')}/runs/[^/]+/evidence/`).test(n);
}

function isProjectConfig(p) {
  return new RegExp(`(^|/)${STATE_DIR.replace('.', '\\.')}/config\\.json$`).test(toPosix(String(p)));
}

export function evaluateRead(filePath, cfg) {
  if (isProtectedPath(filePath, cfg)) return d('deny', 'protected-path-read', `Reading ${path.basename(filePath)} is blocked: it may hold credentials or session data. Use an *.example file or ask the user to provide only the non-secret values you need.`);
  return ALLOW;
}

export function evaluateWrite(filePath, content, cfg) {
  if (isProtectedPath(filePath, cfg)) return d('deny', 'protected-path-write', `Writing ${path.basename(filePath)} is blocked: credential/session files are managed by the user, never by the agent.`);
  if (isRunStateFile(filePath)) return d('deny', 'run-state-tamper', 'Run state and evidence are append-only and can only change through the qa CLI (node qa.mjs ...). Direct edits would break the audit trail.');
  const hits = scanText(content || '');
  if (hits.length) return d('deny', 'secret-in-content', `The content looks like it contains a secret (${[...new Set(hits.map((h) => h.label))].join(', ')} at line ${hits[0].line}). Use an environment variable reference instead.`);
  if (isProjectConfig(filePath)) return d('ask', 'config-change', 'Changing .qa-orchestrator/config.json alters authorized environments and security rules. Confirm this change.');
  return ALLOW;
}

// ------------------------------------------------------------------ shell
const READ_VERBS = /(^|[\s;&|(])(cat|less|more|head|tail|type|bat|nl|xxd|od|strings|base64|get-content|gc|cp|copy|copy-item|scp|rsync|source|tar|zip|7z|sed|awk|grep|rg|findstr|select-string|openssl|curl|wget)(\s|$)/i;

function tokens(cmd) {
  return (cmd.match(/"[^"]*"|'[^']*'|[^\s;&|<>()]+/g) || []).map((t) => t.replace(/^["']|["']$/g, '').replace(/^@/, ''));
}

function urlsIn(cmd) {
  return cmd.match(/https?:\/\/[^\s"'`<>|)]+/gi) || [];
}

const RULES = [
  // ---- deny
  { decision: 'deny', rule: 'pipe-to-shell', re: /(curl|wget|iwr|invoke-webrequest)\b[^|]*\|\s*(sudo\s+)?(ba|z|k)?sh\b|\|\s*iex\b|invoke-expression/i, reason: 'Downloading and executing remote scripts is blocked.' },
  { decision: 'deny', rule: 'catastrophic-delete', re: /\brm\s+(-[a-z]*r[a-z]*f?[a-z]*|-[a-z]*f[a-z]*r[a-z]*)\s+(--no-preserve-root\s+)?(\/|~|\$home|\*|\.|\/\*|[a-z]:[\\/]?)(\s|$)|remove-item\b.*-recurse.*\s([a-z]:\\?|~|\$home|\\)(\s|$)|\b(rd|rmdir)\s+\/s\b.*\s[a-z]:\\?(\s|$)|\bformat\s+[a-z]:/i, reason: 'Recursive deletion of a root, home or whole working tree is blocked.' },
  { decision: 'deny', rule: 'force-push-protected', re: /\bgit\s+push\b.*(\s--force\b|\s-f\b|\s--force-with-lease\b).*\b(main|master|production|release)\b|\bgit\s+push\b.*\s\+(main|master)\b/i, reason: 'Force-pushing a protected branch is blocked.' },
  { decision: 'deny', rule: 'env-dump', re: /^\s*(printenv|env|set|export\s+-p|get-childitem\s+env:|gci\s+env:|dir\s+env:|ls\s+env:)\s*$|\b(printenv|env)\s*\|/i, reason: 'Dumping all environment variables would expose secrets.' },
  { decision: 'deny', rule: 'secret-var-echo', re: /\b(echo|printf|write-output|write-host|print)\b[^;&|]*\$(\{)?(env:)?[a-z0-9_]*(token|secret|password|passwd|api_?key|private_?key|credential)[a-z0-9_]*/i, reason: 'Printing a secret environment variable is blocked.' },
  { decision: 'deny', rule: 'git-add-secret', re: /\bgit\s+add\b.*(\s|\/)(\.env(?!\.(example|sample|template))\b|[^\s]*\.(pem|key|p12|pfx)\b|id_rsa|storage-?state[^\s]*\.json|\.auth\/)/i, reason: 'Staging credential or session files is blocked.' },
  // ---- ask
  { decision: 'ask', rule: 'git-push', re: /\bgit\s+push\b/i, reason: 'Pushing code to a remote repository requires your approval.' },
  { decision: 'ask', rule: 'git-remote-change', re: /\bgit\s+remote\s+(add|set-url|remove|rm)\b/i, reason: 'Changing git remotes requires your approval.' },
  { decision: 'ask', rule: 'remote-publication', re: /\bgh\s+(repo\s+(create|edit|delete|rename|archive)|release\s+(create|edit|delete|upload)|gist\s+create)\b|--visibility\s+public|\b(npm|pnpm|yarn)\s+publish\b|\bdocker\s+push\b|\bvercel\b.*--prod|\bnetlify\s+deploy\b/i, reason: 'Publishing or changing visibility of content requires your approval.' },
  { decision: 'ask', rule: 'issue-or-pr-creation', re: /\bgh\s+(issue|pr)\s+(create|edit|close|reopen|comment|merge|review|delete|lock|transfer)\b|\bgh\s+api\b.*(-X|--method)\s*(post|put|patch|delete)/i, reason: 'Creating or changing issues/PRs is an external change and requires your approval.' },
  { decision: 'ask', rule: 'destructive-git', re: /\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f|checkout\s+(--\s+)?\.(\s|$)|restore\s+(\.|--source)|branch\s+-D|stash\s+(drop|clear)|filter-branch|filter-repo|rebase\b|push\s+--delete|update-ref\s+-d|reflog\s+expire|gc\s+--prune)/i, reason: 'This git command can discard work and requires your approval.' },
  { decision: 'ask', rule: 'destructive-filesystem', re: /\brm\s+-[a-z]*r|\brm\s+-[a-z]*f|remove-item\b.*-recurse|\b(rd|rmdir)\s+\/s\b|\bdel\s+\/[sq]\b|\bfind\b.*\s-delete\b|\bshred\b|\btruncate\s+-s\s*0/i, reason: 'Recursive or forced deletion requires your approval.' },
  { decision: 'ask', rule: 'destructive-data', re: /\b(drop\s+(table|database|schema)|truncate\s+table|delete\s+from)\b|dropDatabase\(|flushall|flushdb|\bkubectl\s+delete\b|\bterraform\s+(apply|destroy)\b|\bdocker\s+(system|volume)\s+prune\b/i, reason: 'Destructive data/infrastructure operations require your approval.' },
];

const MUTATING_HTTP = /(-X|--request)\s*['"]?(post|put|patch|delete)\b|\s(-d|--data(-raw|-binary|-urlencode)?|--json|-F|--form)\s|-method\s+['"]?(post|put|patch|delete)\b|\b(http|https|xh)\s+(post|put|patch|delete)\b/i;

export function evaluateCommand(command, cfg, { cwd = process.cwd() } = {}) {
  if (!command || typeof command !== 'string') return ALLOW;
  const results = [];
  for (const r of RULES) if (r.re.test(command)) results.push(d(r.decision, r.rule, r.reason));

  // secrets typed directly into a command line
  const hits = scanText(command);
  if (hits.length) results.push(d('deny', 'secret-in-command', `The command contains a secret-like value (${hits[0].label}). Reference an environment variable instead.`));

  // reading protected files through the shell
  if (READ_VERBS.test(command)) {
    const t = tokens(command).find((tok) => isProtectedPath(tok, cfg));
    if (t) results.push(d('deny', 'protected-path-shell', `Accessing ${t} through the shell is blocked (credential/session file).`));
  }

  // URLs: blocked hosts and environment authorization
  for (const u of urlsIn(command)) {
    const env = checkEnvironmentUrl(u, cfg);
    if (!env.allowed && /blockedHosts/.test(env.reason)) results.push(d('deny', 'blocked-host', env.reason));
    else if (MUTATING_HTTP.test(command)) {
      const creationAllowed = env.allowed && (cfg.security?.allowDataCreationIn || ['local']).includes(env.environment);
      if (!creationAllowed) results.push(d('ask', 'external-write-http', `This request can create or change data at ${new URL(u).host}. Confirm that this is intended and authorized.`));
    }
  }

  // test runners pointed at a non-authorized environment
  const baseUrl = command.match(/\b(BASE_URL|PLAYWRIGHT_BASE_URL|APP_URL|TARGET_URL)\s*=\s*['"]?(https?:\/\/[^\s'"]+)/i) || command.match(/\$env:(BASE_URL|PLAYWRIGHT_BASE_URL)\s*=\s*['"](https?:\/\/[^'"]+)/i);
  if (baseUrl) {
    const env = checkEnvironmentUrl(baseUrl[2], cfg);
    if (!env.allowed) results.push(d('deny', 'unauthorized-environment', `${env.reason}. Tests only run against environments declared with "allowed": true.`));
  }

  // qa api-run: inspect the spec before it runs
  const apiRun = command.match(/qa\.mjs["']?\s+api-run\s+["']?([^\s"']+)/);
  if (apiRun) results.push(evaluateApiSpec(path.resolve(cwd, apiRun[1]), cfg));

  return strongest(...results);
}

export function evaluateApiSpec(specFile, cfg) {
  let spec;
  try {
    spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
  } catch {
    return ALLOW; // the runner itself reports unreadable specs
  }
  const baseUrl = spec.baseUrl || '';
  const env = checkEnvironmentUrl(baseUrl, cfg);
  if (!env.allowed) return d('deny', 'unauthorized-environment', `API spec targets ${baseUrl}: ${env.reason}`);
  const mutating = (spec.requests || []).some((r) => /^(post|put|patch|delete)$/i.test(r.method || 'GET'));
  const creationAllowed = (cfg.security?.allowDataCreationIn || ['local']).includes(env.environment);
  if (mutating && !creationAllowed) return d('ask', 'external-write-http', `API spec sends POST/PUT/PATCH/DELETE to environment "${env.environment}". Confirm data creation there.`);
  return ALLOW;
}

// ------------------------------------------------------------------ MCP / browser tools
const MCP_WRITE = /(^|_)(create|update|delete|remove|send|post|publish|merge|push|write|edit|comment|close|transition|archive|upload|execute|insert|patch|put|move|rename|assign|invite|share|deploy|run_query)(_|$)/i;
const NAVIGATE = /(^|_)(navigate|goto|open_url|browser_navigate|new_page|preview_start)(_|$)/i;

export function evaluateMcp(toolName, input, cfg) {
  const results = [];
  const raw = JSON.stringify(input || {});
  const hits = scanText(raw);
  if (hits.length) results.push(d('deny', 'secret-in-tool-input', `Tool input contains a secret-like value (${hits[0].label}).`));
  const action = toolName.split('__').at(-1) || toolName;
  if (NAVIGATE.test(action)) {
    const url = input?.url;
    if (url && /^https?:/i.test(url)) {
      const env = checkEnvironmentUrl(url, cfg);
      if (!env.allowed) results.push(d(/blockedHosts/.test(env.reason) ? 'deny' : 'ask', 'unauthorized-environment', `${env.reason}. Confirm that testing on this site is authorized.`));
    }
  } else if (MCP_WRITE.test(action)) {
    results.push(d('ask', 'mcp-write', `"${action}" changes data in an external tool. Confirm before it runs.`));
  }
  return strongest(...results);
}

/** Entry point used by the hook: route a PreToolUse payload to the right evaluator. */
export function evaluateToolUse(payload, cfg) {
  const { tool_name: tool = '', tool_input: input = {}, cwd } = payload || {};
  if (tool === 'Bash' || tool === 'PowerShell') return evaluateCommand(input.command, cfg, { cwd });
  if (tool === 'Read' || tool === 'NotebookRead') return evaluateRead(input.file_path || input.notebook_path, cfg);
  if (tool === 'Grep' || tool === 'Glob') return input.path ? evaluateRead(input.path, cfg) : ALLOW;
  if (tool === 'Write') return evaluateWrite(input.file_path, input.content, cfg);
  if (tool === 'Edit') return evaluateWrite(input.file_path, input.new_string, cfg);
  if (tool === 'MultiEdit') return evaluateWrite(input.file_path, (input.edits || []).map((e) => e.new_string).join('\n'), cfg);
  if (tool === 'NotebookEdit') return evaluateWrite(input.notebook_path, input.new_source, cfg);
  if (tool.startsWith('mcp__')) return evaluateMcp(tool, input, cfg);
  return ALLOW;
}
