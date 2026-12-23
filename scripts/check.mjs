#!/usr/bin/env node
// Repository rules that `claude plugin validate` does not cover.
// Rule IDs are described in CONTRIBUTING.md. Node 22, built-in modules only.
//
// Usage: node scripts/check.mjs [--root <dir>] [--base <ref>] [--require-base]
// Environment: BASE_SHA (same as --base), CLAUDE_BIN (path to the CLI).

import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    root: { type: 'string', default: '.' },
    base: { type: 'string' },
    'require-base': { type: 'boolean', default: false },
  },
});
const root = resolve(values.root);
const base = values.base || process.env.BASE_SHA || '';
const cli = process.env.CLAUDE_BIN || 'claude';

const EMPTY_WARNING = { path: 'plugins', message: 'Marketplace has no plugins defined' };
const SOURCE = /^\.\/plugins\/([A-Za-z0-9][A-Za-z0-9._-]*)$/;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const NOT_RELEASED = /^(README\.md$|CHANGELOG\.md$|tests\/|evals\/)/;
const NOT_RUNTIME = /^(tests|evals)(\/|$)/;

const violations = [];
const report = (rule, message) => violations.push(`✘ [${rule}] ${message}`);
const note = (message) => console.log(`ℹ ${message}`);

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
};
const lstat = (path) => lstatSync(path, { throwIfNoEntry: false });
const git = (...args) => spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });

// C1: the official validator, with one allowed warning for an empty catalogue.
function validate(target, label, allowEmpty) {
  const result = spawnSync(cli, ['plugin', 'validate', target, '--json'], { encoding: 'utf8' });
  if (result.error) return report('C1', `${label}: cannot run ${cli}: ${result.error.message}`);
  let parsed;
  try {
    parsed = JSON.parse(result.stdout);
  } catch {
    return report('C1', `${label}: validator output is not JSON (exit ${result.status})`);
  }
  const sections = [parsed?.manifest, ...(Array.isArray(parsed?.contents) ? parsed.contents : [null])];
  if (!sections.every((s) => Array.isArray(s?.errors) && Array.isArray(s?.warnings))) {
    return report('C1', `${label}: unexpected validator report shape`);
  }
  for (const section of sections) {
    for (const item of section.errors) report('C1', `${label}: ${item.path}: ${item.message}`);
    for (const item of section.warnings) {
      const expected = allowEmpty && item.path === EMPTY_WARNING.path && item.message === EMPTY_WARNING.message;
      if (!expected) report('C1', `${label}: warning: ${item.path}: ${item.message}`);
    }
  }
  if (result.status !== 0 || parsed.success !== true) {
    report('C1', `${label}: validator failed (exit ${result.status})`);
  }
}

// C5: no symbolic links anywhere under plugins/.
function findLinks(path) {
  const stat = lstat(path);
  if (!stat) return;
  if (stat.isSymbolicLink()) return report('C5', `symbolic link: ${relative(root, path)}`);
  if (stat.isDirectory()) {
    for (const name of readdirSync(path)) {
      if (name !== 'node_modules') findLinks(join(path, name));
    }
  }
}

// Links committed to git, including inside node_modules, which the walk skips.
function findTrackedLinks() {
  const listed = git('ls-files', '-s', '-z', '--', 'plugins').stdout ?? '';
  for (const line of listed.split('\0')) {
    const [info, path] = line.split('\t');
    if (info.startsWith('120000') && path.split('/').includes('node_modules')) {
      report('C5', `symbolic link: ${path}`);
    }
  }
}

// C6: literal ${CLAUDE_PLUGIN_ROOT} paths in hook and MCP configuration.
function isExecutable(file) {
  const staged = git('ls-files', '-s', '--', relative(root, file)).stdout?.split(' ')[0];
  return staged ? staged === '100755' : (statSync(file).mode & 0o111) !== 0;
}

function checkPath(dir, label, suffix, runDirectly) {
  if (/[$*?`{]/.test(suffix)) return note(`C6 ${label}: path not verified: \${CLAUDE_PLUGIN_ROOT}${suffix}`);
  const target = resolve(dir, `.${suffix || '/'}`);
  const inside = relative(dir, target);
  if ((suffix && !suffix.startsWith('/')) || inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    return report('C6', `${label}: path leaves the plugin: \${CLAUDE_PLUGIN_ROOT}${suffix}`);
  }
  if (NOT_RUNTIME.test(inside)) return report('C6', `${label}: runtime path into ${inside.split(sep)[0]}/`);
  if (!existsSync(target)) return report('C6', `${label}: missing file: ${inside}`);
  if (runDirectly && statSync(target).isFile() && !isExecutable(target)) {
    report('C6', `${label}: not executable: ${inside}`);
  }
}

const VARIABLE = /\$(\{CLAUDE_PLUGIN_ROOT\}|CLAUDE_PLUGIN_ROOT\b)/g;

// An argument of an exec-form command is one whole path.
function checkArgument(dir, label, text, runDirectly) {
  for (const match of text.matchAll(VARIABLE)) {
    checkPath(dir, label, text.slice(match.index + match[0].length), runDirectly);
  }
}

// A shell command: the path ends at the closing quote, or at a shell separator.
function checkShell(dir, label, command) {
  for (const match of command.matchAll(VARIABLE)) {
    const quote = ['"', "'"].includes(command[match.index - 1]) ? command[match.index - 1] : '';
    let rest = command.slice(match.index + match[0].length);
    if (quote && rest.startsWith(quote)) rest = rest.slice(1);
    else if (quote) rest = rest.split(quote)[0];
    const suffix = quote && !command.slice(match.index + match[0].length).startsWith(quote)
      ? rest
      : rest.split(/[\s;&|()<>"']/)[0];
    checkPath(dir, label, suffix, command.slice(0, match.index - quote.length).trim() === '');
  }
}

function walkConfig(dir, label, node) {
  if (typeof node === 'string') return checkArgument(dir, label, node, false);
  if (Array.isArray(node)) return node.forEach((item) => walkConfig(dir, label, item));
  if (!isObject(node)) return;
  const { command, args, ...others } = node;
  if (typeof command === 'string') {
    if (Array.isArray(args)) checkArgument(dir, label, command, true);
    else checkShell(dir, label, command);
  }
  walkConfig(dir, label, args);
  Object.values(others).forEach((item) => walkConfig(dir, label, item));
}

const COMPONENT_KEYS = ['skills', 'commands', 'agents', 'hooks', 'mcpServers', 'lspServers', 'outputStyles', 'workflows', 'types'];

function checkReferences(dir, name, manifest) {
  const commandMap = isObject(manifest.commands) ? Object.values(manifest.commands) : [];
  const declared = [
    ...COMPONENT_KEYS.map((key) => manifest[key]),
    commandMap,
    manifest.experimental?.themes,
    manifest.experimental?.monitors,
  ];
  for (const value of declared.flat()) {
    const path = typeof value === 'string' ? value : value?.source;
    if (typeof path === 'string' && NOT_RUNTIME.test(path.replace(/^\.\//, ''))) {
      report('C6', `${name}: component path into tests/ or evals/: ${path}`);
    }
  }

  const configs = [['hooks/hooks.json', './hooks/hooks.json'], ['.mcp.json', './.mcp.json']];
  for (const key of ['hooks', 'mcpServers']) {
    for (const value of [manifest[key]].flat()) {
      if (typeof value === 'string') configs.push([value, value]);
      else if (isObject(value)) walkConfig(dir, `${name} plugin.json ${key}`, value);
    }
  }
  for (const [label, path] of configs) {
    const file = resolve(dir, path);
    if (file.startsWith(dir + sep) && existsSync(file) && file.endsWith('.json')) {
      walkConfig(dir, `${name} ${label}`, readJson(file));
    }
  }
}

// C8: versions and renames compared with the base commit.
const higher = (next, previous) => {
  const a = SEMVER.exec(next);
  const b = SEMVER.exec(previous);
  if (!a) return false;
  if (!b) return true;
  for (let i = 1; i <= 3; i += 1) {
    if (a[i] !== b[i]) return BigInt(a[i]) > BigInt(b[i]);
  }
  return false;
};

const show = (ref, path) => {
  const result = git('show', `${ref}:./${path}`);
  if (result.status !== 0) return undefined;
  try {
    return JSON.parse(result.stdout);
  } catch {
    return undefined;
  }
};

function compareWithBase(catalogue, versions) {
  const renames = isObject(catalogue.renames) ? catalogue.renames : {};
  const names = new Set(catalogue.plugins.map((p) => p.name));
  for (const old of Object.keys(renames)) {
    if (names.has(old)) report('C8', `"${old}" is listed in renames and cannot be reused`);
  }

  if (!base) {
    if (values['require-base']) report('C8', 'no base ref: pass --base or set BASE_SHA');
    else note('C8 skipped: no base ref');
    return;
  }
  if (/^0+$/.test(base)) return note('C8: first push, every plugin is new');
  if (git('cat-file', '-e', `${base}^{commit}`).status !== 0) {
    return report('C8', `base ${base} is not available: fetch full history (fetch-depth: 0)`);
  }
  if (git('cat-file', '-e', `${base}:./.claude-plugin/marketplace.json`).status !== 0) {
    return note('C8: base has no catalogue, every plugin is new');
  }
  const previous = show(base, '.claude-plugin/marketplace.json');
  const mergeBase = git('merge-base', base, 'HEAD').stdout?.trim();
  if (!Array.isArray(previous?.plugins) || !mergeBase) {
    return report('C8', `cannot compare with base ${base}`);
  }
  const diff = git('diff', '--name-only', '--no-renames', '--relative', '-z', mergeBase, '--', 'plugins');
  const untracked = git('ls-files', '--others', '--exclude-standard', '-z', '--', 'plugins');
  if (diff.status !== 0 || untracked.status !== 0) return report('C8', 'cannot list changed files');
  const changed = `${diff.stdout}${untracked.stdout}`.split('\0').filter(Boolean);

  for (const [old, target] of Object.entries(previous.renames ?? {})) {
    if (!(old in renames) || renames[old] !== target) {
      report('C8', `renames["${old}"] was removed or changed; the history is append-only`);
    }
  }

  const before = new Set(previous.plugins.map((p) => p.name));
  const versionAtBase = (name) => show(base, `plugins/${name}/.claude-plugin/plugin.json`)?.version;
  for (const name of before) {
    if (names.has(name)) {
      const affects = changed.some((path) => path.startsWith(`plugins/${name}/`)
        && !NOT_RELEASED.test(path.slice(`plugins/${name}/`.length)));
      const [old, next] = [versionAtBase(name), versions.get(name)];
      if (affects && !higher(next, old)) {
        report('C8', `${name} changed: version must be higher than ${old} (found ${next})`);
      }
      continue;
    }
    if (!Object.hasOwn(renames, name)) {
      report('C8', `${name} was removed without a renames entry`);
      continue;
    }
    let target = renames[name];
    const seen = new Set();
    while (target !== null && Object.hasOwn(renames, target) && !seen.has(target)) {
      seen.add(target);
      target = renames[target];
    }
    if (target !== null && !before.has(target) && !higher(versions.get(target), versionAtBase(name))) {
      report('C8', `${name} renamed to ${target}: version must be higher than ${versionAtBase(name)}`);
    }
  }
}

function main() {
  const catalogue = readJson(join(root, '.claude-plugin', 'marketplace.json'));
  const entries = catalogue?.plugins;
  validate(root, 'marketplace', Array.isArray(entries) && entries.length === 0);
  if (!Array.isArray(entries) || !entries.every(isObject)) {
    report('C2', 'marketplace.json is missing or "plugins" is not a list of objects');
    return;
  }
  if (catalogue.metadata?.pluginRoot !== undefined) report('C2', 'metadata.pluginRoot is not allowed');

  const pluginsDir = join(root, 'plugins');
  findLinks(pluginsDir);
  findTrackedLinks();
  const directories = lstat(pluginsDir)?.isDirectory()
    ? readdirSync(pluginsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
    : [];

  const versions = new Map();
  const listed = new Set();
  for (const item of entries) {
    const match = typeof item.source === 'string' ? SOURCE.exec(item.source) : null;
    if (!match) {
      report('C2', `${item.name}: source must be "./plugins/<name>", found ${JSON.stringify(item.source)}`);
      continue;
    }
    const [, directory] = match;
    listed.add(directory);
    const dir = join(pluginsDir, directory);
    if (lstat(dir)?.isSymbolicLink()) continue; // reported by C5
    const manifest = readJson(join(dir, '.claude-plugin', 'plugin.json'));
    if (!isObject(manifest)) {
      report('C2', `${item.name}: ${item.source}/.claude-plugin/plugin.json is missing or invalid`);
      continue;
    }
    if (item.name !== directory || manifest.name !== directory) {
      report('C3', `names differ: directory "${directory}", entry "${item.name}", manifest "${manifest.name}"`);
    }
    if (item.version !== undefined) report('C7', `${item.name}: set the version in plugin.json only`);
    if (typeof manifest.version !== 'string' || !SEMVER.test(manifest.version)) {
      report('C7', `${item.name}: version must be MAJOR.MINOR.PATCH, found ${JSON.stringify(manifest.version)}`);
    }
    versions.set(item.name, manifest.version);
    validate(dir, item.name, false);
    checkReferences(dir, item.name, manifest);
  }
  for (const directory of directories) {
    if (!listed.has(directory)) report('C4', `plugins/${directory} is not listed in marketplace.json`);
  }
  compareWithBase(catalogue, versions);
}

main();
if (violations.length > 0) {
  console.log(violations.join('\n'));
  console.log(`\n${violations.length} violation(s)`);
  process.exit(1);
}
console.log('✔ repository check passed');
