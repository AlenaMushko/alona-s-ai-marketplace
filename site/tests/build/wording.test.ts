import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// No site-authored string or metadata may claim "AI-powered", "smart", "semantic" or "understands" (search-cards NFR).
const BANNED = /AI-powered|\bsmart\b|\bsemantic\b|\bunderstands\b/i;
const root = fileURLToPath(new URL('../../', import.meta.url));
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.(tsx?|css|html)$/.test(e.name) ? [join(dir, e.name)] : []));

describe('site-authored wording', () => {
  it('uses none of the banned claims in the UI source, index.html or the head metadata', () => {
    const targets = [...files(join(root, 'src')), join(root, 'index.html'), join(root, 'vite.config.ts')];
    const hits = targets.filter((f) => BANNED.test(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, '$1')));
    expect(hits).toEqual([]);
  });
});
