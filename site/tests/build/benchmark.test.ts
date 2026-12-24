import { execFileSync } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { afterAll, describe, expect, it } from 'vitest';
import { buildCatalog } from '../../build/catalog.ts';
import { buildSearchIndex } from '../../build/index.ts';
import type { Catalog, Component, Plugin, PluginDocs } from '../../build/types.ts';
import { entriesOf } from '../../src/search/entries.ts';
import { loadIndex, search } from '../../src/search/search.ts';
import { makeRepo, type Repo } from './helpers.ts';

const WORDS = 'review code docs deploy test lint format build agent skill command hook server cache queue stream parse render token schema router theme filter sort index search plugin marketplace install update version commit branch merge release rollback changelog security audit secret config'.split(' ');
const pick = (i: number, n: number) => Array.from({ length: n }, (_, k) => WORDS[(i * 7 + k * 13 + (k * k)) % WORDS.length]).join(' ');

describe('search-cards NFR: search p95 ≤ 50 ms on 1,000 components with 2,000 characters of body', () => {
  it('measures 500 queries on the corpus', () => {
    const plugins: Plugin[] = [];
    const docs: Record<string, PluginDocs> = {};
    for (let p = 0; p < 100; p++) {
      const name = `plugin-${p}`;
      const documents: Record<string, string> = { readme: `# ${name}\n${pick(p, 150)}` };
      const components: Component[] = Array.from({ length: 10 }, (_, c) => {
        const slug = `skill-${p}-${c}`;
        documents[`skill/${slug}`] = `# ${slug}\n${pick(p * 10 + c, 300).slice(0, 2000)}`;
        return { id: `skill:${name}/${slug}`, type: 'skill', plugin: name, name: slug, slug, description: pick(p + c, 8), doc: { id: `skill/${slug}`, title: slug, path: `skills/${slug}/SKILL.md`, sourceUrl: 'https://github.com/o/r', truncated: false } };
      });
      plugins.push({ id: `plugin:${name}`, name, description: pick(p, 12), version: '1.0.0', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', author: { name: `Author ${p % 7}` }, keywords: [WORDS[p % WORDS.length]!], tags: [], dependencies: [], install: { command: `claude plugin install ${name}@m` }, source: { path: `plugins/${name}`, url: 'https://github.com/o/r' }, components, docs: [{ id: 'readme', title: 'README', path: 'README.md', sourceUrl: 'https://github.com/o/r', truncated: false }], docsFile: `data/docs/${name}.00000000.json`, declared: { hooks: [], mcpServers: [], notes: [] }, hasReadme: true, warnings: [] });
      docs[name] = { schemaVersion: 1, plugin: name, documents };
    }
    const catalog: Catalog = { schemaVersion: 1, build: { commit: 'a'.repeat(40), committedAt: '2026-02-01T00:00:00Z', repository: 'o/r', ref: 'main' }, marketplace: { name: 'm', owner: { name: 'O' }, setupCommand: 'claude plugin marketplace add o/r' }, renames: {}, plugins };
    const json = buildSearchIndex(catalog, docs);
    const entries = entriesOf(catalog);
    expect(entries).toHaveLength(1100);
    const ms = loadIndex(json);
    const byId = new Map(entries.map((e) => [e.id, e]));
    const times: number[] = [];
    for (let i = 0; i < 500; i++) {
      const q = i % 5 === 0 ? `${WORDS[i % WORDS.length]!.slice(0, 4)}` : pick(i, 1 + (i % 3));
      const t = performance.now();
      search(ms, q, byId);
      times.push(performance.now() - t);
    }
    times.sort((a, b) => a - b);
    const p95 = times[Math.floor(times.length * 0.95)]!;
    console.info(`search p95 ${p95.toFixed(1)} ms, index ${(json.length / 1024).toFixed(0)} KB`);
    expect(p95).toBeLessThanOrEqual(50);
  }, 60_000);
});

describe('data-pipeline NFR: 100 plugins × 20 versions build in under 30 s, dates included', () => {
  let repo: Repo | undefined;
  afterAll(() => repo?.cleanup());
  it('builds from a generated history of 2,000 commits', () => {
    repo = makeRepo();
    const out: string[] = [];
    let mark = 0;
    const base = Date.parse('2026-01-01T00:00:00Z') / 1000;
    const file = (path: string, text: string) => { out.push(`M 100644 inline ${path}`, `data ${Buffer.byteLength(text)}`, text); };
    for (let v = 1; v <= 20; v++) {
      for (let p = 0; p < 100; p++) {
        const name = `plugin-${String(p).padStart(3, '0')}`;
        mark++;
        out.push('commit refs/heads/main', `mark :${mark}`, `committer T <t@example.invalid> ${base + mark * 60} +0000`, `data 1`, 'c');
        file(`plugins/${name}/.claude-plugin/plugin.json`, JSON.stringify({ name, version: `1.${v}.0`, description: `${name} plugin`, author: { name: 'A' } }));
        if (v === 1) {
          file(`plugins/${name}/skills/s/SKILL.md`, '---\nname: s\ndescription: skill\n---\nBody\n');
          file('.claude-plugin/marketplace.json', JSON.stringify({ name: 'm', owner: { name: 'O' }, plugins: Array.from({ length: p + 1 }, (_, i) => ({ name: `plugin-${String(i).padStart(3, '0')}`, source: `./plugins/plugin-${String(i).padStart(3, '0')}` })) }));
        }
        out.push('');
      }
    }
    execFileSync('git', ['fast-import', '--quiet'], { cwd: repo.root, input: out.join('\n') + '\n', maxBuffer: 1 << 28 });
    repo.run(['reset', '--hard', '-q']);
    const t = performance.now();
    const { catalog } = buildCatalog(repo.root, { repository: 'o/r', ref: 'main' });
    const seconds = (performance.now() - t) / 1000;
    console.info(`build of 100 plugins × 20 versions: ${seconds.toFixed(1)} s`);
    expect(catalog.plugins).toHaveLength(100);
    expect(catalog.plugins[0]!.updatedAt).toBe(new Date((base + 1 * 60) * 1000 + 19 * 100 * 60 * 1000).toISOString().replace('.000Z', 'Z'));
    expect(seconds).toBeLessThan(30);
  }, 120_000);
});
