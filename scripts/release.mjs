#!/usr/bin/env node
// Releases one plugin. See "Releasing" in CONTRIBUTING.md.
//
// Usage: node scripts/release.mjs prepare <plugin> <patch|minor|major> --note "<text>"
//        node scripts/release.mjs tag <plugin> [--dry-run | --push]
// Common: [--root <dir>]

import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  addChangelogEntry, bump, compare, git, hasChangelogEntry, openPlugin, refuse, run, setVersion, taggedVersions,
} from './plugin-release.mjs';

const USAGE = 'usage: release.mjs prepare <plugin> <patch|minor|major> --note "<text>"\n'
  + '       release.mjs tag <plugin> [--dry-run | --push]';

function prepare(root, name, level, note) {
  if (!['patch', 'minor', 'major'].includes(level)) refuse(USAGE);
  if (!note?.trim()) refuse('--note is required: it becomes the CHANGELOG entry');
  const plugin = openPlugin(root, name);
  const version = bump(plugin.manifest.version, level);
  setVersion(plugin, version);
  addChangelogEntry(plugin, version, note.trim());
  console.log(`✔ ${name} ${plugin.manifest.version} → ${version}`);
  console.log('Next: commit, open a pull request, merge after CI passes, then:');
  console.log(`  node scripts/release.mjs tag ${name} --push`);
}

/** Runs a command with its output shown; refuses if it fails. */
function step(command, args, cwd, failure) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
  process.stdout.write(`${result.stdout ?? ''}${result.stderr ?? ''}`);
  if (result.status !== 0) refuse(result.error?.message ?? failure);
}

function tag(root, name, { push, dryRun }) {
  if (git(root, 'branch', '--show-current') !== 'main') refuse('releases are tagged from branch main');
  if (git(root, 'status', '--porcelain') !== '') refuse('the working tree is not clean');
  git(root, 'fetch', '--quiet', '--tags', 'origin', 'main');
  if (git(root, 'rev-parse', 'HEAD') !== git(root, 'rev-parse', 'FETCH_HEAD')) {
    refuse('HEAD differs from origin/main: merge the pull request, then pull');
  }

  const plugin = openPlugin(root, name);
  const { version } = plugin.manifest;
  const newest = taggedVersions(root, name).sort(compare).at(-1);
  if (newest && compare(version, newest) <= 0) {
    refuse(`${version} is not higher than the tagged ${newest}. `
      + `If that tag was never pushed: git push origin refs/tags/${name}--v${newest}`);
  }
  if (!hasChangelogEntry(plugin, version)) refuse(`${plugin.path}/CHANGELOG.md has no "## ${version}" entry`);

  const check = join(dirname(fileURLToPath(import.meta.url)), 'check.mjs');
  step(process.execPath, [check, '--root', root], root, 'the repository check failed');

  const flags = [...(dryRun ? ['--dry-run'] : []), ...(push ? ['--push'] : [])];
  step(process.env.CLAUDE_BIN || 'claude', ['plugin', 'tag', plugin.path, ...flags], root, 'claude plugin tag failed');
}

run(() => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      root: { type: 'string', default: '.' },
      note: { type: 'string' },
      push: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const [command, name, level] = positionals;
  const root = resolve(values.root);
  if (command === 'prepare' && name) return prepare(root, name, level, values.note);
  if (command === 'tag' && name && !level && !(values.push && values['dry-run'])) {
    return tag(root, name, { push: values.push, dryRun: values['dry-run'] });
  }
  return refuse(USAGE);
});
