import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildCatalog } from '../../build/catalog.ts';
import { writeData } from '../../build/write.ts';
import { addPlugin, entry, makeRepo, mkt, type Repo } from './helpers.ts';

const repos: Repo[] = [];
afterEach(() => { while (repos.length) repos.pop()!.cleanup(); });
const D = '2026-01-10T12:00:00Z';

function build(readme: string) {
  const r = makeRepo();
  repos.push(r);
  addPlugin(r, 'p').write('plugins/p/README.md', readme).json('.claude-plugin/marketplace.json', mkt([entry('p')])).commit(D);
  return buildCatalog(r.root, { repository: 'o/r', ref: 'main' });
}
const out = () => join(mkdtempSync(join(tmpdir(), 'site-out-')), 'data');

describe('data-pipeline/AC-12 content-hashed data files', () => {
  it('names catalog, index and each docs file with an 8-hex hash and records them', () => {
    const dir = out();
    const names = writeData(dir, build('# R\none'), '{"index":1}');
    expect(names.catalog).toMatch(/^data\/catalog\.[0-9a-f]{8}\.json$/);
    expect(names.index).toMatch(/^data\/search-index\.[0-9a-f]{8}\.json$/);
    const start = JSON.parse(readFileSync(join(dir, 'start.json'), 'utf8'));
    expect(start).toEqual(names);
    const catalog = JSON.parse(readFileSync(join(dir, names.catalog.replace('data/', '')), 'utf8'));
    expect(catalog.plugins[0].docsFile).toMatch(/^data\/docs\/p\.[0-9a-f]{8}\.json$/);
    expect(existsSync(join(dir, catalog.plugins[0].docsFile.replace('data/', '')))).toBe(true);
    expect(existsSync(join(dir, names.index.replace('data/', '')))).toBe(true);
  });
  it('changes names when one byte changes, and removes stale files', () => {
    const dir = out();
    const a = writeData(dir, build('# R\none'), '{"index":1}');
    const b = writeData(dir, build('# R\ntwo'), '{"index":1}');
    expect(b.catalog).not.toBe(a.catalog);
    expect(readdirSync(dir).filter((f) => f.startsWith('catalog.'))).toHaveLength(1);
  });
  it('writes byte-identical output for the same commit', () => {
    const r = build('# R\none');
    const d1 = out(), d2 = out();
    writeData(d1, r, '{}'); writeData(d2, r, '{}');
    expect(readdirSync(d1).sort()).toEqual(readdirSync(d2).sort());
  });
});
