import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildCatalog } from '../../build/catalog.ts';
import { addPlugin, entry, makeRepo, mkt, type Repo } from './helpers.ts';

const repos: Repo[] = [];
afterEach(() => { while (repos.length) repos.pop()!.cleanup(); });
const OPTS = { repository: 'o/r', ref: 'main' };
const fresh = () => { const r = makeRepo(); repos.push(r); return r; };
const plug = (r: Repo, extra: Record<string, unknown> = {}) => r.json('.claude-plugin/marketplace.json', mkt([entry('p')], extra));
const dates = (r: Repo, name = 'p') => { const p = buildCatalog(r.root, OPTS); const x = p.catalog.plugins.find((q) => q.name === name)!; return { c: x.createdAt, u: x.updatedAt, w: p.warnings.join('\n') }; };
const bump = (r: Repo, version: string) => r.json('plugins/p/.claude-plugin/plugin.json', { name: 'p', version, description: 'p', author: { name: 'A' } });

describe('data-pipeline/AC-14 dates from first-parent history', () => {
  it('gives the landing date of a merge-commit pull request, not the branch dates', () => {
    const r = fresh();
    r.json('.claude-plugin/marketplace.json', mkt([])).write('LICENSE', 'MIT License\n').commit('2026-01-02T09:00:00Z');
    r.run(['checkout', '-q', '-b', 'feat']);
    addPlugin(r, 'p', '1.0.0').commit('2026-01-05T09:00:00Z');
    plug(r).commit('2026-01-06T09:00:00Z');
    r.run(['checkout', '-q', 'main']);
    r.run(['merge', '--no-ff', '-q', '-m', 'merge feat', 'feat'], '2026-01-10T09:00:00Z');
    expect(dates(r)).toMatchObject({ c: '2026-01-10T09:00:00Z', u: '2026-01-10T09:00:00Z' });
  });
  it('a squash commit gives its own date', () => {
    const r = fresh();
    plug(r).commit('2026-01-02T09:00:00Z');
    addPlugin(r, 'p', '1.0.0').commit('2026-01-08T09:00:00Z');
    expect(dates(r)).toMatchObject({ c: '2026-01-02T09:00:00Z', u: '2026-01-08T09:00:00Z' });
  });
  it('EC-24 a docs-only change and an unbumped change do not move updatedAt; a bump does', () => {
    const r = fresh();
    addPlugin(r, 'p', '1.0.0'); plug(r).commit('2026-01-03T09:00:00Z');
    r.write('plugins/p/README.md', '# docs').commit('2026-01-04T09:00:00Z');
    r.write('plugins/p/skills/hello/SKILL.md', '---\nname: hello\n---\nchanged').commit('2026-01-05T09:00:00Z');
    expect(dates(r)).toMatchObject({ c: '2026-01-03T09:00:00Z', u: '2026-01-03T09:00:00Z' });
    bump(r, '1.1.0').commit('2026-01-06T09:00:00Z');
    expect(dates(r)).toMatchObject({ c: '2026-01-03T09:00:00Z', u: '2026-01-06T09:00:00Z' });
  });
  it('a manifest edit that keeps the version does not move updatedAt', () => {
    const r = fresh();
    addPlugin(r, 'p', '1.0.0'); plug(r).commit('2026-01-03T09:00:00Z');
    r.json('plugins/p/.claude-plugin/plugin.json', { name: 'p', version: '1.0.0', description: 'new words', author: { name: 'A' } }).commit('2026-01-09T09:00:00Z');
    expect(dates(r).u).toBe('2026-01-03T09:00:00Z');
  });
  it('EC-23 survives a rename: createdAt from the old name, updatedAt follows the version run', () => {
    const r = fresh();
    addPlugin(r, 'old', '1.0.0').json('.claude-plugin/marketplace.json', mkt([entry('old')])).commit('2026-01-02T09:00:00Z');
    r.run(['mv', 'plugins/old', 'plugins/p']);
    r.json('plugins/p/.claude-plugin/plugin.json', { name: 'p', version: '1.0.0', description: 'p', author: { name: 'A' } });
    plug(r, { renames: { old: 'p' } }).commit('2026-01-07T09:00:00Z');
    expect(dates(r)).toMatchObject({ c: '2026-01-02T09:00:00Z', u: '2026-01-02T09:00:00Z' });
    bump(r, '2.0.0').commit('2026-01-08T09:00:00Z');
    expect(dates(r)).toMatchObject({ c: '2026-01-02T09:00:00Z', u: '2026-01-08T09:00:00Z' });
  });
  it('a plugin removed and added again starts a new run', () => {
    const r = fresh();
    addPlugin(r, 'p', '1.0.0'); plug(r).commit('2026-01-02T09:00:00Z');
    r.json('.claude-plugin/marketplace.json', mkt([])).commit('2026-01-03T09:00:00Z');
    plug(r).commit('2026-01-04T09:00:00Z');
    expect(dates(r).c).toBe('2026-01-04T09:00:00Z');
  });
  it('EC-22 a shallow checkout and a non-Git directory fail', () => {
    const r = fresh();
    addPlugin(r, 'p'); plug(r).commit('2026-01-02T09:00:00Z');
    plug(r).write('x', '1').commit('2026-01-03T09:00:00Z');
    const dest = join(mkdtempSync(join(tmpdir(), 'site-shallow-')), 'c');
    execFileSync('git', ['clone', '-q', '--depth', '1', `file://${r.root}`, dest]);
    expect(() => buildCatalog(dest, OPTS)).toThrow(/full history required/);
    expect(() => buildCatalog(mkdtempSync(join(tmpdir(), 'site-nogit-')), OPTS)).toThrow(/full history required/);
  });
  it('EC-25 an uncommitted plugin uses the build commit date and warns', () => {
    const r = fresh();
    addPlugin(r, 'p'); plug(r).commit('2026-01-02T09:00:00Z');
    addPlugin(r, 'q'); r.json('.claude-plugin/marketplace.json', mkt([entry('p'), entry('q')]));
    const q = dates(r, 'q');
    expect(q).toMatchObject({ c: '2026-01-02T09:00:00Z', u: '2026-01-02T09:00:00Z' });
    expect(q.w).toMatch(/q.*history/);
  });
  it('EC-25 a date later than the build commit is clamped with a warning', () => {
    const r = fresh();
    addPlugin(r, 'p'); plug(r).commit('2026-02-01T09:00:00Z');
    r.write('x', '1').commit('2026-01-15T09:00:00Z');
    const d = dates(r);
    expect(d.c).toBe('2026-01-15T09:00:00Z');
    expect(d.w).toMatch(/clamped/);
  });
  it('EC-26 an older commit without a readable version ends the run', () => {
    const r = fresh();
    r.json('plugins/p/.claude-plugin/plugin.json', { name: 'p' }); plug(r).commit('2026-01-02T09:00:00Z');
    bump(r, '1.0.0').commit('2026-01-05T09:00:00Z');
    r.write('plugins/p/README.md', 'x').commit('2026-01-06T09:00:00Z');
    expect(dates(r)).toMatchObject({ c: '2026-01-02T09:00:00Z', u: '2026-01-05T09:00:00Z' });
  });
});

describe('data-pipeline/AC-15 licence identifier', () => {
  const lic = (text: string | null) => {
    const r = fresh();
    addPlugin(r, 'p'); plug(r);
    if (text !== null) r.write('LICENSE', text);
    r.commit('2026-01-02T09:00:00Z');
    return buildCatalog(r.root, OPTS).catalog.marketplace.license;
  };
  it('maps known headers to SPDX identifiers', () => {
    expect(lic('\n\nMIT License\n\nCopyright')).toBe('MIT');
    expect(lic('                                 Apache License\n                           Version 2.0, January 2004\n')).toBe('Apache-2.0');
    expect(lic('ISC License\n\nCopyright')).toBe('ISC');
  });
  it('omits the field for unknown text or no LICENSE', () => {
    expect(lic('Some custom terms')).toBeUndefined();
    expect(lic(null)).toBeUndefined();
  });
});
