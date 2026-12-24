import { buildSearchIndex } from '../../build/index.ts';
import type { Catalog, Component, Plugin, PluginDocs } from '../../build/types.ts';
import { entriesOf } from '../../src/search/entries.ts';
import { loadIndex } from '../../src/search/search.ts';

type PluginSpec = { name: string; description: string; keywords?: string[]; tags?: string[]; author?: string; created: string; updated: string; readme?: string; components?: { type: Component['type']; name: string; description?: string; body?: string; tools?: string[] }[] };

export function makePlugin(s: PluginSpec): { plugin: Plugin; docs: PluginDocs } {
  const documents: Record<string, string> = {};
  const docs = s.readme ? [{ id: 'readme', title: 'README', path: 'README.md', sourceUrl: 'https://github.com/o/r/blob/x/README.md', truncated: false }] : [];
  if (s.readme) documents.readme = s.readme;
  const components: Component[] = (s.components ?? []).map((c) => {
    const slug = c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const id = `${c.type}/${slug}`;
    if (c.body) documents[id] = c.body;
    return { id: `${c.type}:${s.name}/${slug}`, type: c.type, plugin: s.name, name: c.name, slug, ...(c.description ? { description: c.description } : {}),
      ...(c.body ? { doc: { id, title: c.name, path: `${slug}.md`, sourceUrl: 'https://github.com/o/r/blob/x/f.md', truncated: false } } : {}), ...(c.tools ? { declared: { tools: c.tools } } : {}) };
  });
  const plugin: Plugin = {
    id: `plugin:${s.name}`, name: s.name, description: s.description, version: '1.0.0', createdAt: s.created, updatedAt: s.updated,
    ...(s.author ? { author: { name: s.author } } : {}), keywords: s.keywords ?? [], tags: s.tags ?? [], dependencies: [],
    install: { command: `claude plugin install ${s.name}@mkt` }, source: { path: `plugins/${s.name}`, url: 'https://github.com/o/r/tree/x' },
    components, docs, docsFile: `data/docs/${s.name}.00000000.json`, declared: { hooks: [], mcpServers: [], notes: [] }, hasReadme: !!s.readme, warnings: [],
  };
  return { plugin, docs: { schemaVersion: 1, plugin: s.name, documents } };
}

export function makeCatalog(specs: PluginSpec[]) {
  const made = specs.map(makePlugin);
  const catalog: Catalog = {
    schemaVersion: 1, build: { commit: 'a'.repeat(40), committedAt: '2026-03-01T00:00:00Z', repository: 'o/r', ref: 'main' },
    marketplace: { name: 'mkt', owner: { name: 'O' }, setupCommand: 'claude plugin marketplace add o/r' }, renames: {}, plugins: made.map((m) => m.plugin),
  };
  const docs = Object.fromEntries(made.map((m) => [m.plugin.name, m.docs]));
  return { catalog, docs, entries: entriesOf(catalog), index: () => loadIndex(buildSearchIndex(catalog, docs)), json: () => buildSearchIndex(catalog, docs) };
}

export const GOLDEN: PluginSpec[] = [
  { name: 'code-review', description: 'Reviews code changes for bugs and style problems.', keywords: ['review', 'quality'], author: 'Alice', created: '2026-01-01T00:00:00Z', updated: '2026-02-10T00:00:00Z',
    readme: '# Code review\nAutomated pull request feedback using zebrafish heuristics.',
    components: [
      { type: 'skill', name: 'code-review', description: 'Review code for correctness before merging', body: '# Review\nWalk the diff and report issues. quokka marker.', tools: ['Read', 'Grep'] },
      { type: 'agent', name: 'reviewer', description: 'An agent that critiques patches' },
    ] },
  { name: 'docs-writer', description: 'Generates documentation for APIs and libraries.', keywords: ['documentation', 'writing'], tags: ['api'], author: 'Bob', created: '2026-01-15T00:00:00Z', updated: '2026-01-20T00:00:00Z',
    components: [{ type: 'skill', name: 'api-docs', description: 'Write API documentation from source files' }, { type: 'command', name: 'doc-gen', description: 'Generate docs now' }] },
  { name: 'git-helper', description: 'Small helpers for git workflows.', keywords: ['git'], author: 'Alice', created: '2026-02-01T00:00:00Z', updated: '2026-02-05T00:00:00Z',
    components: [{ type: 'hook', name: 'PreToolUse Bash' }, { type: 'mcp', name: 'gitserver' }] },
];
