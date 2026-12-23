import { useEffect, useMemo, useRef, useState } from 'react';
import { StateMessage } from '../components/StateMessage.tsx';
import { CopyCommand } from '../components/CopyCommand.tsx';
import { FilterPanel } from '../components/FilterPanel.tsx';
import { ResultCard } from '../components/ResultCard.tsx';
import { Icon } from '../icons.tsx';
import { homeHref } from '../router.ts';
import { repositorySlug, type Loaded } from '../data.ts';
import { search, truncateQuery } from '../search/search.ts';
import { INITIAL, facets as computeFacets, filterEntries, isInitial, type Filters } from '../search/filters.ts';
import { SORTS, defaultSort, sortEntries, type SortKey } from '../search/sort.ts';
import { ui } from '../ui-state.ts';
import { HINT } from '../strings.ts';
import { BRAND } from '../config.ts';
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
        <p className="eyebrow"><span className="dot" aria-hidden="true" />Claude Code plugins</p>
        <h1 tabIndex={-1}>Find your next<br /><span>building block.</span></h1>
        <p className="lead">Browse the plugins, skills, agents, commands, hooks and MCP servers in {BRAND}, then copy the command that installs them.</p>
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
    const t = window.setTimeout(() => {
      setDebounced(q);
      setShown(PAGE);
      if (window.location.hash.startsWith('#/') && !window.location.hash.startsWith('#/plugin')) window.history.replaceState(null, '', homeHref(truncateQuery(q)));
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(t);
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
    const t = window.setTimeout(() => setAnnounce(`${count} ${count === 1 ? 'result' : 'results'}`), 300);
    return () => window.clearTimeout(t);
  }, [count]);

  const change = (f: Filters) => { ui.filters = f; setFilters(f); setShown(PAGE); };
  const pick = (k: SortKey) => { ui.sort = { ...ui.sort, [mode]: k }; setSortChoice(ui.sort); setShown(PAGE); };
  const clearSearch = () => { setQ(''); setDebounced(''); input.current?.focus(); };
  const ready = state.status === 'ready';
  const empty = ready && state.loaded.catalog.plugins.length === 0;
  const disabled = !ready || empty;
  const repo = repositorySlug();
  const hint = state.status === 'loading' ? 'Search will be available when the catalogue loads.'
    : state.status === 'error' ? 'Retry loading the catalogue to search.'
    : empty ? 'Search is unavailable until plugins are published.' : HINT;

  return (
    <>
      <Hero />
      <section className="search-block" aria-label="Search">
        <label htmlFor="q" className="search-label">Search the marketplace</label>
        <div className={`search-box panel${disabled ? ' is-disabled' : ''}`}>
          <Icon name="search" size={20} />
          <input id="q" ref={input} type="search" value={q} maxLength={200} disabled={disabled} autoComplete="off" spellCheck={false} aria-describedby="q-hint"
            onChange={(e) => setQ(e.target.value)} />
          {q && !disabled ? <button type="button" className="clear" aria-label="Clear search" onClick={clearSearch}><Icon name="x" size={18} /></button> : null}
        </div>
        <p id="q-hint" className="hint">{hint}</p>
      </section>

      {state.status === 'loading' ? <StateMessage icon="pulse" title="Loading plugins and search data…" busy /> : null}
      {state.status === 'error' ? (
        <StateMessage icon="x" title="Couldn’t load the catalogue" actions={<button type="button" className="outline-button" onClick={retry}>Retry</button>}>
          <p>{state.error.file}: {state.error.message}</p>
          <p><a href={`https://github.com/${repo}`} rel="noopener noreferrer">Open the repository</a></p>
        </StateMessage>
      ) : null}
      {empty ? (
        <section className="catalogue">
          <FilterPanel filters={filters} facets={computeFacets([], filters, false)} searching={false} wide={wide} open={open} disabled onToggle={() => setOpen((o) => !o)} onChange={change} />
          <div className="results">
        <StateMessage icon="box" title="No plugins have been published yet">
          <p>You can still copy the marketplace setup command.</p>
          <CopyCommand command={state.status === 'ready' ? state.loaded.catalog.marketplace.setupCommand : ''} label="Copy marketplace setup command" />
          <p>Want to add one? Read <a href={`https://github.com/${repo}/blob/HEAD/CONTRIBUTING.md`} rel="noopener noreferrer">CONTRIBUTING.md</a>.</p>
        </StateMessage>
          </div>
        </section>
      ) : null}

      {ready && !empty && loaded ? (
        <section className="catalogue">
          <FilterPanel filters={filters} facets={facets} searching={searching} wide={wide} open={open} onToggle={() => setOpen((o) => !o)} onChange={change} />
          <div className="results">
            <div className="results-head">
              <h2>{searching ? 'Search results' : 'Marketplace catalogue'}</h2>
              <p className="count" role="status">{announce}</p>
              <label className="sort">
                <span>Sort by</span>
                <span className="select-wrap">
                  <select value={sortKey} onChange={(e) => pick(e.target.value as SortKey)}>
                    {SORTS.map((s) => <option key={s.key} value={s.key} disabled={s.key === 'relevance' && !searching}>{s.label}</option>)}
                  </select>
                  <Icon name="chevron" size={16} />
                </span>
              </label>
            </div>
            {count === 0 ? (
              <StateMessage icon="search" title={!isInitial(filters) ? 'No results match these filters' : `No results for “${truncateQuery(debounced)}”`}
                actions={<>
                  {!isInitial(filters) ? <button type="button" className="outline-button" onClick={() => change(INITIAL)}>Clear filters</button> : null}
                  {searching ? <button type="button" className="outline-button" onClick={clearSearch}>Clear search</button> : null}
                </>}>
                <p>Try fewer words or a different keyword.</p>
              </StateMessage>
            ) : (
              <>
                <div className="grid">
                  {sorted.slice(0, shown).map((e) => <ResultCard key={e.id} entry={e} plugin={loaded.plugins.get(e.plugin)!} query={debounced} />)}
                </div>
                {shown < count ? <div className="more"><button type="button" className="outline-button" onClick={() => setShown((n) => n + PAGE)}>Show more</button></div> : null}
              </>
            )}
          </div>
        </section>
      ) : null}
    </>
  );
}
