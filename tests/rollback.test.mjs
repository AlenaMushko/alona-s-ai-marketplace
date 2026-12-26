import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { check, commit, git, repository, tempDir, write } from './helpers.mjs';
import { changelog, release, rollback, version } from './release-helpers.mjs';

const SKILL = 'plugins/demo/skills/hi/SKILL.md';
const GOOD = '---\ndescription: Says hi\n---\nSay hi.\n';

/** demo 1.0.0 is tagged and good; 1.0.1 changes, adds and removes files. */
function broken() {
  const { root } = repository('demo');
  write(root, 'plugins/demo/old.txt', 'kept in 1.0.0');
  write(root, 'plugins/demo/CHANGELOG.md', '# Changelog\n\n## 1.0.0 - 2026-01-01\n\n- First.\n');
  commit(root, '1.0.0');
  git(root, 'tag', 'demo--v1.0.0');
  write(root, SKILL, `${GOOD}Bad.\n`);
  write(root, 'plugins/demo/added.txt', 'new in 1.0.1');
  rmSync(join(root, 'plugins/demo/old.txt'));
  release(root, ['prepare', 'demo', 'patch', '--note', 'Broken.']);
  const base = commit(root, '1.0.1');
  return { root, base };
}

describe('rollback', () => {
  test('restores the tagged files under a new, higher version', () => {
    const { root, base } = broken();
    const result = rollback(root, ['demo', '--to', '1.0.0']);
    assert.equal(result.status, 0, result.output);
    assert.equal(readFileSync(join(root, SKILL), 'utf8'), GOOD);
    assert.equal(existsSync(join(root, 'plugins/demo/added.txt')), false);
    assert.equal(existsSync(join(root, 'plugins/demo/old.txt')), true);
    assert.equal(version(root, 'demo'), '1.0.2');
    assert.match(changelog(root, 'demo'), /## 1\.0\.2 .*\n\n- Roll back to 1\.0\.0\.\n\n## 1\.0\.1 [\s\S]*Broken/);
    assert.equal(git(root, 'rev-parse', 'HEAD'), base, 'nothing is committed');
    assert.equal(git(root, 'tag', '--list'), 'demo--v1.0.0');
    const checked = check(root, ['--base', base]);
    assert.equal(checked.status, 0, checked.output);
  });

  test('--note is added to the changelog entry', () => {
    const { root } = broken();
    rollback(root, ['demo', '--to', '1.0.0', '--note', 'The skill looped.']);
    assert.match(changelog(root, 'demo'), /- Roll back to 1\.0\.0\. The skill looped\./);
  });

  test('leaves other plugins and root files alone', () => {
    const { root } = broken();
    write(root, 'notes.txt', 'mine');
    assert.equal(rollback(root, ['demo', '--to', '1.0.0']).status, 0);
    assert.equal(readFileSync(join(root, 'notes.txt'), 'utf8'), 'mine');
  });

  for (const [title, args, message, arrange] of [
    ['a version without a tag', ['demo', '--to', '0.9.0'], /no tag demo--v0\.9\.0/],
    ['a version that is not older', ['demo', '--to', '1.0.1'], /older than/, (root) => git(root, 'tag', 'demo--v1.0.1')],
    ['a missing --to without a stable version', ['demo'], /is not in channels\/stable\.json.*--to/],
    ['an invalid version', ['demo', '--to', 'main'], /usage/i],
    ['an unknown plugin', ['nope', '--to', '1.0.0'], /no plugin "nope"/],
    ['uncommitted changes in the plugin', ['demo', '--to', '1.0.0'], /uncommitted/, (root) => write(root, SKILL, 'draft')],
  ]) {
    test(`refuses ${title}`, () => {
      const { root } = broken();
      arrange?.(root);
      const before = git(root, 'status', '--porcelain');
      const result = rollback(root, args);
      assert.equal(result.status, 1, result.output);
      assert.match(result.output, message);
      assert.equal(git(root, 'status', '--porcelain'), before);
      assert.equal(version(root, 'demo'), '1.0.1');
    });
  }
});

describe('rollback and the stable channel', () => {
  const STABLE = 'channels/stable.json';
  const refOf = (root) => JSON.parse(readFileSync(join(root, STABLE), 'utf8')).plugins[0].source.ref;
  function withChannel(ref = 'demo--v1.0.0') {
    const { root } = broken();
    write(root, STABLE, { name: 'fixture-stable', plugins: [{ name: 'demo', source: { source: 'git-subdir', path: 'plugins/demo', ref } }] });
    commit(root, 'channel');
    return root;
  }

  test('without --to it returns to the stable version, and the new release becomes the stable one', () => {
    const root = withChannel();
    const result = rollback(root, ['demo']);
    assert.equal(result.status, 0, result.output);
    assert.equal(version(root, 'demo'), '1.0.2');
    assert.equal(readFileSync(join(root, SKILL), 'utf8'), GOOD);
    assert.equal(refOf(root), 'demo--v1.0.2');
    assert.match(git(root, 'diff', '--staged', '--name-only'), /channels\/stable\.json/);
  });

  test('a rollback to a version that is not the stable one leaves the channel alone', () => {
    const root = withChannel('demo--v0.9.0');
    assert.equal(rollback(root, ['demo', '--to', '1.0.0']).status, 0);
    assert.equal(refOf(root), 'demo--v0.9.0');
  });

  function withOrigin() {
    const root = withChannel();
    const origin = tempDir();
    git(origin, 'init', '-q', '--bare');
    git(root, 'branch', '-M', 'main');
    git(root, 'remote', 'add', 'origin', origin);
    git(root, 'push', '-q', 'origin', 'main', '--tags');
    return { root, origin };
  }

  test('--push commits everything to a new branch and pushes only that', () => {
    const { root, origin } = withOrigin();
    const main = git(root, 'rev-parse', 'main');
    const result = rollback(root, ['demo', '--push', '--note', 'It broke.']);
    assert.equal(result.status, 0, result.output);
    assert.equal(git(root, 'branch', '--show-current').trim(), 'rollback/demo-1.0.2');
    assert.equal(git(root, 'status', '--porcelain'), '');
    assert.equal(git(origin, 'rev-parse', 'rollback/demo-1.0.2'), git(root, 'rev-parse', 'HEAD'));
    assert.equal(git(origin, 'rev-parse', 'main'), main);
    assert.match(result.output, /release\.mjs tag demo --push/);
  });

  test('--push refuses outside an up-to-date, clean main, and changes nothing', () => {
    const { root } = withOrigin();
    git(root, 'switch', '-q', '-c', 'other');
    assert.match(rollback(root, ['demo', '--push']).output, /main/);
    git(root, 'switch', '-q', 'main');
    write(root, 'notes.txt', 'x');
    assert.match(rollback(root, ['demo', '--push']).output, /not clean/);
    commit(root, 'local only');
    assert.match(rollback(root, ['demo', '--push']).output, /origin\/main/);
    assert.equal(version(root, 'demo'), '1.0.1');
  });
});
