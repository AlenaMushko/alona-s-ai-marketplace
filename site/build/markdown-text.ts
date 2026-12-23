import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import { toString } from 'mdast-util-to-string';
import { MAX_BODY } from '../src/shared/search-options.ts';

type Node = { type: string; children?: Node[]; value?: string };
const parser = unified().use(remarkParse).use(remarkGfm);
const SKIP = new Set(['html', 'yaml', 'definition', 'footnoteDefinition']);

/** Plain text for indexing: link text, alt text, headings, lists, tables and code kept; raw HTML and link targets dropped. */
export function plainText(markdown: string): string {
  const lines: string[] = [];
  const walk = (n: Node) => {
    if (SKIP.has(n.type)) return;
    if (n.children && !['link', 'heading', 'paragraph', 'tableCell', 'emphasis', 'strong', 'delete', 'linkReference'].includes(n.type)) { n.children.forEach(walk); return; }
    const t = (n.children ?? []).filter((c) => !SKIP.has(c.type));
    const text = toString({ ...n, children: t } as never, { includeImageAlt: true }).replace(/\s+/g, ' ').trim();
    if (text) lines.push(text);
  };
  walk(parser.parse(markdown) as unknown as Node);
  return lines.join('\n').slice(0, MAX_BODY);
}
