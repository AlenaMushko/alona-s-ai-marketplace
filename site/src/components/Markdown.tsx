import { createElement, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { SCHEMA, remarkImagesToText, resolveLink, type LinkContext } from '../markdown/policy.ts';

// Loaded lazily, only when a detail view opens (plugin-detail/AC-4). Raw HTML is skipped, never rendered.
const heading = (level: number, base: number) => ({ children }: { children?: ReactNode }) => createElement(`h${Math.min(6, level + base - 1)}`, null, children);

/** `baseLevel` is the level that a document's own h1 gets, so rendered headings sit below the page's h1/h2 with no skipped level. */
export default function Markdown({ text, context, baseLevel }: { text: string; context: LinkContext; baseLevel: number }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm, remarkImagesToText]}
        rehypePlugins={[[rehypeSanitize, SCHEMA]]}
        urlTransform={(url) => url}
        components={{
          h1: heading(1, baseLevel), h2: heading(2, baseLevel), h3: heading(3, baseLevel), h4: heading(4, baseLevel), h5: heading(5, baseLevel), h6: heading(6, baseLevel),
          a: ({ href, children }) => {
            const link = resolveLink(href, context);
            return link.kind === 'link' ? <a href={link.href} rel="noopener noreferrer">{children}</a> : <>{children}</>;
          },
          pre: ({ children }) => <pre tabIndex={0}>{children}</pre>,
          table: ({ children }) => <div className="table-scroll" tabIndex={0}><table>{children}</table></div>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
