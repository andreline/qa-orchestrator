#!/usr/bin/env node
// Pre-publication audit: secrets, sensitive data, confidentiality terms, metadata, git history,
// dependencies and plugin health. Produces audit/AUDIT_REPORT.generated.md.
// An automated pass is a signal for human review. It is NOT legal clearance to publish.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scanText } from '../scripts/lib/secrets.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
const results = [];
const add = (id, status, title, details = []) => results.push({ id, status, title, details });

// ---------------------------------------------------------------- inventory
const files = git('ls-files', '-co', '--exclude-standard').split('\n').filter(Boolean).filter((f) => f !== 'audit/AUDIT_REPORT.generated.md').filter((f) => fs.existsSync(path.join(ROOT, f)));
const isBinary = (buf) => buf.subarray(0, 8000).includes(0);
const textFiles = [];
const binaryFiles = [];
for (const f of files) {
  const buf = fs.readFileSync(path.join(ROOT, f));
  (isBinary(buf) ? binaryFiles : textFiles).push({ f, buf });
}
const hidden = files.filter((f) => f.split('/').some((p) => p.startsWith('.')));
add('inventory', 'info', `Inventory: ${files.length} files (${textFiles.length} text, ${binaryFiles.length} binary), ${hidden.length} hidden`, hidden.filter((f) => !f.includes('/evidence/')).slice(0, 60));

// ---------------------------------------------------------------- secrets in files
const secretHits = [];
for (const { f, buf } of textFiles) scanText(buf.toString('utf8')).forEach((h) => secretHits.push(`${f}:${h.line} ${h.label}: ${h.excerpt}`));
// zipped traces: scan the raw bytes too (deflated content is not visible, so list them for manual review)
const zips = binaryFiles.filter((b) => b.f.endsWith('.zip')).map((b) => b.f);
add('secrets-files', secretHits.length ? 'fail' : 'pass', 'No secret-like values in working tree text files', secretHits);
if (zips.length) add('secrets-archives', 'info', `${zips.length} compressed archives (Playwright traces) are extracted in memory and scanned below`, zips.slice(0, 10));

// ---------------------------------------------------------------- traces: unzip in memory via node's zlib (store/deflate only)
import zlib from 'node:zlib';
function* zipEntries(buf) {
  let i = 0;
  while ((i = buf.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), i)) !== -1) {
    const method = buf.readUInt16LE(i + 8);
    const csize = buf.readUInt32LE(i + 18);
    const nlen = buf.readUInt16LE(i + 26);
    const elen = buf.readUInt16LE(i + 28);
    const name = buf.subarray(i + 30, i + 30 + nlen).toString();
    const start = i + 30 + nlen + elen;
    const data = buf.subarray(start, start + csize);
    try {
      yield { name, data: method === 0 ? data : method === 8 ? zlib.inflateRawSync(data) : null };
    } catch {
      yield { name, data: null };
    }
    i = start + Math.max(csize, 1);
  }
}
const traceHits = [];
for (const z of zips) {
  for (const e of zipEntries(fs.readFileSync(path.join(ROOT, z)))) {
    if (!e.data || /\.(png|jpe?g|webp)$/.test(e.name) || isBinary(e.data)) continue;
    scanText(e.data.toString('utf8')).forEach((h) => traceHits.push(`${z} › ${e.name}:${h.line} ${h.label}`));
  }
}
if (zips.length) add('secrets-traces', traceHits.length ? 'fail' : 'pass', 'No secret-like values inside Playwright trace archives', traceHits.slice(0, 30));

// ---------------------------------------------------------------- git history
const history = git('log', '--all', '-p', '--no-color', '--text');
const histHits = scanText(history).map((h) => `history line ${h.line} ${h.label}: ${h.excerpt}`);
add('secrets-history', histHits.length ? 'fail' : 'pass', 'No secret-like values anywhere in git history (all commits, all branches)', histHits.slice(0, 30));
const protectedInHistory = git('log', '--all', '--name-only', '--pretty=format:').split('\n').filter((f) => /(^|\/)\.env($|\.(?!example$))|\.(pem|key|p12|pfx)$|id_rsa|storage-?state.*\.json$|(^|\/)\.auth\//i.test(f));
add('protected-files-history', protectedInHistory.length ? 'fail' : 'pass', 'No credential/session files were ever committed', [...new Set(protectedInHistory)]);

// ---------------------------------------------------------------- commit metadata
const authors = [...new Set(git('log', '--all', '--format=%an <%ae>|%cn <%ce>').split('\n').filter(Boolean).flatMap((l) => l.split('|')))];
const nonNoreply = authors.filter((a) => !/noreply/i.test(a));
add('commit-identities', nonNoreply.length ? 'warn' : 'pass', 'Commit author/committer identities (review before publishing)', authors);
const remotes = git('remote', '-v').trim();
add('git-remotes', remotes ? 'warn' : 'pass', 'Git remotes configured (none expected before approval)', remotes ? remotes.split('\n') : ['none']);

// ---------------------------------------------------------------- confidentiality denylist (private, never committed)
const denyFile = path.join(ROOT, 'audit', 'denylist.local.txt');
if (fs.existsSync(denyFile)) {
  const terms = fs.readFileSync(denyFile, 'utf8').split('\n').map((t) => t.trim()).filter((t) => t && !t.startsWith('#'));
  const hits = [];
  for (const t of terms) {
    const re = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    for (const { f, buf } of textFiles) if (re.test(buf.toString('utf8'))) hits.push(`term #${terms.indexOf(t) + 1} in ${f}`);
    if (re.test(history)) hits.push(`term #${terms.indexOf(t) + 1} in git history`);
    if (authors.some((a) => re.test(a))) hits.push(`term #${terms.indexOf(t) + 1} in commit metadata`);
    for (const z of zips) if (re.test(fs.readFileSync(path.join(ROOT, z)).toString('latin1'))) hits.push(`term #${terms.indexOf(t) + 1} in ${z} (raw bytes)`);
  }
  add('denylist', hits.length ? 'fail' : 'pass', `Confidentiality denylist: ${terms.length} private term(s) checked in files, traces, history and metadata`, hits);
} else {
  add('denylist', 'warn', 'Confidentiality denylist not configured: create audit/denylist.local.txt (git-ignored) with company names, product names, domains and people that must never appear', []);
}

// ---------------------------------------------------------------- personal data and local paths
const ALLOWED_EMAIL = /@(qazero\.com|example\.(com|org|test|dev)|users\.noreply\.github\.com|anthropic\.com|exemplo\.com|b\.com)$/i;
const personal = [];
for (const { f, buf } of textFiles) {
  const t = buf.toString('utf8');
  for (const m of t.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) if (!ALLOWED_EMAIL.test(m[0]) && !/@(playwright|types|wdio|anthropic-ai)\//.test(m[0])) personal.push(`${f}: e-mail ${m[0]}`);
  for (const m of t.matchAll(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g)) personal.push(`${f}: CPF-like ${m[0]}`);
  // also matches JSON-escaped Windows paths (C:\\Users\\name) and forward-slash variants
  if (/[A-Za-z]:(\\+|\/)Users(\\+|\/)(?!<)[^\\/\s"']+|\/Users\/[^/\s"<]+\/|\/home\/[^/\s"<]+\//.test(t)) personal.push(`${f}: absolute local path (reveals a username)`);
}
add('personal-data', personal.length ? 'warn' : 'pass', 'Personal data and local paths (review each)', [...new Set(personal)].slice(0, 60));

// ---------------------------------------------------------------- external domains referenced
const hosts = new Map();
for (const { f, buf } of textFiles) for (const m of buf.toString('utf8').matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) hosts.set(m[1].toLowerCase(), (hosts.get(m[1].toLowerCase()) || new Set()).add(f.split('/')[0]));
add('domains', 'info', `External hosts referenced (${hosts.size}): review that none is corporate/internal`, [...hosts].sort().map(([h, where]) => `${h} (${[...where].join(', ')})`));

// ---------------------------------------------------------------- image metadata
const meta = [];
for (const { f, buf } of binaryFiles) {
  if (f.endsWith('.png')) {
    let i = 8;
    while (i < buf.length - 8) {
      const len = buf.readUInt32BE(i);
      const type = buf.subarray(i + 4, i + 8).toString('latin1');
      if (['tEXt', 'iTXt', 'zTXt', 'eXIf'].includes(type)) meta.push(`${f}: PNG ${type} chunk: ${buf.subarray(i + 8, i + 8 + Math.min(len, 60)).toString('latin1').replace(/\0/g, '=')}`);
      if (type === 'IEND') break;
      i += 12 + len;
    }
  } else if (/\.jpe?g$/i.test(f) && buf.includes(Buffer.from('Exif'))) meta.push(`${f}: JPEG EXIF block`);
}
add('image-metadata', meta.length ? 'warn' : 'pass', `Image metadata (${binaryFiles.filter((b) => /\.(png|jpe?g)$/i.test(b.f)).length} images checked for text/EXIF chunks)`, meta.slice(0, 30));

// ---------------------------------------------------------------- size
const big = files.map((f) => [f, fs.statSync(path.join(ROOT, f)).size]).filter(([, s]) => s > 2_000_000).map(([f, s]) => `${f} ${(s / 1e6).toFixed(1)} MB`);
const total = files.reduce((s, f) => s + fs.statSync(path.join(ROOT, f)).size, 0);
add('size', big.length ? 'warn' : 'pass', `Repository size ${(total / 1e6).toFixed(1)} MB; files over 2 MB listed`, big);

// ---------------------------------------------------------------- dependencies
const deps = [];
for (const pj of files.filter((f) => f.endsWith('package.json') && !f.includes('node_modules'))) {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, pj), 'utf8'));
  for (const [n, v] of Object.entries({ ...(j.dependencies || {}), ...(j.devDependencies || {}) })) {
    let lic = 'not installed';
    const p = path.join(ROOT, path.dirname(pj), 'node_modules', n, 'package.json');
    if (fs.existsSync(p)) lic = JSON.parse(fs.readFileSync(p, 'utf8')).license || 'unknown';
    deps.push(`${pj}: ${n}@${v} (license: ${lic})`);
  }
}
add('dependencies', 'info', 'Declared dependencies (plugin runtime has none; demos use Playwright)', deps.length ? deps : ['none']);

// ---------------------------------------------------------------- plugin health
const tests = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'tests/*.test.mjs'], { cwd: ROOT, encoding: 'utf8', shell: false });
const tap = (tests.stdout || '') + (tests.stderr || '');
const pass = tap.match(/^# pass (\d+)/m)?.[1];
const fail = tap.match(/^# fail (\d+)/m)?.[1];
add('plugin-tests', fail === '0' ? 'pass' : 'fail', `Plugin automated tests: ${pass ?? '?'} passed, ${fail ?? '?'} failed`, []);
const val = spawnSync('claude plugin validate . --strict', { cwd: ROOT, encoding: 'utf8', shell: true });
add('plugin-validate', val.status === 0 ? 'pass' : val.error ? 'warn' : 'fail', 'claude plugin validate . --strict', [(val.stdout || val.stderr || String(val.error || '')).split(ROOT).join('.').trim().split('\n').slice(-3).join(' ')]);

// ---------------------------------------------------------------- write report
const icon = { pass: '✅', fail: '❌', warn: '⚠️', info: 'ℹ️' };
const overall = results.some((r) => r.status === 'fail') ? 'FAIL' : results.some((r) => r.status === 'warn') ? 'PASS WITH WARNINGS' : 'PASS';
const md = [
  '# Pre-publication audit (generated)',
  '',
  `Generated: ${new Date().toISOString()} · Commit: ${git('rev-parse', '--short', 'HEAD').trim()} · Overall: **${overall}**`,
  '',
  '> Automated checks reduce risk; they do not prove that publication is authorized. A human must review every warning and confirm ownership of all content.',
  '',
  ...results.flatMap((r) => [`## ${icon[r.status]} ${r.title}`, '', `\`${r.id}\` · ${r.status}`, '', ...(r.details.length ? r.details.map((d) => `- ${String(d).replace(/\|/g, '\\|')}`) : ['- (no items)']), '']),
].join('\n');
fs.writeFileSync(path.join(ROOT, 'audit', 'AUDIT_REPORT.generated.md'), md);
for (const r of results) console.log(`${icon[r.status]} ${r.id.padEnd(24)} ${r.title}${r.details.length && r.status !== 'info' ? ` (${r.details.length})` : ''}`);
console.log(`\nOverall: ${overall} → audit/AUDIT_REPORT.generated.md`);
process.exitCode = overall === 'FAIL' ? 1 : 0;
