// Builds the site against a generated fixture repository into .e2e/ so the real catalogue never changes the tests.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { addPlugin, entry, makeRepo, mkt } from '../build/helpers.ts';

const site = fileURLToPath(new URL('../../', import.meta.url));
const e2e = `${site}.e2e`;
rmSync(e2e, { recursive: true, force: true });
mkdirSync(e2e, { recursive: true });

const r = makeRepo();
const authors = ['Alice', 'Bob', 'Carol'];
const keywords = ['alpha', 'beta', 'gamma'];
const names: string[] = [];
r.json('.claude-plugin/marketplace.json', mkt([])).write('LICENSE', 'MIT License\n\nCopyright (c) 2026 Test\n').commit('2025-12-31T09:00:00Z');
for (let i = 0; i < 45; i++) {
  const name = `tool-${String(i).padStart(2, '0')}`;
  names.push(name);
  addPlugin(r, name, '1.0.0', { description: `Tool number ${i} for everyday work`, author: { name: authors[i % 3] }, keywords: [keywords[i % 3], i % 2 ? 'odd' : 'even'] });
  r.json('.claude-plugin/marketplace.json', mkt(names.map((n) => entry(n)))).commit(`2026-01-${String(1 + (i % 28)).padStart(2, '0')}T09:00:00Z`);
}
// One richer plugin with a skill, an agent and an MCP server (the mock catalogue has no hooks and no commands).
addPlugin(r, 'code-review', '1.2.0', { description: 'Reviews code changes for bugs and style problems.', author: { name: 'Alice' }, keywords: ['review', 'quality'] });
r.write('plugins/code-review/README.md', '# Code review\n\nAutomated pull request feedback.\n')
  .write('plugins/code-review/agents/reviewer.md', '---\nname: reviewer\ndescription: Critiques patches\nmodel: sonnet\ntools: Read, Grep\n---\nYou review patches.\n')
  .json('plugins/code-review/.mcp.json', { mcpServers: { lint: { command: 'node', args: ['lint.js'], env: { TOKEN: 'x' } } } });
names.push('code-review');
// The stable channel is one release behind for code-review, equal for tool-00, and has no other plugin.
r.json('channels/stable.json', { name: 'mkt-stable', owner: { name: 'Owner' }, plugins: [['code-review', '1.1.0'], ['tool-00', '1.0.0']].map(([name, version]) => ({ name, source: { source: 'git-subdir', url: 'https://github.com/o/r.git', path: `plugins/${name}`, ref: `${name}--v${version}` } })) });
r.json('.claude-plugin/marketplace.json', mkt(names.map((n) => entry(n)))).commit('2026-02-10T09:00:00Z');

const env = { ...process.env, SITE_ROOT: r.root, SITE_DATA_DIR: `${e2e}/public/data`, SITE_START_FILE: `${e2e}/start.json`, GITHUB_REPOSITORY: 'o/r', SITE_E2E: '1' };
execFileSync(process.execPath, ['build/build.ts'], { cwd: site, env, stdio: 'inherit' });
cpSync(`${site}public`, `${e2e}/public`, { recursive: true, filter: (src) => !src.endsWith('/public/data') });
execFileSync(`${site}node_modules/.bin/vite`, ['build'], { cwd: site, env, stdio: 'inherit' });
r.cleanup();
