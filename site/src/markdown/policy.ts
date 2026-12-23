import { defaultSchema, type Options as Schema } from 'rehype-sanitize';
import { visit } from 'unist-util-visit';
import type { Root } from 'mdast';

export type LinkContext = { repository: string; commit: string; plugin: string; docDir: string };
export type Link = { kind: 'link'; href: string; external: boolean } | { kind: 'text' };

/** Only https: and mailto: links survive. Relative links stay inside the plugin and become GitHub URLs at the built commit
 *  (plugin-detail/AC-7, AC-8). Everything else, including fragments and protocol-relative links, is plain text. */
export function resolveLink(raw: string | undefined, ctx: LinkContext): Link {
  const href = (raw ?? '').replace(/[\u0000-\u001F\u007F\s]+/g, '').trim();
  if (!href) return { kind: 'text' };
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(href)?.[1]?.toLowerCase();
  if (scheme) {
    if (scheme === 'mailto') return /^mailto:[^\s@]+@[^\s@]+$/i.test(href) ? { kind: 'link', href, external: true } : { kind: 'text' };
    if (scheme !== 'https') return { kind: 'text' };
    try { const u = new URL(href); return u.protocol === 'https:' && u.hostname ? { kind: 'link', href: u.href, external: true } : { kind: 'text' }; } catch { return { kind: 'text' }; }
  }
  if (href.startsWith('//') || href.startsWith('#') || href.startsWith('/') || href.startsWith('\\')) return { kind: 'text' };
  const path = href.split(/[?#]/)[0]!;
  if (!path) return { kind: 'text' };
  const out: string[] = ctx.docDir ? ctx.docDir.split('/').filter(Boolean) : [];
  for (const seg of path.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') { if (out.length === 0) return { kind: 'text' }; out.pop(); continue; }
    out.push(seg);
  }
  if (out.length === 0) return { kind: 'link', href: `https://github.com/${ctx.repository}/tree/${ctx.commit}/plugins/${ctx.plugin}`, external: true };
  const kind = path.endsWith('/') || !/\.[A-Za-z0-9]+$/.test(out[out.length - 1]!) ? 'tree' : 'blob';
  return { kind: 'link', href: `https://github.com/${ctx.repository}/${kind}/${ctx.commit}/plugins/${ctx.plugin}/${out.map(encodeURIComponent).join('/')}`, external: true };
}

/** A schema narrower than the default: no img, iframe, script, style, form, svg or math; one input (a disabled task-list
 *  checkbox); no style, class, id or event-handler attributes (plugin-detail/AC-5). */
export const SCHEMA: Schema = {
  ...defaultSchema,
  tagNames: ['p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'ul', 'ol', 'li', 'pre', 'code', 'em', 'strong', 'del', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'input'],
  attributes: {
    a: ['href'],
    ol: ['start'],
    input: [['type', 'checkbox'], 'checked', ['disabled', true]],
    th: ['align'],
    td: ['align'],
  },
  protocols: { href: ['https', 'mailto'] },
  clobber: [],
  clobberPrefix: '',
  strip: ['script', 'style'],
};

/** Images become their alt text; no image is ever loaded (plugin-detail/AC-9). Runs before sanitising. */
export function remarkImagesToText() {
  return (tree: Root) => {
    visit(tree, ['image', 'imageReference'], (node, index, parent) => {
      if (!parent || index === undefined) return;
      const alt = (node as { alt?: string | null }).alt ?? '';
      parent.children.splice(index, 1, { type: 'text', value: alt });
    });
  };
}
