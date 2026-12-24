import { useCallback, useEffect, useRef, useState } from 'react';
import { BRAND } from './config.ts';
import { t } from './i18n.ts';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { LoadError, TIMEOUT_MS, load, type Loaded } from './data.ts';
import { useRoute } from './router.ts';
import { Home } from './views/Home.tsx';
import { NotFound } from './views/NotFound.tsx';
import { PluginDetail } from './views/PluginDetail.tsx';

export type LoadState = { status: 'loading' } | { status: 'ready'; loaded: Loaded } | { status: 'error'; error: LoadError };

function useCatalogue(): [LoadState, () => void] {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const ctl = new AbortController();
    const timer = window.setTimeout(() => { ctl.abort(); setState({ status: 'error', error: new LoadError('catalog', t.load.timeout) }); }, TIMEOUT_MS);
    load(ctl.signal)
      .then((loaded) => { window.clearTimeout(timer); setState({ status: 'ready', loaded }); })
      .catch((e: unknown) => { window.clearTimeout(timer); if (!ctl.signal.aborted) setState({ status: 'error', error: e instanceof LoadError ? e : new LoadError('catalog', t.load.unexpected) }); });
    return () => { window.clearTimeout(timer); ctl.abort(); };
  }, [attempt]);
  const retry = useCallback(() => {
    if (state.status === 'error' && state.error.stale) window.location.reload();
    else { setState({ status: 'loading' }); setAttempt((n) => n + 1); }
  }, [state]);
  return [state, retry];
}

export function App() {
  const route = useRoute();
  const [state, retry] = useCatalogue();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const loaded = state.status === 'ready' ? state.loaded : undefined;

  // On a route change focus moves to the new view's heading and the page scrolls to the top.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    main.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [route]);
  useEffect(() => { if (route.name !== 'plugin') document.title = route.name === 'notfound' ? t.page.title(t.notFound.title) : BRAND; }, [route]);

  return (
    <>
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); main.current?.querySelector<HTMLElement>('h1')?.focus(); }}>{t.page.skipToContent}</a>
      <Header setup={loaded && { repository: loaded.catalog.build.repository, command: loaded.catalog.marketplace.setupCommand }} route={route} />
      <main id="main" ref={main} className="container main">
        {route.name === 'home' ? <Home state={state} q={route.q} retry={retry} /> : null}
        {route.name === 'plugin' ? (loaded ? <PluginDetail route={route} loaded={loaded} /> : <Home state={state} q="" retry={retry} />) : null}
        {route.name === 'notfound' ? <NotFound /> : null}
      </main>
      <Footer catalog={loaded?.catalog} />
    </>
  );
}
