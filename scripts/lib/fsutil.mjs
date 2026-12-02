import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';

export function readJson(file, fallback = undefined) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (fallback !== undefined && err.code === 'ENOENT') return fallback;
    throw err;
  }
}

/** Atomic JSON write: write to a temp file in the same directory, then rename. */
export function writeJsonAtomic(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, file);
}

export function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function sha256Text(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

export function toPosix(p) {
  return p.split(path.sep).join('/');
}

export function slugify(s, max = 48) {
  return String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max) || 'item';
}

/**
 * Remove machine-specific absolute paths (which reveal user names and folder layout) from text that
 * becomes evidence. Known roots become "<project>"; any remaining home directory becomes "<home>".
 */
export function sanitizeLocalPaths(text, roots = []) {
  if (!text) return text;
  let out = String(text);
  const variants = (p) => {
    const r = path.resolve(p);
    return [r, r.replace(/\\/g, '/'), r.replace(/\\/g, '\\\\')];
  };
  for (const root of roots.filter(Boolean).sort((a, b) => b.length - a.length)) {
    for (const v of variants(root)) out = out.split(v).join('<project>');
  }
  for (const v of variants(os.homedir())) out = out.split(v).join('<home>');
  return out
    .replace(/\b[A-Za-z]:(\\{1,2}|\/)Users(\\{1,2}|\/)[^\\/\s"'`]+/g, '<home>')
    .replace(/\/(?:Users|home)\/[^/\s"'`]+/g, '<home>');
}

export function nowIso() {
  return new Date().toISOString();
}

export function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    if (process.stdin.isTTY) return resolve('');
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => (data += c));
    process.stdin.on('end', () => resolve(data));
  });
}
