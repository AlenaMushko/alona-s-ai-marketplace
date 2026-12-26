// The stable channel is a second catalogue whose plugins are pinned to release tags. Reads the files only, no network.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { REPO } from './helpers.mjs';

const read = (path) => JSON.parse(readFileSync(join(REPO, path), 'utf8'));
const latest = read('.claude-plugin/marketplace.json');
const stable = read('channels/stable.json');

test('the channels have different names, so that both can be added', () => {
  assert.equal(stable.name, `${latest.name}-stable`);
});

test('every plugin of the stable channel is pinned to an existing release tag of its own', () => {
  for (const { name, source } of stable.plugins) {
    assert.equal(source.source, 'git-subdir');
    assert.equal(source.path, `plugins/${name}`);
    assert.match(source.ref, new RegExp(`^${name}--v\\d+\\.\\d+\\.\\d+$`));
    const manifest = spawnSync('git', ['show', `refs/tags/${source.ref}:${source.path}/.claude-plugin/plugin.json`], { cwd: REPO, encoding: 'utf8' });
    assert.equal(manifest.status, 0, manifest.stderr);
    assert.equal(`${name}--v${JSON.parse(manifest.stdout).version}`, source.ref);
  }
});

test('the stable channel contains the dependencies of its plugins', () => {
  const names = stable.plugins.map(({ name }) => name);
  for (const { source } of stable.plugins) {
    const { stdout } = spawnSync('git', ['show', `refs/tags/${source.ref}:${source.path}/.claude-plugin/plugin.json`], { cwd: REPO, encoding: 'utf8' });
    for (const dependency of JSON.parse(stdout).dependencies ?? []) assert.ok(names.includes(dependency.name ?? dependency));
  }
});
