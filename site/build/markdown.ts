import YAML from 'yaml';
import { BuildError, LIMITS, clean } from './util.ts';

export type Split = { frontmatter: Record<string, string | string[]> | null; body: string };

/** Splits and parses YAML frontmatter with the core schema; custom tags, errors and aliases beyond a small bound fail (EC-4). */
export function splitFrontmatter(text: string, path: string, warn?: (m: string) => void): Split {
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!m) return { frontmatter: null, body: text };
  const src = m[1] ?? '';
  if (src.length > LIMITS.frontmatter) throw new BuildError(path, 'frontmatter over 16 KiB');
  const doc = YAML.parseDocument(src, { schema: 'core', maxAliasCount: 10, strict: true, uniqueKeys: true });
  if (doc.errors.length || doc.warnings.length) throw new BuildError(path, `invalid frontmatter: ${(doc.errors[0] ?? doc.warnings[0])!.code}`);
  const data = doc.toJS({ maxAliasCount: 10 }) as unknown;
  const out: Record<string, string | string[]> = {};
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') out[clean(k, 100)] = clean(v, 1000, warn);
      else if (Array.isArray(v) && v.every((x) => ['string', 'number', 'boolean'].includes(typeof x))) out[clean(k, 100)] = v.map((x) => clean(x, 500, warn));
    }
  }
  return { frontmatter: out, body: text.slice(m[0].length) };
}

export function titleOf(split: Split, fallback: string): string {
  const n = split.frontmatter?.name;
  if (typeof n === 'string' && n) return clean(n, 100);
  const h = /^#\s+(.+?)\s*#*\s*$/m.exec(split.body);
  return h ? clean(h[1], 100) : fallback;
}
