// Content rules for the plugins in this repository. Structure is checked by scripts/check.mjs.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, test } from 'node:test';
import { catalogue, entry, plugin, REPO, tempDir, write } from './helpers.mjs';

const SDD = {
  'engineering-paved-path': {},
  'research-tools': {},
  'architecture-review': { 'engineering-paved-path': '^1.0.0' },
  'sdd-engineering': {
    'engineering-paved-path': '^1.0.0',
    'research-tools': '^1.0.0',
    'architecture-review': '^1.0.0',
  },
};
const SKILLS = [
  'drizzle-orm-patterns', 'fastify-best-practices', 'frontend-architecture', 'mermaid-diagram',
  'onion-architecture', 'postgresql-table-design', 'react-best-practices', 'react-testing-library',
  'security', 'typescript-expert', 'unit-testing', 'zod',
];
const AGENTS = ['implementation-planner', 'implementer-backend', 'implementer-ui', 'plan-verifier', 'spec-creator'];
const NOTICES = {
  'engineering-paved-path': [
    'Ivan Lapa', 'Matteo Collina', 'Seth Hobson', 'Giuseppe Trisciuoglio', 'Antigravity User', 'pproenca/dot-skills',
  ],
  'research-tools': ['Ivan Lapa'],
  'architecture-review': ['Ivan Lapa'],
  'sdd-engineering': ['Ivan Lapa'],
};
const SECTIONS = [
  'Installation', 'Capabilities', 'Usage', 'Examples', 'Dependencies', 'Configuration', 'Permissions',
  'Compatibility', 'Limitations',
];
const PROJECT_TERMS =
  /devdigest|dev-digest|reviewer-core|vendor\/shared|scripts\/agent|INSIGHTS\.md|server\/clones|repo-intel|\.claude\/(?:skills|agents)\//i;
const EXCLUDED = /\b(?:next-best-practices|test-writer|doc-writer|engineering-insights|pr-self-review)\b/;
const EDITING_TOOLS = ['Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Bash', '*'];

// ---------------------------------------------------------------- reading

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

function files(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((item) => item.isFile() && item.name !== '.DS_Store')
    .map((item) => join(item.parentPath, item.name))
    .filter((file) => !file.includes(`${join('evals', 'results')}/`));
}

function load(root) {
  return json(join(root, '.claude-plugin/marketplace.json')).plugins.map(({ name, source }) => {
    const dir = join(root, source);
    const list = (sub) => (existsSync(join(dir, sub)) ? readdirSync(join(dir, sub), { withFileTypes: true }) : []);
    return {
      name,
      dir,
      manifest: json(join(dir, '.claude-plugin/plugin.json')),
      skills: list('skills').filter((item) => item.isDirectory()).map((item) => item.name),
      agents: list('agents').filter((item) => item.name.endsWith('.md')).map((item) => item.name.slice(0, -3)),
      files: files(dir),
    };
  });
}

/** The tools of an agent, or null when it declares none and so inherits every tool. */
function tools(text) {
  const front = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  const inline = /^tools:[ \t]*(\S.*)$/m.exec(front)?.[1];
  const block = /^tools:[ \t]*\n((?:[ \t]*-[ \t]+.+\n?)+)/m.exec(front)?.[1];
  if (!inline && !block) return null;
  return (inline ? inline.replace(/[[\]"']/g, '').split(',') : block.split('\n').map((line) => line.replace(/^\s*-\s+/, '')))
    .map((tool) => tool.trim().replace(/\(.*$/, ''))
    .filter(Boolean);
}

const dependencies = ({ manifest }) =>
  Object.fromEntries((manifest.dependencies ?? []).map((item) =>
    (typeof item === 'string' ? [item, undefined] : [item.name, item.version])));

/** `^x.y.z` with x of 1 or more: the only range form used here. */
function satisfies(version, range) {
  const wanted = /^\^([1-9]\d*)\.(\d+)\.(\d+)$/.exec(range ?? '');
  const actual = /^(\d+)\.(\d+)\.(\d+)$/.exec(version ?? '');
  if (!wanted || !actual) return false;
  const [major, minor, patch] = wanted.slice(1).map(Number);
  const [aMajor, aMinor, aPatch] = actual.slice(1).map(Number);
  return aMajor === major && (aMinor > minor || (aMinor === minor && aPatch >= patch));
}

const prose = (text) => text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
const at = (root, file) => relative(root, file);

// ---------------------------------------------------------------- rules: each returns a list of problems

const rules = {
  required(root) {
    const found = Object.fromEntries(load(root).map((item) => [item.name, item]));
    return Object.entries(SDD).flatMap(([name, wanted]) => {
      if (!found[name]) return [`${name}: missing from the catalogue`];
      const declared = dependencies(found[name]);
      return Object.entries(wanted)
        .filter(([dependency, range]) => declared[dependency] !== range)
        .map(([dependency, range]) => `${name}: must depend on ${dependency} ${range}`);
    });
  },

  components(root) {
    const found = Object.fromEntries(load(root).map((item) => [item.name, item]));
    const missing = (name, kind, wanted) =>
      wanted.filter((item) => !found[name]?.[kind].includes(item)).map((item) => `${name}: no ${kind} ${item}`);
    return [
      ...missing('engineering-paved-path', 'skills', SKILLS),
      ...missing('research-tools', 'agents', ['researcher']),
      ...missing('architecture-review', 'agents', ['architecture-reviewer']),
      ...missing('sdd-engineering', 'agents', AGENTS),
      ...missing('sdd-engineering', 'skills', ['run-plan', 'workflow-retro']),
    ];
  },

  projectTerms(root) {
    return load(root).flatMap((item) => item.files
      .filter((file) => !/(?:LICENSE|CHANGELOG\.md)$/.test(file))
      .flatMap((file) => readFileSync(file, 'utf8').split('\n').flatMap((line, index) => {
        const term = PROJECT_TERMS.exec(line) ?? EXCLUDED.exec(line);
        return term ? [`${at(root, file)}:${index + 1}: ${term[0]}`] : [];
      })));
  },

  references(root) {
    const plugins = load(root);
    const names = plugins.map((item) => item.name).join('|');
    if (!names) return [];
    const reference = new RegExp(`(?<![\\w/-])(${names}):([a-z][a-z0-9-]*)`, 'g');
    const owner = new Map(plugins.flatMap((item) =>
      [...item.skills, ...item.agents].map((component) => [component, item.name])));
    return plugins.flatMap((item) => item.files.filter((file) => /\.(?:md|ya?ml|json)$/.test(file)).flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      const unknown = [...text.matchAll(reference)]
        .filter(([, name, component]) => owner.get(component) !== name)
        .map(([full]) => `${at(root, file)}: ${full} does not exist`);
      // A short name does not resolve to a component of another plugin.
      const short = /\/(?:agents|skills)\//.test(file)
        ? [...text.matchAll(/`([a-z][a-z0-9-]*)`/g)]
          .filter(([, name]) => name.includes('-') && owner.has(name) && owner.get(name) !== item.name)
          .map(([, name]) => `${at(root, file)}: use ${owner.get(name)}:${name} instead of ${name}`)
        : [];
      return [...unknown, ...short];
    }));
  },

  links(root) {
    return load(root).flatMap((item) => item.files.filter((file) => file.endsWith('.md')).flatMap((file) =>
      [...prose(readFileSync(file, 'utf8')).matchAll(/\]\(([^)\s]+)[^)]*\)/g)]
        .map(([, target]) => target.replace(/#.*$/, ''))
        .filter((target) => target && !/^[a-z][a-z0-9+.-]*:/i.test(target) && !target.startsWith('${'))
        .filter((target) => !existsSync(join(dirname(file), decodeURIComponent(target))))
        .map((target) => `${at(root, file)}: broken link ${target}`)));
  },

  readOnly(root) {
    return load(root).flatMap((item) => item.agents
      .filter((agent) => ['researcher', 'architecture-reviewer', 'plan-verifier'].includes(agent))
      .flatMap((agent) => {
        const declared = tools(readFileSync(join(item.dir, 'agents', `${agent}.md`), 'utf8'));
        if (!declared) return [`${agent}: no tools line, so it inherits every tool`];
        return declared.filter((tool) => EDITING_TOOLS.includes(tool)).map((tool) => `${agent}: has ${tool}`);
      }));
  },

  graph(root) {
    const plugins = load(root);
    const found = new Map(plugins.map((item) => [item.name, item]));
    const problems = plugins.flatMap((item) => Object.entries(dependencies(item))
      .filter(([name]) => found.has(name))
      .filter(([name, range]) => !satisfies(found.get(name).manifest.version, range))
      .map(([name, range]) => `${item.name}: ${name} ${found.get(name).manifest.version} does not satisfy ${range}`));
    const visit = (name, path) => {
      if (path.includes(name)) return [`cycle: ${[...path.slice(path.indexOf(name)), name].join(' -> ')}`];
      const item = found.get(name);
      return item ? Object.keys(dependencies(item)).flatMap((next) => visit(next, [...path, name])) : [];
    };
    return [...problems, ...plugins.flatMap((item) => visit(item.name, []))];
  },

  duplicates(root) {
    const seen = new Map();
    return load(root).flatMap((item) => item.skills.flatMap((skill) => {
      const first = seen.get(skill);
      seen.set(skill, first ?? item.name);
      return first ? [`${skill}: in ${first} and ${item.name}`] : [];
    }));
  },

  sharedBlock(root) {
    const item = load(root).find(({ name }) => name === 'sdd-engineering');
    if (!item) return [];
    const blocks = item.agents.map((agent) => [
      agent,
      /<!-- shared-rules:start -->\n([\s\S]+?)<!-- shared-rules:end -->/
        .exec(readFileSync(join(item.dir, 'agents', `${agent}.md`), 'utf8'))?.[1],
    ]);
    return blocks.flatMap(([agent, block]) => {
      if (!block) return [`${agent}: no shared rules`];
      return block === blocks[0][1] ? [] : [`${agent}: shared rules differ from ${blocks[0][0]}`];
    });
  },

  documents(root) {
    return load(root).filter(({ name }) => SDD[name]).flatMap(({ name, dir, manifest }) => {
      const read = (file) => (existsSync(join(dir, file)) ? readFileSync(join(dir, file), 'utf8') : '');
      const headings = [...read('README.md').matchAll(/^## (.+)$/gm)].map(([, text]) => text.trim());
      return [
        ...SECTIONS.filter((section) => !headings.includes(section)).map((section) => `${name}: README has no "${section}"`),
        ...(read('CHANGELOG.md').includes(`## ${manifest.version}`) ? [] : [`${name}: no changelog entry for ${manifest.version}`]),
        ...NOTICES[name].filter((notice) => !read('LICENSE').includes(notice)).map((notice) => `${name}: LICENSE has no notice of ${notice}`),
      ];
    });
  },
};

// ---------------------------------------------------------------- this repository

describe('plugins in this repository', () => {
  for (const [name, rule] of Object.entries(rules)) {
    test(name, () => assert.deepEqual(rule(REPO), []));
  }
});

// ---------------------------------------------------------------- the rules themselves

/** A valid four-plugin repository; `change` breaks it. */
function sample(change = () => {}) {
  const root = tempDir();
  const agent = (path, list = 'Read', body = '') =>
    write(root, path, `---\nname: a\ndescription: d\ntools: ${list}\n---\n${body}`);
  for (const [name, wanted] of Object.entries(SDD)) {
    plugin(root, name, {
      manifest: { dependencies: Object.entries(wanted).map(([dependency, version]) => ({ name: dependency, version })) },
    });
    write(root, `plugins/${name}/README.md`, SECTIONS.map((section) => `## ${section}\n`).join('\n'));
    write(root, `plugins/${name}/CHANGELOG.md`, '## 1.0.0\n');
    write(root, `plugins/${name}/LICENSE`, NOTICES[name].join('\n'));
  }
  Object.keys(SDD).forEach((name) => rmSync(join(root, `plugins/${name}/skills`), { recursive: true }));
  const shared = '<!-- shared-rules:start -->\nsame\n<!-- shared-rules:end -->\n';
  SKILLS.forEach((skill) => write(root, `plugins/engineering-paved-path/skills/${skill}/SKILL.md`, 'x'));
  ['run-plan', 'workflow-retro'].forEach((skill) => write(root, `plugins/sdd-engineering/skills/${skill}/SKILL.md`, 'x'));
  agent('plugins/research-tools/agents/researcher.md');
  agent('plugins/architecture-review/agents/architecture-reviewer.md');
  AGENTS.forEach((name) => agent(`plugins/sdd-engineering/agents/${name}.md`, 'Read', shared));
  catalogue(root, Object.keys(SDD).map((name) => entry(name)));
  change(root, agent);
  return root;
}

const manifest = (root, name, extra) => {
  const file = `plugins/${name}/.claude-plugin/plugin.json`;
  write(root, file, { ...json(join(root, file)), ...extra });
};

describe('rules', () => {
  test('accept a valid repository, and more plugins than the four', () => {
    const root = sample((dir) => {
      plugin(dir, 'another');
      catalogue(dir, [...Object.keys(SDD), 'another'].map((name) => entry(name)));
    });
    for (const [name, rule] of Object.entries(rules)) assert.deepEqual(rule(root), [], name);
  });

  const cases = [
    ['a missing plugin', 'required', /research-tools: missing/,
      (root) => catalogue(root, Object.keys(SDD).filter((name) => name !== 'research-tools').map((name) => entry(name)))],
    ['a missing dependency', 'required', /architecture-review: must depend on engineering-paved-path/,
      (root) => manifest(root, 'architecture-review', { dependencies: [] })],
    ['a missing skill', 'components', /no skills run-plan/,
      (root) => rmSync(join(root, 'plugins/sdd-engineering/skills/run-plan'), { recursive: true })],
    ['a project name', 'projectTerms', /README\.md:1: DevDigest/,
      (root) => write(root, 'plugins/research-tools/README.md', 'For DevDigest')],
    ['a project path', 'projectTerms', /\.claude\/skills\//,
      (root) => write(root, 'plugins/research-tools/a.md', 'See .claude/skills/x')],
    ['an excluded agent', 'projectTerms', /test-writer/,
      (root) => write(root, 'plugins/sdd-engineering/a.md', 'Ask test-writer')],
    ['an unknown reference', 'references', /engineering-paved-path:nope does not exist/,
      (root) => write(root, 'plugins/sdd-engineering/a.md', 'Load engineering-paved-path:nope')],
    ['a short name for another plugin', 'references', /use engineering-paved-path:unit-testing/,
      (root) => write(root, 'plugins/sdd-engineering/skills/run-plan/SKILL.md', 'Load `unit-testing`')],
    ['a broken link', 'links', /broken link nope\.md/,
      (root) => write(root, 'plugins/research-tools/a.md', '[x](nope.md#part)')],
    ['a shell tool on a read-only agent', 'readOnly', /researcher: has Bash/,
      (root, agent) => agent('plugins/research-tools/agents/researcher.md', 'Read, Bash(git log:*)')],
    ['a read-only agent without tools', 'readOnly', /inherits every tool/,
      (root) => write(root, 'plugins/research-tools/agents/researcher.md', '---\nname: a\n---\n')],
    ['a version outside the range', 'graph', /research-tools 2\.0\.0 does not satisfy \^1\.0\.0/,
      (root) => manifest(root, 'research-tools', { version: '2.0.0' })],
    ['a dependency cycle', 'graph', /cycle: /,
      (root) => manifest(root, 'engineering-paved-path', { dependencies: [{ name: 'sdd-engineering', version: '^1.0.0' }] })],
    ['a skill in two plugins', 'duplicates', /zod: in/,
      (root) => write(root, 'plugins/research-tools/skills/zod/SKILL.md', 'x')],
    ['different shared rules', 'sharedBlock', /shared rules differ/,
      (root, agent) => agent('plugins/sdd-engineering/agents/spec-creator.md', 'Read', '<!-- shared-rules:start -->\nother\n<!-- shared-rules:end -->')],
    ['a README without a section', 'documents', /README has no "Permissions"/,
      (root) => write(root, 'plugins/research-tools/README.md', '## Installation\n')],
    ['an old changelog', 'documents', /no changelog entry for 1\.1\.0/,
      (root) => manifest(root, 'research-tools', { version: '1.1.0' })],
    ['a missing notice', 'documents', /no notice of Seth Hobson/,
      (root) => write(root, 'plugins/engineering-paved-path/LICENSE', 'Ivan Lapa')],
  ];
  for (const [name, rule, expected, change] of cases) {
    test(`reject ${name}`, () => assert.match(rules[rule](sample(change)).join('\n'), expected));
  }
});
