import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseAst } from 'vite';

// Every static UI string, accessibility labels included, lives in src/i18n.ts (search-cards/AC-26).
const src = fileURLToPath(new URL('../../src/', import.meta.url));
// The strings file itself, the brand constant and the search stop words.
const EXCLUDED = new Set(['i18n.ts', 'config.ts', 'analyze.ts']);
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !EXCLUDED.has(e.name) ? [join(dir, e.name)] : []));

// Attributes that never hold text for people, and the few literals that look like words but are not UI text.
const CODE_ATTRS = new Set(['className', 'd', 'viewBox', 'transform', 'fill', 'stroke', 'rel', 'href', 'id', 'key', 'name', 'icon']);
const NOT_TEXT = new Set(['Escape']);
const LOOKS_LIKE_TEXT = /^\s*[A-Z][a-z]+|[A-Za-z’]+ [a-z]+ [a-z]+/;
const TEXT_ATTRS = new Set(['aria-label', 'title', 'label', 'placeholder', 'alt', 'aria-description']);

type Node = { type: string; [k: string]: unknown };
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && typeof (v as Node).type === 'string';

export function hardcoded(source: string, file: string): string[] {
  const found: string[] = [];
  const text = (value: string, inTextAttr: boolean) => {
    if (!NOT_TEXT.has(value) && (LOOKS_LIKE_TEXT.test(value) || (inTextAttr && /\p{L}/u.test(value)))) found.push(value);
  };
  const visit = (node: Node, inTextAttr: boolean): void => {
    if (node.type === 'ImportDeclaration' || node.type === 'TSTypeAnnotation' || node.type === 'TSTypeAliasDeclaration') return;
    if (node.type === 'BinaryExpression' && /^[!=]==$/.test(String(node.operator))) return; // comparisons with code values
    let inside = inTextAttr;
    if (node.type === 'JSXAttribute') {
      const name = String((node.name as Node).name);
      if (CODE_ATTRS.has(name)) return;
      inside = TEXT_ATTRS.has(name);
    }
    if (node.type === 'JSXText' && /\p{L}/u.test(String(node.value))) found.push(String(node.value).trim());
    if (node.type === 'Literal' && typeof node.value === 'string') text(node.value, inside);
    if (node.type === 'TemplateElement') text(String((node.value as { cooked?: string }).cooked ?? ''), inside);
    for (const v of Object.values(node)) for (const c of Array.isArray(v) ? v : [v]) if (isNode(c)) visit(c, inside);
  };
  visit(parseAst(source, { lang: 'tsx' }) as unknown as Node, false);
  return found.map((t) => `${file}: ${t}`);
}

describe('search-cards/AC-26 central UI strings', () => {
  it('no component, view or loader holds its own UI text', () => {
    expect(files(src).flatMap((f) => hardcoded(readFileSync(f, 'utf8'), relative(src, f)))).toEqual([]);
  });
  it('the notes that the build writes for the detail page come from the same file', () => {
    const build = readFileSync(join(src, '..', 'build', 'components.ts'), 'utf8');
    const notes = [...build.matchAll(/notes\.push\((.*?)\);/g)].map((m) => m[1]!);
    expect(notes.length).toBeGreaterThan(0);
    for (const note of notes) expect(note).toMatch(/^t\.declared\./);
  });
  it('index.html takes its text from the same file', () => {
    const html = readFileSync(join(src, '..', 'index.html'), 'utf8').replace(/%[A-Z_]+%/g, '').replace(/<script[\s\S]*?<\/script>|<[^>]+>/g, '');
    expect(html).not.toMatch(/\p{L}/u);
  });
  it('finds text in JSX, in labels and in error messages, and ignores code', () => {
    for (const bad of ['<p>Hello</p>', '<b aria-label="close" />', '<b aria-label={x ? "on" : `off ${y}`} />', 'throw new Error("The file was lost.")', 'const a = "Retry"', 'const a = n + " Files were lost"']) expect(hardcoded(bad, 'f.tsx'), bad).not.toEqual([]);
    for (const ok of ['<p className="Big text here">{t.x}</p>', 'const a = "data-concept"', '<p> · </p>', 'if (e.key === "Escape") x()']) expect(hardcoded(ok, 'f.tsx'), ok).toEqual([]);
  });
});
