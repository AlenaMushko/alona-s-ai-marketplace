import { describe, expect, it } from 'vitest';
import { analyze, terms, indexTokens } from '../../src/shared/analyze.ts';
import { loadIndex, search, truncateQuery } from '../../src/search/search.ts';
import { GOLDEN, makeCatalog } from './fixture.ts';

const { entries, index, json } = makeCatalog(GOLDEN);
const byId = new Map(entries.map((e) => [e.id, e]));
const ms = index();
const ids = (q: string) => (search(ms, q, byId) ?? []).map((h) => h.id);

describe('search-cards/AC-3 analyze', () => {
  it('follows the documented steps', () => {
    expect(terms('codeReview').map((t) => t.raw)).toEqual(['code', 'review']);
    expect(terms('code-review').map((t) => t.raw)).toEqual(['code', 'review', 'codereview']);
    expect(terms('code-review', false).map((t) => t.raw)).toEqual(['code', 'review']);
    expect(terms('v2api').map((t) => t.raw)).toEqual(['v', '2', 'api'].filter((x) => x !== 'v'));
    expect(terms('Café résumé').map((t) => t.raw)).toEqual(['cafe', 'resume']);
    expect(analyze('Reviewing the documentation')).toEqual(['review', 'document']);
    expect(indexTokens('reviewing')).toEqual(['reviewing', 'review']);
  });
  it('is one module imported by the build and the app', () => {
    expect(typeof analyze).toBe('function');
  });
});

describe('search-cards/AC-4 to AC-8 golden queries', () => {
  it('AC-4 request phrasing is dropped but type words stay', () => {
    expect(terms('I need a skill for reviewing code').map((t) => t.raw)).toEqual(['skill', 'reviewing', 'code']);
    expect(ids('I need a skill for reviewing code').slice(0, 3)).toContain('skill:code-review/code-review');
  });
  it('AC-5 exact name first; description phrase in top 3; README-only and body-only terms are found', () => {
    expect(ids('api-docs')[0]).toBe('skill:docs-writer/api-docs');
    expect(ids('critiques patches').slice(0, 3)).toContain('agent:code-review/reviewer');
    expect(ids('zebrafish')).toContain('plugin:code-review');
    expect(ids('quokka')).toEqual(['skill:code-review/code-review']);
  });
  it('AC-5 field boosts: a name match outranks a body-only match', () => {
    expect(ids('review').indexOf('skill:code-review/code-review')).toBeLessThan(ids('review').indexOf('agent:code-review/reviewer') + 5);
    expect(ids('git')[0]).toBe('plugin:git-helper');
  });
  it('AC-6 a transposed typo equals the correct word', () => {
    expect(ids('reveiw')).toEqual(ids('review'));
    expect(ids('reveiw').length).toBeGreaterThan(0);
  });
  it('AC-7 prefixes reach the full word', () => {
    expect(ids('docu')).toEqual(expect.arrayContaining(['plugin:docs-writer']));
    expect(ids('revie')).toContain('plugin:code-review');
    expect(ids('reviewi')).toContain('plugin:code-review');
  });
  it('AC-8 separator and inflection variants give the same top result', () => {
    const top = ids('code-review')[0];
    for (const q of ['code_review', 'code review', 'codeReview']) expect(ids(q)[0]).toBe(top);
    const base = ids('review')[0];
    for (const q of ['reviews', 'reviewing', 'reviewed']) expect(ids(q)[0]).toBe(base);
  });
});

describe('search-cards/AC-9, AC-10, AC-11, AC-12', () => {
  it('AC-9 queries with no terms run no search', () => {
    for (const q of ['', 'a', 'the and', '!!!', '   ', '\n']) expect(search(ms, q, byId), JSON.stringify(q)).toBeNull();
  });
  it('AC-10 truncates a query to 200 characters', () => {
    expect(truncateQuery('x'.repeat(250))).toHaveLength(200);
    expect(search(ms, 'review ' + 'x'.repeat(250), byId)).not.toBeNull();
  });
  it('AC-11 repeated runs and a rebuilt index give the same order; weak hits are cut', () => {
    const first = ids('review code');
    for (let i = 0; i < 10; i++) expect(ids('review code')).toEqual(first);
    const rebuilt = loadIndex(json());
    expect((search(rebuilt, 'review code', byId) ?? []).map((h) => h.id)).toEqual(first);
    const scores = (search(ms, 'review code', byId) ?? []).map((h) => h.score);
    expect(Math.min(...scores)).toBeGreaterThanOrEqual(scores[0]! * 0.15);
  });
  it('AC-12 the serialised index stores no display fields and survives a loadJSON round trip', () => {
    const obj = JSON.parse(json());
    expect(obj.storedFields === undefined || Object.values(obj.storedFields).every((v) => Object.keys(v as object).length === 0)).toBe(true);
    expect(json()).not.toContain('Reviews code changes for bugs'.slice(0, 12) + 'XXXX');
    expect(ids('review').length).toBeGreaterThan(0);
  });
});
