import { afterEach, describe, expect, it } from 'vitest';
import { buildCatalog } from '../../build/catalog.ts';
import { addPlugin, entry, makeRepo, mkt, type Repo } from './helpers.ts';

const repos: Repo[] = [];
afterEach(() => { while (repos.length) repos.pop()!.cleanup(); });
const D = '2026-01-10T12:00:00Z';
const OPTS = { repository: 'o/r', ref: 'main' };

function plugin(manifest: Record<string, unknown> = {}, files: Record<string, string> = {}, skill = true) {
  const r = makeRepo();
  repos.push(r);
  addPlugin(r, 'p', '1.0.0', manifest);
  if (!skill) r.remove('plugins/p/skills');
  for (const [rel, text] of Object.entries(files)) r.write(`plugins/p/${rel}`, text);
  r.json('.claude-plugin/marketplace.json', mkt([entry('p')])).commit(D);
  return r;
}
const build = (r: Repo) => buildCatalog(r.root, OPTS);
const names = (r: Repo) => build(r).catalog.plugins[0]!.components.map((c) => c.id);
const HOOKS = JSON.stringify({ hooks: { PostToolUse: [{ matcher: 'Write', hooks: [{ type: 'command', command: 'echo done' }] }], Stop: [{ hooks: [{ type: 'command', command: 'echo bye' }] }] } });
const MCP = JSON.stringify({ mcpServers: { db: { command: 'node', args: ['s.js'], env: { TOKEN: 'SECRET-ENV-VALUE' } }, api: { type: 'http', url: 'https://user:pw@api.example.com/v1/x?k=1', headers: { Authorization: 'SECRET-ENV-VALUE' } }, bad: { url: 'ht!tp://[' } } });

describe('data-pipeline/AC-7 component discovery', () => {
  it('finds skills, agents, commands, hooks and MCP servers in the default layout', () => {
    const r = plugin({}, {
      'agents/reviewer.md': '---\nname: reviewer\ndescription: Reviews\nmodel: sonnet\ntools: Read, Grep\ndisallowedTools: Write\n---\nBody',
      'commands/ship.md': '---\ndescription: Ship it\nallowed-tools: Bash(git add *) Bash(git status *)\n---\nShip',
      'hooks/hooks.json': HOOKS, '.mcp.json': MCP,
    });
    const p = build(r).catalog.plugins[0]!;
    expect(p.components.map((c) => c.id)).toEqual(['skill:p/hello', 'agent:p/reviewer', 'command:p/ship', 'hook:p/poststooluse-write'.replace('poststooluse', 'posttooluse'), 'hook:p/stop', 'mcp:p/api', 'mcp:p/bad', 'mcp:p/db']);
    const agent = p.components.find((c) => c.type === 'agent')!;
    expect(agent.declared).toEqual({ tools: ['Read', 'Grep'], disallowedTools: ['Write'], model: 'sonnet' });
    expect(agent.doc?.id).toBe('agent/reviewer');
    expect(p.components.find((c) => c.type === 'command')!.declared?.tools).toEqual(['Bash(git add *)', 'Bash(git status *)']);
    expect(p.declared.hooks).toEqual([
      { event: 'PostToolUse', matcher: 'Write', type: 'command', command: 'echo done' },
      { event: 'Stop', type: 'command', command: 'echo bye' },
    ]);
  });
  it('reads the plugin.json keys skills, commands, agents, hooks and mcpServers', () => {
    const r = plugin(
      { skills: './extra-skills', commands: ['./cmds/a.md'], agents: './ags', hooks: JSON.parse(HOOKS), mcpServers: './servers.json' },
      { 'extra-skills/other/SKILL.md': '---\nname: other\ndescription: o\n---\nx', 'cmds/a.md': 'Do a', 'ags/b.md': '---\nname: b\n---\nb', 'servers.json': MCP },
    );
    const ids = names(r);
    expect(ids).toEqual(expect.arrayContaining(['skill:p/hello', 'skill:p/other', 'command:p/a', 'agent:p/b', 'hook:p/stop', 'mcp:p/db']));
  });
  it('lists the ordered components in the documents file with a doc id', () => {
    const r = plugin();
    const { docs } = build(r);
    expect(Object.keys(docs.p!.documents)).toEqual(expect.arrayContaining(['skill/hello']));
  });
});

describe('data-pipeline/EC-3, EC-5, EC-9, EC-10', () => {
  it('EC-3 slug collisions fail and show both paths', () => {
    const r = plugin({}, { 'skills/a b/SKILL.md': 'x', 'skills/a-b/SKILL.md': 'y' });
    expect(() => build(r)).toThrow(/a b.*a-b|a-b.*a b/);
  });
  it('EC-5 unsupported declarations', () => {
    for (const m of [{ agents: '/abs/x' }, { agents: '../x' }, { agents: { a: 1 } }, { skills: '.' }, { skills: './' }, { commands: 5 }]) {
      expect(() => build(plugin(m)), JSON.stringify(m)).toThrow(/unsupported/);
    }
  });
  it('EC-9 references into tests, evals and dot directories', () => {
    for (const ref of ['./tests/x', './evals/x', './.git/x', './.secret/x', './node_modules/x', './k.pem']) {
      expect(() => build(plugin({ agents: ref })), ref).toThrow(/not readable|unsupported/);
    }
  });
  it('EC-10 more than 200 components in one plugin', () => {
    const files = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`commands/c${i}.md`, 'x']));
    expect(() => build(plugin({}, files))).toThrow(/202|201|200/);
  });
});

describe('data-pipeline/AC-10, EC-12, EC-14, EC-18, EC-21', () => {
  it('AC-10 publishes env and header key names, never values; EC-12 reduces URLs to the host', () => {
    const r = plugin({}, { '.mcp.json': MCP });
    const { catalog, docs } = build(r);
    const all = JSON.stringify([catalog, docs]);
    expect(all).not.toContain('SECRET-ENV-VALUE');
    expect(all).not.toContain('user:pw');
    const s = Object.fromEntries(catalog.plugins[0]!.declared.mcpServers.map((m) => [m.name, m]));
    expect(s.db).toMatchObject({ transport: 'stdio', command: 'node', args: ['s.js'], envKeys: ['TOKEN'], headerKeys: [] });
    expect(s.api).toMatchObject({ transport: 'http', host: 'api.example.com', envKeys: [], headerKeys: ['Authorization'] });
    expect(s.bad).toMatchObject({ transport: 'unknown' });
    expect(s.bad!.host).toBeUndefined();
  });
  it('EC-14 notes unsupported component kinds without indexing them', () => {
    const r = plugin({ lspServers: { a: {} }, outputStyles: './o' }, { 'bin/tool': 'x' });
    const p = build(r).catalog.plugins[0]!;
    expect(p.declared.notes.join(' ')).toMatch(/lspServers/);
    expect(p.declared.notes.join(' ')).toMatch(/outputStyles/);
    expect(p.declared.notes.join(' ')).toMatch(/bin/);
    expect(p.components.map((c) => c.type)).toEqual(['skill']);
  });
  it('EC-18 a SKILL.md without frontmatter takes its name from the directory, with a warning', () => {
    const r = plugin({}, { 'skills/plain/SKILL.md': '# Just text' });
    const p = build(r).catalog.plugins[0]!;
    const c = p.components.find((x) => x.slug === 'plain')!;
    expect(c.name).toBe('plain');
    expect(c.description).toBeUndefined();
    expect(p.warnings.join(' ')).toMatch(/plain/);
  });
  it('EC-21 allowed-tools as a string or a list', () => {
    const r = plugin({}, {
      'skills/s1/SKILL.md': '---\nname: s1\nallowed-tools: Read, Bash(git add *) Grep\n---\nx',
      'skills/s2/SKILL.md': '---\nname: s2\nallowed-tools:\n  - Read\n  - Bash(git status *)\n---\nx',
    });
    const c = Object.fromEntries(build(r).catalog.plugins[0]!.components.map((x) => [x.slug, x]));
    expect(c.s1!.declared?.tools).toEqual(['Read', 'Bash(git add *)', 'Grep']);
    expect(c.s2!.declared?.tools).toEqual(['Read', 'Bash(git status *)']);
  });
  it('EC-4 custom YAML tags and broken frontmatter fail', () => {
    expect(() => build(plugin({}, { 'skills/t/SKILL.md': '---\nname: !!js/function x\n---\nx' }))).toThrow(/frontmatter/);
    expect(() => build(plugin({}, { 'skills/t/SKILL.md': '---\nname: [unclosed\n---\nx' }))).toThrow(/frontmatter/);
  });
  it('EC-3 a duplicate hook is merged, not an error', () => {
    const dup = JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'a' }] }, { hooks: [{ type: 'command', command: 'b' }] }] } });
    expect(names(plugin({}, { 'hooks/hooks.json': dup }, false)).filter((i) => i.startsWith('hook:'))).toEqual(['hook:p/stop']);
  });
});

describe('data-pipeline/AC-11 publish guard', () => {
  it('fails with the path and the pattern name, never the matched text', () => {
    const token = 'ghp_' + 'a'.repeat(30);
    const r = plugin({}, { 'README.md': `# R\n${token}\n` });
    let msg = '';
    try { build(r); } catch (e) { msg = (e as Error).message; }
    expect(msg).toMatch(/README\.md/);
    expect(msg).toMatch(/GitHub token/);
    expect(msg).not.toContain(token);
  });
});
