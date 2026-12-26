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

/** The manifest of the pinned release. A rollback pins the release it creates, which gets its tag right after the merge. */
function pinned({ name, source }) {
  const path = `${source.path}/.claude-plugin/plugin.json`;
  const tagged = spawnSync('git', ['show', `refs/tags/${source.ref}:${path}`], { cwd: REPO, encoding: 'utf8' });
  if (tagged.status === 0) return JSON.parse(tagged.stdout);
  const current = read(path);
  assert.equal(source.ref, `${name}--v${current.version}`, `${source.ref} is neither a tag nor the release in this commit`);
  return current;
}

test('every plugin of the stable channel is pinned to a release of its own', () => {
  for (const plugin of stable.plugins) {
    const { name, source } = plugin;
    assert.equal(source.source, 'git-subdir');
    assert.equal(source.path, `plugins/${name}`);
    assert.equal(source.ref, `${name}--v${pinned(plugin).version}`);
  }
});

test('the stable channel contains the dependencies of its plugins', () => {
  const names = stable.plugins.map(({ name }) => name);
  for (const plugin of stable.plugins) {
    for (const dependency of pinned(plugin).dependencies ?? []) assert.ok(names.includes(dependency.name ?? dependency));
  }
});
