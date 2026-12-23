import { Suspense, lazy } from 'react';
import type { LinkContext } from '../markdown/policy.ts';
import type { DocRef } from '../../build/types.ts';

// The Markdown renderer is a separate chunk, fetched only when a detail view opens (plugin-detail/AC-4).
const Markdown = lazy(() => import('./Markdown.tsx'));

const FIELDS: [string, string][] = [
  ['name', 'Name'], ['description', 'Description'], ['model', 'Model'], ['tools', 'Tools'], ['disallowedTools', 'Disallowed tools'],
  ['allowed-tools', 'Allowed tools'], ['disallowed-tools', 'Disallowed tools'], ['version', 'Version'], ['license', 'License'],
];

/** Frontmatter is shown as a labelled list of text, never as Markdown (plugin-detail/AC-3). */
function Frontmatter({ data }: { data?: DocRef['frontmatter'] }) {
  const rows = FIELDS.filter(([k]) => data?.[k] !== undefined);
  if (!data || rows.length === 0) return null;
  return (
    <dl className="frontmatter">
      {rows.map(([k, label]) => { const v = data[k]!; return <div key={k}><dt>{label}</dt><dd>{Array.isArray(v) ? v.join(', ') : v}</dd></div>; })}
    </dl>
  );
}

export function DocBody({ doc, text, context, baseLevel }: { doc: DocRef; text: string | undefined; context: LinkContext; baseLevel: number }) {
  return (
    <div className="doc-body">
      <Frontmatter data={doc.frontmatter} />
      {text === undefined ? <p className="muted">This document is not available.</p> : (
        <Suspense fallback={<p className="muted" role="status">Loading document…</p>}>
          <Markdown text={text} context={context} baseLevel={baseLevel} />
        </Suspense>
      )}
      {doc.truncated ? (
        <p className="notice" role="status">This document is truncated. <a href={doc.sourceUrl} rel="noopener noreferrer">Read the full file on GitHub</a>.</p>
      ) : null}
    </div>
  );
}
