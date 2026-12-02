// Secret detection used by hooks, the audit command and the pre-publication audit.
// Patterns are public, well-known token formats plus a generic assignment rule.
// A match is a signal for a human to review, never proof that something is (or is not) a secret.

export const SECRET_PATTERNS = [
  { id: 'private-key', label: 'Private key block', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/ },
  { id: 'aws-access-key', label: 'AWS access key id', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: 'github-token', label: 'GitHub token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/ },
  { id: 'github-fine-grained', label: 'GitHub fine-grained token', re: /\bgithub_pat_[A-Za-z0-9_]{60,}\b/ },
  { id: 'gitlab-token', label: 'GitLab token', re: /\bglpat-[A-Za-z0-9_-]{20,}\b/ },
  { id: 'slack-token', label: 'Slack token', re: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/ },
  { id: 'slack-webhook', label: 'Slack webhook', re: /https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/]{20,}/ },
  { id: 'google-api-key', label: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: 'stripe-live', label: 'Stripe live key', re: /\b(?:sk|rk)_live_[0-9a-zA-Z]{20,}\b/ },
  { id: 'anthropic-key', label: 'Anthropic API key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/ },
  { id: 'openai-key', label: 'OpenAI-style API key', re: /\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b/ },
  { id: 'npm-token', label: 'npm token', re: /\bnpm_[A-Za-z0-9]{36}\b/ },
  { id: 'jwt', label: 'JSON Web Token', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
  { id: 'basic-auth-url', label: 'Credentials embedded in URL', re: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]{2,}:[^\s:/@]{3,}@[^\s/]+/i },
  {
    id: 'generic-assignment',
    label: 'Secret-like assignment',
    // key = "value" where the key name suggests a secret and the value is long and not a placeholder.
    re: /\b(?:api[_-]?key|secret|client[_-]?secret|access[_-]?token|auth[_-]?token|private[_-]?key|passwd|password)\b["']?\s*[:=]\s*["']([^"'\s]{12,})["']/i,
    placeholderGroup: 1,
  },
];

const PLACEHOLDER = /^(?:\$\{?[A-Z0-9_]+\}?|<[^>]+>|x{6,}|\*{6,}|changeme|example|placeholder|your[_-].*|redacted|process\.env\..*)$/i;

/**
 * Scan text for secret-like content.
 * @returns {{id:string,label:string,line:number,excerpt:string}[]}
 */
export function scanText(text, { allow = [] } = {}) {
  if (!text || typeof text !== 'string') return [];
  const findings = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (allow.some((a) => line.includes(a))) return;
    if (/qa-orchestrator:allow-secret/.test(line)) return; // explicit, reviewable opt-out marker
    for (const p of SECRET_PATTERNS) {
      const m = line.match(p.re);
      if (!m) continue;
      if (p.placeholderGroup && PLACEHOLDER.test(m[p.placeholderGroup])) continue;
      findings.push({ id: p.id, label: p.label, line: idx + 1, excerpt: redact(line.trim()) });
    }
  });
  return findings;
}

export function redact(s) {
  const t = s.length > 140 ? s.slice(0, 140) + '…' : s;
  return t.replace(/([A-Za-z0-9_\-]{6})[A-Za-z0-9_\-]{8,}/g, '$1••••');
}
