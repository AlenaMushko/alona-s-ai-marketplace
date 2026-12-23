import { useEffect, useMemo, useRef, useState } from 'react';
import { StateMessage } from '../components/StateMessage.tsx';
import { EmptyMarketplace } from '../components/EmptyMarketplace.tsx';
import { FilterPanel } from '../components/FilterPanel.tsx';
import { ResultCard } from '../components/ResultCard.tsx';
import { Icon } from '../icons.tsx';
import { homeHref } from '../router.ts';
import { repositorySlug, type Loaded } from '../data.ts';
import { search, truncateQuery } from '../search/search.ts';
import { CLEARED, INITIAL, facets as computeFacets, filterEntries, filtersActive, type Filters } from '../search/filters.ts';
import { SORT_KEYS, defaultSort, sortEntries, type SortKey } from '../search/sort.ts';
import { ui } from '../ui-state.ts';
import { t } from '../i18n.ts';
import type { LoadState } from '../App.tsx';

const PAGE = 20;
const DEBOUNCE_MS = 85;

function useMedia(query: string): boolean {
  const [m, setM] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
}

function Hero() {
  return (
    <section className="hero panel">
      <div>
        <p className="eyebrow"><span className="dot" aria-hidden="true" />{t.hero.eyebrow}</p>
        <h1 tabIndex={-1}>{t.hero.titleStart}<br /><span>{t.hero.titleEnd}</span></h1>
        <p className="lead">{t.hero.lead}</p>
      </div>
      <svg className="artwork" viewBox="0 0 320 220" aria-hidden="true" focusable="false">
        <rect width="320" height="220" rx="22" fill="var(--art-bg)" />
        <path d="M0 55h320M0 110h320M0 165h320M80 0v220M160 0v220M240 0v220" stroke="var(--art-grid)" strokeWidth="1" />
        <rect x="40" y="36" width="128" height="86" rx="14" fill="var(--art-card)" stroke="var(--art-outline)" strokeWidth="2" />
        <rect x="150" y="92" width="130" height="92" rx="14" fill="var(--art-card)" stroke="var(--art-outline)" strokeWidth="2" />
        <circle cx="76" cy="68" r="12" fill="var(--accent)" />
        <path d="M100 62h46M100 78h32M174 124h70M174 142h52M174 160h60" stroke="var(--art-outline)" strokeWidth="4" strokeLinecap="round" />
      </svg>
    </section>
  );
}

export function Home({ state, q: routeQ, retry }: { state: LoadState; q: string; retry: () => void }) {
  const [q, setQ] = useState(routeQ);
  const [debounced, setDebounced] = useState(routeQ);
  const [filters, setFilters] = useState<Filters>(ui.filters);
  const [sortChoice, setSortChoice] = useState(ui.sort);
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(false);
  const [announce, setAnnounce] = useState('');
  const wide = useMedia('(min-width: 1024px)');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { setQ(routeQ); setDebounced(routeQ); }, [routeQ]);
  useEffect(() => { ui.lastQuery = truncateQuery(debounced); }, [debounced]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(q);
      setShown(PAGE);
      if (window.location.hash.startsWith('#/') && !window.location.hash.startsWith('#/plugin')) window.history.replaceState(null, '', homeHref(truncateQuery(q)));
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [q]);
  useEffect(() => {
    if (window.matchMedia('(min-width: 768px) and (pointer: fine)').matches) input.current?.focus({ preventScroll: true });
  }, [state.status]);

  const loaded: Loaded | undefined = state.status === 'ready' ? state.loaded : undefined;
  const hits = useMemo(() => (loaded ? search(loaded.ms, debounced, loaded.byId) : null), [loaded, debounced]);
  const searching = hits !== null;
  const base = useMemo(() => (loaded ? (hits ? hits.map((h) => loaded.byId.get(h.id)!) : loaded.entries) : []), [loaded, hits]);
  const list = useMemo(() => filterEntries(base, filters, searching), [base, filters, searching]);
  const mode = searching ? 'search' : 'browse';
  const sortKey: SortKey = sortChoice[mode] ?? defaultSort(searching);
  const sorted = useMemo(() => sortEntries(list, sortKey), [list, sortKey]);
  const facets = useMemo(() => computeFacets(base, filters, searching), [base, filters, searching]);
  const count = sorted.length;

  useEffect(() => {
    const timer = window.setTimeout(() => setAnnounce(t.results.count(count)), 300);
    return () => window.clearTimeout(timer);
  }, [count]);

  const change = (f: Filters) => { ui.filters = f; setFilters(f); setShown(PAGE); };
  const pick = (k: SortKey) => { ui.sort = { ...ui.sort, [mode]: k }; setSortChoice(ui.sort); setShown(PAGE); };
  const clearSearch = () => { setQ(''); setDebounced(''); input.current?.focus(); };
  const ready = state.status === 'ready';
  const empty = ready && state.loaded.catalog.plugins.length === 0;
  const disabled = !ready || empty;
  const repo = repositorySlug();
  const hint = state.status === 'loading' ? t.search.hintLoading
    : state.status === 'error' ? t.search.hintError
    : empty ? t.search.hintEmpty : t.search.hint;

  return (
    <>
      <Hero />
      <section className="search-block" aria-label={t.search.region}>
        <label htmlFor="q" className="search-label">{t.search.label}</label>
        <div className={`search-box panel${disabled ? ' is-disabled' : ''}`}>
          <Icon name="search" size={20} />
          <input id="q" ref={input} type="search" value={q} maxLength={200} disabled={disabled} autoComplete="off" spellCheck={false} aria-describedby="q-hint"
            onChange={(e) => setQ(e.target.value)} />
          {q && !disabled ? <button type="button" className="clear" aria-label={t.search.clear} onClick={clearSearch}><Icon name="x" size={18} /></button> : null}
        </div>
        <p id="q-hint" className="hint">{hint}</p>
      </section>

      {state.status === 'loading' ? <StateMessage icon="pulse" title={t.load.busy} busy /> : null}
      {state.status === 'error' ? (
        <StateMessage icon="x" title={t.load.failed} actions={<button type="button" className="outline-button" onClick={retry}>{t.load.retry}</button>}>
          <p>{state.error.file}: {state.error.message}</p>
          <p><a href={`https://github.com/${repo}`} rel="noopener noreferrer">{t.load.openRepository}</a></p>
        </StateMessage>
      ) : null}
      {empty ? (
        <section className="catalogue">
          <FilterPanel filters={filters} facets={computeFacets([], filters, false)} searching={false} wide={wide} open={open} disabled onToggle={() => setOpen((o) => !o)} onChange={change} />
          <div className="results">
        <EmptyMarketplace repository={repo} />
          </div>
        </section>
      ) : null}

      {ready && !empty && loaded ? (
        <section className="catalogue">
          <FilterPanel filters={filters} facets={facets} searching={searching} wide={wide} open={open} onToggle={() => setOpen((o) => !o)} onChange={change} />
          <div className="results">
            <div className="results-head">
              <h2>{searching ? t.results.searching : t.results.browsing}</h2>
              <p className="count" role="status">{announce}</p>
              <label className="sort">
                <span>{t.sort.label}</span>
                <span className="select-wrap">
                  <select value={sortKey} onChange={(e) => pick(e.target.value as SortKey)}>
                    {SORT_KEYS.map((k) => <option key={k} value={k} disabled={k === 'relevance' && !searching}>{t.sort[k]}</option>)}
                  </select>
                  <Icon name="chevron" size={16} />
                </span>
              </label>
            </div>
            {filters.types?.length === 0 ? <EmptyMarketplace repository={repo} /> : count === 0 ? (
              <StateMessage icon="search" title={t.results.noneTitle}
                actions={<>
                  {filtersActive(filters) ? <button type="button" className="outline-button" onClick={() => change(CLEARED)}>{t.filters.clear}</button> : null}
                  {searching ? <button type="button" className="outline-button" onClick={clearSearch}>{t.search.clear}</button> : null}
                </>}>
                <p>{t.results.noneText}</p>
              </StateMessage>
            ) : (
              <>
                <div className="grid">
                  {sorted.slice(0, shown).map((e) => <ResultCard key={e.id} entry={e} plugin={loaded.plugins.get(e.plugin)!} query={debounced} />)}
                </div>
                {shown < count ? <div className="more"><button type="button" className="outline-button" onClick={() => setShown((n) => n + PAGE)}>{t.results.showMore}</button></div> : null}
              </>
            )}
          </div>
        </section>
      ) : null}
    </>
  );
}
