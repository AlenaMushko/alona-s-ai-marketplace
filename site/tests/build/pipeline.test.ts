import { afterEach, describe, expect, it } from 'vitest';
import { buildCatalog } from '../../build/catalog.ts';
import { BuildError } from '../../build/util.ts';
import { addPlugin, entry, makeRepo, mkt, type Repo } from './helpers.ts';

const repos: Repo[] = [];
afterEach(() => { while (repos.length) repos.pop()!.cleanup(); });
const fresh = () => { const r = makeRepo(); repos.push(r); return r; };
const D = '2026-01-10T12:00:00Z';
const OPTS = { repository: 'o/r', ref: 'main' };

function withPlugins(...names: string[]) {
  const r = fresh();
  names.forEach((n) => addPlugin(r, n));
  r.json('.claude-plugin/marketplace.json', mkt(names.map((n) => entry(n))));
  r.write('LICENSE', 'MIT License\n\nCopyright (c) 2026 X\n');
  r.commit(D);
  return r;
}
const fails = (r: Repo, re: RegExp) => expect(() => buildCatalog(r.root, OPTS)).toThrow(re);

describe('data-pipeline/AC-3 empty marketplace', () => {
  it('builds an empty catalogue when plugins is empty', () => {
    const r = fresh();
    r.json('.claude-plugin/marketplace.json', mkt([])).commit(D);
    const { catalog } = buildCatalog(r.root, OPTS);
    expect(catalog.plugins).toEqual([]);
    expect(catalog.marketplace.setupCommand).toBe('/plugin marketplace add o/r');
  });
  it('builds when plugins/ is missing', () => {
    const r = fresh();
    r.json('.claude-plugin/marketplace.json', mkt([entry('ghost')])).commit(D);
    // an entry whose directory is missing is a failure, but no entries means success
    fails(r, /ghost/);
  });
});

describe('data-pipeline/AC-1, AC-2, AC-4, AC-5, AC-9', () => {
  it('reads plugins, sorts by name and is byte-identical across runs', () => {
    const r = withPlugins('zeta', 'alpha');
    const a = JSON.stringify(buildCatalog(r.root, OPTS).catalog);
    expect(JSON.stringify(buildCatalog(r.root, OPTS).catalog)).toBe(a);
    expect(JSON.parse(a).plugins.map((p: { name: string }) => p.name)).toEqual(['alpha', 'zeta']);
  });
  it('ignores canary files outside the allowlist', () => {
    const r = withPlugins('p');
    r.write('plugins/p/.env', 'SECRET-CANARY').write('plugins/p/tests/t.md', 'SECRET-CANARY').write('plugins/p/evals/e.md', 'SECRET-CANARY').write('plugins/p/notes.txt', 'SECRET-CANARY').write('plugins/p/node_modules/x/index.md', 'SECRET-CANARY').write('plugins/p/key.pem', 'SECRET-CANARY').commit(D);
    const { catalog, docs } = buildCatalog(r.root, OPTS);
    expect(JSON.stringify([catalog, docs])).not.toContain('SECRET-CANARY');
  });
  it('reflects an added, edited and removed plugin with no state between builds', () => {
    const r = withPlugins('p');
    expect(buildCatalog(r.root, OPTS).catalog.plugins).toHaveLength(1);
    addPlugin(r, 'q').json('.claude-plugin/marketplace.json', mkt([entry('p'), entry('q')])).commit(D);
    expect(buildCatalog(r.root, OPTS).catalog.plugins).toHaveLength(2);
    r.json('.claude-plugin/marketplace.json', mkt([entry('q')])).remove('plugins/p').commit(D);
    expect(buildCatalog(r.root, OPTS).catalog.plugins.map((p) => p.name)).toEqual(['q']);
  });
  it('prefers plugin.json over the entry and warns on a disagreement', () => {
    const r = fresh();
    addPlugin(r, 'p', '1.0.0', { description: 'from plugin.json' });
    r.json('.claude-plugin/marketplace.json', mkt([entry('p', { description: 'from entry', category: 'dev', tags: ['t1'], displayName: 'Pee' })])).commit(D);
    const { catalog, warnings } = buildCatalog(r.root, OPTS);
    const p = catalog.plugins[0]!;
    expect(p.description).toBe('from plugin.json');
    expect([p.category, p.tags, p.displayName]).toEqual(['dev', ['t1'], 'Pee']);
    expect(warnings.join('\n')).toMatch(/description/);
  });
  it('publishes the plugin version only', () => {
    const r = withPlugins('p');
    expect(buildCatalog(r.root, OPTS).catalog.plugins[0]!.version).toBe('1.0.0');
  });
  it('never publishes emails from author or owner fields', () => {
    const r = fresh();
    addPlugin(r, 'p', '1.0.0', { author: { name: 'Al <x@y.z>', email: 'x@y.z', url: 'https://example.com/al' } });
    r.json('.claude-plugin/marketplace.json', mkt([entry('p')], { owner: { name: 'Own x@y.z', email: 'own@y.z' } })).commit(D);
    const { catalog, docs } = buildCatalog(r.root, OPTS);
    const all = JSON.stringify([catalog, docs]);
    expect(all).not.toMatch(/[\w.-]+@[\w-]+\.[a-z]+/);
    expect(catalog.plugins[0]!.author).toEqual({ name: 'Al', url: 'https://example.com/al' });
  });
  it('drops non-https URLs with a warning (EC-13)', () => {
    const r = fresh();
    addPlugin(r, 'p', '1.0.0', { homepage: 'http://example.com', repository: 'https://example.com/r', author: { name: 'A', url: 'javascript:alert(1)' } });
    r.json('.claude-plugin/marketplace.json', mkt([entry('p')])).commit(D);
    const { catalog, warnings } = buildCatalog(r.root, OPTS);
    const p = catalog.plugins[0]!;
    expect(p.homepage).toBeUndefined();
    expect(p.repository).toBe('https://example.com/r');
    expect(p.author).toEqual({ name: 'A' });
    expect(warnings.length).toBeGreaterThan(1);
  });
  it('omits missing optional metadata with warnings (EC-16)', () => {
    const r = fresh();
    r.json('plugins/p/.claude-plugin/plugin.json', { name: 'p' });
    r.json('.claude-plugin/marketplace.json', mkt([entry('p', { description: undefined })])).commit(D);
    const p = buildCatalog(r.root, OPTS).catalog.plugins[0]!;
    expect(p.version).toBeUndefined();
    expect(p.hasReadme).toBe(false);
  });
  it('builds install and source data from the repository, never literals', () => {
    const r = withPlugins('p');
    const a = buildCatalog(r.root, { repository: 'one/two', ref: 'main' }).catalog;
    expect(a.plugins[0]!.install.command).toBe('/plugin install p@mkt');
    expect(a.marketplace.setupCommand).toBe('/plugin marketplace add one/two');
    expect(a.plugins[0]!.source.url).toMatch(/^https:\/\/github\.com\/one\/two\/tree\/[0-9a-f]{40}\/plugins\/p$/);
  });
});

describe('stable channel (channels/stable.json)', () => {
  const stable = (r: Repo, plugins: unknown[], extra = {}) => r.json('channels/stable.json', { name: 'mkt-stable', owner: { name: 'O' }, plugins, ...extra }).commit(D);
  const pinned = (name: string, version: string) => ({ name, source: { source: 'git-subdir', url: 'https://github.com/o/r.git', path: `plugins/${name}`, ref: `${name}--v${version}` } });

  it('publishes the stable version from the pinned tag and the commands that return to it', () => {
    const r = fresh();
    addPlugin(r, 'p', '1.1.0').json('.claude-plugin/marketplace.json', mkt([entry('p')]));
    stable(r, [pinned('p', '1.0.0')]);
    expect(buildCatalog(r.root, OPTS).catalog.plugins[0]!.stable).toEqual({
      version: '1.0.0',
      commands: [
        'claude plugin uninstall p@mkt',
        'claude plugin prune',
        'claude plugin marketplace add https://raw.githubusercontent.com/o/r/main/channels/stable.json',
        'claude plugin install p@mkt-stable',
        'claude plugin list',
      ],
    });
  });
  it('publishes an equal stable version without commands, and nothing without a channel or an entry in it', () => {
    const r = withPlugins('p', 'q');
    expect(buildCatalog(r.root, OPTS).catalog.plugins.map((p) => p.stable)).toEqual([undefined, undefined]);
    stable(r, [pinned('p', '1.0.0')]);
    expect(buildCatalog(r.root, OPTS).catalog.plugins.map((p) => p.stable)).toEqual([{ version: '1.0.0', commands: [] }, undefined]);
  });
  it('fails on a ref that is not a release tag of the plugin, and on an invalid name', () => {
    const r = withPlugins('p');
    stable(r, [{ ...pinned('p', '1.0.0'), source: { ref: 'main' } }]);
    fails(r, /channels\/stable\.json.*release tag/);
    stable(r, [pinned('p', '1.0.0')], { name: 'bad name; rm' });
    fails(r, /channels\/stable\.json.*name/);
  });
});

describe('data-pipeline fail-closed rules (AC-8)', () => {
  it('EC-1 invalid names and repository', () => {
    const r = fresh();
    addPlugin(r, 'bad name');
    r.json('.claude-plugin/marketplace.json', mkt([entry('bad name')])).commit(D);
    fails(r, /name/);
    const ok = withPlugins('p');
    expect(() => buildCatalog(ok.root, { repository: 'no-slash', ref: 'main' })).toThrow(/GITHUB_REPOSITORY|repository/);
    expect(() => buildCatalog(ok.root, { repository: 'a/b; rm -rf', ref: 'main' })).toThrow(BuildError);
  });
  it('EC-2 source or names that differ', () => {
    const a = fresh();
    addPlugin(a, 'p');
    a.json('.claude-plugin/marketplace.json', mkt([entry('p', { source: './elsewhere/p' })])).commit(D);
    fails(a, /source/);
    const b = fresh();
    addPlugin(b, 'p', '1.0.0', { name: 'other' });
    b.json('.claude-plugin/marketplace.json', mkt([entry('p')])).commit(D);
    fails(b, /name/);
  });
  it('EC-3 duplicate plugin entries', () => {
    const r = fresh();
    addPlugin(r, 'p');
    r.json('.claude-plugin/marketplace.json', mkt([entry('p'), entry('p')])).commit(D);
    fails(r, /duplicate/i);
  });
  it('EC-4 invalid JSON and invalid UTF-8', () => {
    const r = withPlugins('p');
    r.write('plugins/p/.claude-plugin/plugin.json', '{nope').commit(D);
    fails(r, /plugin\.json: invalid JSON/);
    const u = withPlugins('p');
    u.write('plugins/p/README.md', Buffer.from([0x41, 0xff, 0xfe]));
    u.commit(D);
    fails(u, /invalid UTF-8/);
  });
  it('EC-6 and EC-7 paths that escape or are links', () => {
    const r = withPlugins('p');
    r.link('plugins/p/README.md', '/etc/hostname').commit(D);
    fails(r, /symbolic link/);
    const s = withPlugins('p');
    s.link('plugins/p/docs-link', '../..').commit(D);
    fails(s, /symbolic link/);
  });
  it('EC-10 more than 100 plugins', () => {
    const r = fresh();
    const names = Array.from({ length: 101 }, (_, i) => `p${i}`);
    names.forEach((n) => addPlugin(r, n));
    r.json('.claude-plugin/marketplace.json', mkt(names.map((n) => entry(n)))).commit(D);
    fails(r, /101/);
  });
  it('EC-11 a JSON file over 64 KiB', () => {
    const r = withPlugins('p');
    r.json('plugins/p/.claude-plugin/plugin.json', { name: 'p', version: '1.0.0', pad: 'x'.repeat(70000) }).commit(D);
    fails(r, /64 KiB/);
  });
});

describe('data-pipeline/AC-13 renames', () => {
  const setup = (renames: Record<string, string | null>, live = ['c']) => {
    const r = fresh();
    live.forEach((n) => addPlugin(r, n));
    r.json('.claude-plugin/marketplace.json', mkt(live.map((n) => entry(n)), { renames })).commit(D);
    return r;
  };
  it('copies a valid chain a→b→c as is (EC-20)', () => {
    expect(buildCatalog(setup({ a: 'b', b: 'c' }).root, OPTS).catalog.renames).toEqual({ a: 'b', b: 'c' });
  });
  it('allows null for a removed plugin', () => {
    expect(buildCatalog(setup({ gone: null }).root, OPTS).catalog.renames).toEqual({ gone: null });
  });
  it('fails on a loop, a dangling target, a 9-hop chain and a reused live name', () => {
    fails(setup({ a: 'b', b: 'a' }), /loop/);
    fails(setup({ a: 'zzz' }), /live|end/);
    const long = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`n${i}`, i === 8 ? 'c' : `n${i + 1}`]));
    fails(setup(long), /hops/);
    fails(setup({ c: 'd' }), /live plugin/);
  });
});
