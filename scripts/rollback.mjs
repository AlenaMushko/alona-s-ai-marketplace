#!/usr/bin/env node
// Restores a plugin's files from an earlier release tag and releases them under a new,
// higher version. It only changes files: review, commit and release them as usual.
//
// Usage: node scripts/rollback.mjs <plugin> --to <version> [--note "<reason>"] [--root <dir>]

import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  SEMVER, addChangelogEntry, bump, compare, git, openPlugin, refuse, run, setVersion, taggedVersions,
} from './plugin-release.mjs';

const USAGE = 'usage: rollback.mjs <plugin> --to <MAJOR.MINOR.PATCH> [--note "<reason>"]';

run(() => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { root: { type: 'string', default: '.' }, to: { type: 'string' }, note: { type: 'string' } },
  });
  const [name, ...rest] = positionals;
  const { to } = values;
  if (!name || rest.length > 0 || !SEMVER.test(to ?? '')) refuse(USAGE);

  const root = resolve(values.root);
  const plugin = openPlugin(root, name);
  const current = plugin.manifest.version;
  const tag = `${name}--v${to}`;
  if (!taggedVersions(root, name).includes(to)) refuse(`no tag ${tag}: run git fetch --tags`);
  if (compare(to, current) >= 0) refuse(`${to} must be older than the current ${current}`);
  if (git(root, 'status', '--porcelain', '--', plugin.path) !== '') refuse(`${plugin.path} has uncommitted changes`);

  // The changelog is history, so it is the one file that is not restored.
  git(root, 'restore', `--source=refs/tags/${tag}`, '--staged', '--worktree', '--',
    plugin.path, `:(exclude)${plugin.path}/CHANGELOG.md`);

  const version = bump(current, 'patch');
  setVersion(openPlugin(root, name), version);
  addChangelogEntry(plugin, version, [`Roll back to ${to}.`, values.note?.trim()].filter(Boolean).join(' '));
  git(root, 'add', '--', plugin.path);

  console.log(`✔ ${name}: files restored from ${tag}, released as ${version} (was ${current})`);
  console.log('Check that data written by newer versions is still readable, then review:');
  console.log('  git diff --staged');
  console.log('Commit, open a pull request, merge after CI passes, then:');
  console.log(`  node scripts/release.mjs tag ${name} --push`);
});
