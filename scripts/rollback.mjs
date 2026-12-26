#!/usr/bin/env node
// Restores a plugin's files from an earlier release tag and releases them under a new, higher version.
// Without --push it only changes and stages files. With --push it also commits them to a new branch and pushes that.
// It never merges and never tags.
//
// Usage: node scripts/rollback.mjs <plugin> [--to <version>] [--note "<reason>"] [--push] [--root <dir>]
// --to defaults to the version in the stable channel.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  SEMVER, addChangelogEntry, bump, compare, git, openPlugin, refuse, requireCurrentMain, run, setVersion, taggedVersions,
} from './plugin-release.mjs';

const USAGE = 'usage: rollback.mjs <plugin> [--to <MAJOR.MINOR.PATCH>] [--note "<reason>"] [--push]';
const STABLE = 'channels/stable.json';

/** The version that the stable channel pins, if any. */
function stableVersion(root, name) {
  const file = join(root, STABLE);
  if (!existsSync(file)) return undefined;
  const ref = JSON.parse(readFileSync(file, 'utf8')).plugins?.find((plugin) => plugin.name === name)?.source?.ref;
  return ref?.startsWith(`${name}--v`) ? ref.slice(`${name}--v`.length) : undefined;
}

function pinStable(root, name, from, to) {
  const file = join(root, STABLE);
  writeFileSync(file, readFileSync(file, 'utf8').replace(`"${name}--v${from}"`, `"${name}--v${to}"`));
}

run(() => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      root: { type: 'string', default: '.' },
      to: { type: 'string' },
      note: { type: 'string' },
      push: { type: 'boolean', default: false },
    },
  });
  const [name, ...rest] = positionals;
  if (!name || rest.length > 0) refuse(USAGE);

  const root = resolve(values.root);
  const plugin = openPlugin(root, name);
  const current = plugin.manifest.version;
  const stable = stableVersion(root, name);
  const to = values.to ?? stable ?? refuse(`${name} is not in ${STABLE}: name the version with --to`);
  if (!SEMVER.test(to)) refuse(USAGE);
  if (values.push) requireCurrentMain(root);
  const tag = `${name}--v${to}`;
  if (!taggedVersions(root, name).includes(to)) refuse(`no tag ${tag}: run git fetch --tags`);
  if (compare(to, current) >= 0) refuse(`${to} must be older than the current ${current}`);
  // The same files stay stable, so the channel follows them to their new number.
  const promote = stable === to;
  const paths = promote ? [plugin.path, STABLE] : [plugin.path];
  if (git(root, 'status', '--porcelain', '--', ...paths) !== '') refuse(`${paths.join(' or ')} has uncommitted changes`);

  const version = bump(current, 'patch');
  const branch = `rollback/${name}-${version}`;
  if (values.push) git(root, 'switch', '--quiet', '--create', branch);

  // The changelog is history, so it is the one file that is not restored.
  git(root, 'restore', `--source=refs/tags/${tag}`, '--staged', '--worktree', '--',
    plugin.path, `:(exclude)${plugin.path}/CHANGELOG.md`);
  setVersion(openPlugin(root, name), version);
  const summary = [`Roll back to ${to}.`, values.note?.trim()].filter(Boolean).join(' ');
  addChangelogEntry(plugin, version, summary);
  if (promote) pinStable(root, name, to, version);
  git(root, 'add', '--', ...paths);

  console.log(`✔ ${name}: files restored from ${tag}, released as ${version} (was ${current})`);
  if (promote) console.log(`✔ ${STABLE}: ${to} → ${version}`);
  console.log('Check that data written by newer versions is still readable.');
  if (values.push) {
    git(root, 'commit', '--quiet', '-m', `fix(${name}): roll back to ${to}, release ${version}`, '-m', summary);
    git(root, 'push', '--quiet', '--set-upstream', 'origin', branch);
    const repository = /github\.com[:/](.+?)(?:\.git)?$/.exec(git(root, 'remote', 'get-url', 'origin'))?.[1];
    console.log(`✔ pushed ${branch}. Open a pull request${repository ? `:\n  https://github.com/${repository}/compare/main...${branch}?expand=1` : ''}`);
  } else {
    console.log('Review with git diff --staged, commit and open a pull request.');
  }
  console.log('Right after the merge, on an up-to-date main (until then the stable channel cannot install this version):');
  console.log(`  node scripts/release.mjs tag ${name} --push`);
});
