import { lstatSync, realpathSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';

export class BuildError extends Error {
  path: string;
  constructor(path: string, reason: string) {
    super(`${path}: ${reason}`);
    this.path = path;
  }
}

export const LIMITS = { json: 64 * 1024, markdown: 256 * 1024, frontmatter: 16 * 1024, plugins: 100, components: 200, docs: 50 };
const NAME = /^[A-Za-z0-9._-]+$/;
export const isName = (s: unknown): s is string => typeof s === 'string' && NAME.test(s);

// Control characters are stripped except tab and newline (kept only in Markdown), text is NFC.
export function clean(value: unknown, max: number, warn?: (m: string) => void, keepNewlines = false): string {
  const s = String(value ?? '').normalize('NFC').replace(keepNewlines ? /[\u0000-\u0008\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, '');
  if (s.length <= max) return s;
  warn?.(`string truncated to ${max} characters`);
  return s.slice(0, max);
}

export const sha8 = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, 8);
export const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9._-]/g, '-').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '') || 'x';

const SECRETS: [string, RegExp][] = [
  ['GitHub token (ghp_)', /ghp_[A-Za-z0-9]{10,}/],
  ['GitHub token (github_pat_)', /github_pat_[A-Za-z0-9_]{10,}/],
  ['AWS access key', /AKIA[0-9A-Z]{12,}/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['Anthropic or OpenAI style key', /sk-[A-Za-z0-9_-]{16,}/],
  ['Slack token', /xox[baprs]-[A-Za-z0-9-]{8,}/],
];
export function guardSecrets(text: string, where: string): void {
  for (const [name, re] of SECRETS) if (re.test(text)) throw new BuildError(where, `matches the secret pattern "${name}"`);
}

// Path rules (EC-6, EC-7, EC-8, EC-9). `root` is the repository, `rel` a POSIX path under it.
const DENIED_DIR = new Set(['node_modules', 'tests', 'evals']);
export function assertReadablePath(rel: string, allowDotFile?: string): void {
  const parts = rel.split('/').filter(Boolean);
  for (const [i, p] of parts.entries()) {
    const last = i === parts.length - 1;
    if (last && allowDotFile && p === allowDotFile) continue;
    if (p === '.claude-plugin' || p === '..' || p === '.') { if (p !== '.claude-plugin') throw new BuildError(rel, 'unsupported path'); continue; }
    if (p.startsWith('.') || DENIED_DIR.has(p) || /\.(pem|key)$/.test(p)) throw new BuildError(rel, 'path is not readable by the build');
  }
}

export function readRegular(root: string, rel: string, max: number): string | null {
  const abs = join(root, rel);
  let st;
  try { st = lstatSync(abs); } catch { return null; }
  if (st.isSymbolicLink()) throw new BuildError(rel, 'symbolic link');
  if (!st.isFile()) throw new BuildError(rel, 'not a regular file');
  const real = realpathSync(abs);
  const base = realpathSync(root);
  if (relative(base, real).startsWith('..')) throw new BuildError(rel, 'resolves outside the repository');
  const buf = readFileSync(abs);
  if (st.size > max) return decode(rel, buf.subarray(0, max), true);
  return decode(rel, buf, false);
}
function decode(rel: string, buf: Buffer, truncated: boolean): string {
  try {
    let b = buf;
    if (truncated) { // do not cut a multi-byte character in half
      let end = b.length;
      while (end > 0 && (b[end - 1]! & 0xc0) === 0x80) end--;
      if (end > 0 && b[end - 1]! >= 0xc0) end--;
      b = b.subarray(0, end);
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch { throw new BuildError(rel, 'invalid UTF-8'); }
}
export const isTruncated = (root: string, rel: string, max: number): boolean => {
  try { return lstatSync(join(root, rel)).size > max; } catch { return false; }
};

export function readJson(root: string, rel: string): unknown | null {
  const abs = join(root, rel);
  try { if (lstatSync(abs).size > LIMITS.json) throw new BuildError(rel, 'JSON file over 64 KiB'); } catch (e) { if (e instanceof BuildError) throw e; return null; }
  const text = readRegular(root, rel, LIMITS.json);
  if (text === null) return null;
  try { return JSON.parse(text); } catch { throw new BuildError(rel, 'invalid JSON'); }
}

/** Every symbolic link anywhere under `dir` fails the build (EC-7). node_modules is never read, so it is skipped. */
export function assertNoLinks(root: string, dir: string): void {
  let entries;
  try { entries = readdirSync(join(root, dir), { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const rel = `${dir}/${e.name}`;
    if (e.isSymbolicLink()) throw new BuildError(rel, 'symbolic link');
    if (e.isDirectory()) { if (e.name !== 'node_modules') assertNoLinks(root, rel); }
    else if (!e.isFile()) throw new BuildError(rel, 'not a regular file');
  }
}

export const posix = (p: string): string => p.split(sep).join('/');
export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
