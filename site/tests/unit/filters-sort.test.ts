import { describe, expect, it } from 'vitest';
import { TYPE_ORDER } from '../../src/search/entries.ts';
import { INITIAL, activeCount, effectiveTypes, facets, filterEntries, isInitial, toggleType, type Filters } from '../../src/search/filters.ts';
import { defaultSort, sortEntries } from '../../src/search/sort.ts';
import { GOLDEN, makeCatalog } from './fixture.ts';

const { entries } = makeCatalog(GOLDEN);
const names = (es: typeof entries) => es.map((e) => e.name);
const f = (p: Partial<Filters>): Filters => ({ ...INITIAL, ...p });

describe('search-cards/AC-21 filters', () => {
  it('without an explicit Type, browsing lists plugins and searching covers every type', () => {
    expect(filterEntries(entries, INITIAL, false).every((e) => e.type === 'plugin')).toBe(true);
    expect(filterEntries(entries, INITIAL, true)).toHaveLength(entries.length);
    expect(effectiveTypes(INITIAL, false)).toEqual(['plugin']);
    expect(effectiveTypes(INITIAL, true)).toHaveLength(6);
  });
  it('an explicit selection of one or several types constrains browsing and search alike', () => {
    for (const searching of [false, true]) {
      expect(names(filterEntries(entries, f({ types: ['skill'] }), searching))).toEqual(['code-review', 'api-docs']);
      expect(filterEntries(entries, f({ types: ['plugin'] }), searching).every((e) => e.type === 'plugin')).toBe(true);
      expect(names(filterEntries(entries, f({ types: ['skill', 'agent'] }), searching))).toEqual(['code-review', 'reviewer', 'api-docs']);
      expect(filterEntries(entries, f({ types: TYPE_ORDER }), searching)).toHaveLength(entries.length);
    }
  });
  it('toggling starts from what the panel shows; unchecking every type is allowed and lists nothing; All selects every type', () => {
    const afterPlugins = toggleType(INITIAL, false, 'skill');
    expect(afterPlugins.types).toEqual(['plugin', 'skill']);
    expect(toggleType(afterPlugins, false, 'plugin').types).toEqual(['skill']);
    expect(toggleType(f({ types: ['skill'] }), false, 'skill').types).toEqual([]);
    expect(filterEntries(entries, toggleType(f({ types: ['skill'] }), false, 'skill'), false)).toEqual([]);
    expect(isInitial(f({ types: [] }))).toBe(false);
    expect(toggleType(INITIAL, false, 'all').types).toEqual(TYPE_ORDER);
    expect(toggleType(f({ types: TYPE_ORDER }), false, 'all').types).toEqual([]);
    expect(toggleType(INITIAL, false, 'plugin').types).toEqual([]);
    expect(toggleType(INITIAL, true, 'agent').types).toEqual(TYPE_ORDER.filter((t) => t !== 'agent'));
  });
  it('keywords and authors: any value within a group, every group must match; components inherit', () => {
    expect(names(filterEntries(entries, f({ keywords: ['git', 'review'] }), false))).toEqual(['code-review', 'git-helper']);
    expect(names(filterEntries(entries, f({ authors: ['Alice'], keywords: ['git'] }), false))).toEqual(['git-helper']);
    expect(filterEntries(entries, f({ types: TYPE_ORDER, authors: ['Bob'] }), false).map((e) => e.plugin)).toEqual(['docs-writer', 'docs-writer', 'docs-writer']);
  });
  it('counts apply the other groups; Type counts cover every document', () => {
    const c = facets(entries, f({ authors: ['Alice'] }), false);
    expect(c.types).toMatchObject({ all: 6, plugin: 2, skill: 1, agent: 1, hook: 1, mcp: 1, command: 0 });
    expect(c.keywords.find(([k]) => k === 'git')).toEqual(['git', 1]);
    expect(c.keywords.find(([k]) => k === 'writing')).toBeUndefined();
    expect(c.authors).toEqual([['Alice', 2], ['Bob', 1]]);
  });
  it('Clear all restores the initial state; it is unavailable when nothing is active', () => {
    const active = f({ types: ['skill', 'hook'], keywords: ['git'], authors: ['Bob'] });
    expect(activeCount(active)).toBe(4);
    expect(isInitial(active)).toBe(false);
    expect(isInitial(INITIAL)).toBe(true);
    expect(activeCount(INITIAL)).toBe(0);
  });
});

describe('search-cards/AC-20 sort', () => {
  const plugins = entries.filter((e) => e.type === 'plugin');
  it('defaults to Newest when browsing and Relevance when searching', () => {
    expect(defaultSort(false)).toBe('newest');
    expect(defaultSort(true)).toBe('relevance');
  });
  it('orders by created, updated and name', () => {
    expect(names(sortEntries(plugins, 'newest'))).toEqual(['git-helper', 'docs-writer', 'code-review']);
    expect(names(sortEntries(plugins, 'updated'))).toEqual(['code-review', 'git-helper', 'docs-writer']);
    expect(names(sortEntries(plugins, 'name-asc'))).toEqual(['code-review', 'docs-writer', 'git-helper']);
    expect(names(sortEntries(plugins, 'name-desc'))).toEqual(['git-helper', 'docs-writer', 'code-review']);
  });
  it('ties break by type, name then id; components use their plugin dates', () => {
    const code = entries.filter((e) => e.plugin === 'code-review');
    expect(code.map((e) => e.type)).toEqual(['plugin', 'skill', 'agent']);
    expect(sortEntries([...code].reverse(), 'newest').map((e) => e.type)).toEqual(['plugin', 'skill', 'agent']);
  });
  it('is stable across runs and keeps the ranked order for Relevance', () => {
    const ranked = [...plugins].reverse();
    expect(sortEntries(ranked, 'relevance')).toBe(ranked);
    expect(names(sortEntries(plugins, 'updated'))).toEqual(names(sortEntries([...plugins].reverse(), 'updated')));
  });
});
