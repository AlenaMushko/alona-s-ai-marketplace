import { useEffect, useState } from 'react';
import { BASE } from './config.ts';
import { LoadError } from './data.ts';
import { t } from './i18n.ts';
import type { PluginDocs } from '../build/types.ts';

export type DocsState = { status: 'loading' } | { status: 'ready'; docs: PluginDocs } | { status: 'error'; error: LoadError };

/** One plugin's document file, loaded when its detail view opens (plugin-detail EC-8 for a stale page). */
export function useDocs(docsFile: string, attempt: number): DocsState {
  const [state, setState] = useState<DocsState>({ status: 'loading' });
  useEffect(() => {
    const ctl = new AbortController();
    setState({ status: 'loading' });
    fetch(`${BASE}${docsFile}`, { signal: ctl.signal })
      .then(async (res) => {
        if (res.status === 404) throw new LoadError(docsFile, t.docs.missing, true);
        if (!res.ok) throw new LoadError(docsFile, t.docs.serverAnswered(res.status));
        const docs = (await res.json()) as PluginDocs;
        if (docs.schemaVersion !== 1 || typeof docs.documents !== 'object') throw new LoadError(docsFile, t.docs.badFormat);
        setState({ status: 'ready', docs });
      })
      .catch((e: unknown) => { if (!ctl.signal.aborted) setState({ status: 'error', error: e instanceof LoadError ? e : new LoadError(docsFile, t.docs.unreadable) }); });
    return () => ctl.abort();
  }, [docsFile, attempt]);
  return state;
}
