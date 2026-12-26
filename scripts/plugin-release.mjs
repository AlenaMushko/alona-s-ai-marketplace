// Shared by release.mjs and rollback.mjs. Node 22, built-in modules only.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HEADING = '# Changelog';

export class Refusal extends Error {}
export const refuse = (message) => {
  throw new Refusal(message);
};

/** Runs a script body and turns refusals into exit code 1. */
export function run(body) {
  try {
    body();
  } catch (error) {
    if (!(error instanceof Refusal) && !error.code?.startsWith('ERR_PARSE_ARGS')) throw error;
    console.error(`✘ ${error.message}`);
    process.exit(1);
  }
}

export function git(root, ...args) {
  const result = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  if (result.status !== 0) refuse(`git ${args[0]} failed: ${result.stderr?.trim() ?? result.error?.message}`);
  return result.stdout.trim();
}

/** Refuses unless the tree is clean and is the pushed state of main. */
export function requireCurrentMain(root) {
  if (git(root, 'branch', '--show-current') !== 'main') refuse('releases start from branch main');
  if (git(root, 'status', '--porcelain') !== '') refuse('the working tree is not clean');
  git(root, 'fetch', '--quiet', '--tags', 'origin', 'main');
  if (git(root, 'rev-parse', 'HEAD') !== git(root, 'rev-parse', 'FETCH_HEAD')) {
    refuse('HEAD differs from origin/main: merge the pull request, then pull');
  }
}

/** -1, 0 or 1. Both arguments must match SEMVER. */
export function compare(left, right) {
  const [a, b] = [left, right].map((v) => SEMVER.exec(v).slice(1).map(BigInt));
  const i = a.findIndex((part, index) => part !== b[index]);
  if (i === -1) return 0;
  return a[i] > b[i] ? 1 : -1;
}

export function bump(current, level) {
  const [major, minor, patch] = SEMVER.exec(current).slice(1).map(BigInt);
  if (level === 'major') return `${major + 1n}.0.0`;
  if (level === 'minor') return `${major}.${minor + 1n}.0`;
  return `${major}.${minor}.${patch + 1n}`;
}

export function openPlugin(root, name) {
  if (!NAME.test(name)) refuse(`invalid plugin name "${name}"`);
  const path = `plugins/${name}`;
  const manifestFile = join(root, path, '.claude-plugin', 'plugin.json');
  if (!existsSync(manifestFile)) refuse(`no plugin "${name}" in ${join(root, 'plugins')}`);
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  if (!SEMVER.test(manifest.version)) refuse(`${name}: version ${manifest.version} is not MAJOR.MINOR.PATCH`);
  return { name, path, manifestFile, manifest, changelogFile: join(root, path, 'CHANGELOG.md') };
}

export function setVersion(plugin, version) {
  const manifest = { ...plugin.manifest, version };
  writeFileSync(plugin.manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
}

const readChangelog = (plugin) =>
  existsSync(plugin.changelogFile) ? readFileSync(plugin.changelogFile, 'utf8') : `${HEADING}\n`;

/** Adds a section above the newest one. */
export function addChangelogEntry(plugin, version, note) {
  const text = readChangelog(plugin);
  const first = text.search(/^## /m);
  const head = (first === -1 ? text : text.slice(0, first)).trimEnd() || HEADING;
  const older = first === -1 ? '' : `\n${text.slice(first)}`;
  const date = new Date().toISOString().slice(0, 10);
  writeFileSync(plugin.changelogFile, `${head}\n\n## ${version} - ${date}\n\n- ${note}\n${older}`);
}

export const hasChangelogEntry = (plugin, version) =>
  readChangelog(plugin).split('\n').some((line) => line === `## ${version}` || line.startsWith(`## ${version} `));

/** Released versions of a plugin, from its <name>--v<version> tags. */
export const taggedVersions = (root, name) =>
  git(root, 'tag', '--list', `${name}--v*`)
    .split('\n')
    .map((tag) => tag.slice(`${name}--v`.length))
    .filter((version) => SEMVER.test(version));
