import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { commit, git, repository, tempDir, write } from './helpers.mjs';
import { changelog, release, version } from './release-helpers.mjs';

/** A repository on main with a bare origin, one released-ready plugin "demo". */
function published() {
  const { root } = repository('demo');
  write(root, 'plugins/demo/CHANGELOG.md', '# Changelog\n\n## 1.0.0 - 2026-01-01\n\n- First.\n');
  commit(root, 'changelog');
  const origin = tempDir();
  git(origin, 'init', '-q', '--bare');
  git(root, 'branch', '-M', 'main');
  git(root, 'remote', 'add', 'origin', origin);
  git(root, 'push', '-q', 'origin', 'main');
  return { root, origin };
}
const publish = (root) => {
  commit(root);
  git(root, 'push', '-q', 'origin', 'main');
};
const tags = (dir) => git(dir, 'tag', '--list');

describe('release prepare', () => {
  for (const [level, expected] of [['patch', '1.0.1'], ['minor', '1.1.0'], ['major', '2.0.0']]) {
    test(`${level} raises the version and records the note`, () => {
      const { root } = published();
      const result = release(root, ['prepare', 'demo', level, '--note', 'Fix a thing.']);
      assert.equal(result.status, 0, result.output);
      assert.equal(version(root, 'demo'), expected);
      assert.match(changelog(root, 'demo'), new RegExp(`^# Changelog\\n\\n## ${expected.replaceAll('.', '\\.')} - \\d{4}-\\d\\d-\\d\\d\\n\\n- Fix a thing\\.\\n\\n## 1\\.0\\.0`));
      assert.equal(tags(root), '');
    });
  }

  test('creates a missing changelog', () => {
    const { root } = repository('demo');
    assert.equal(release(root, ['prepare', 'demo', 'patch', '--note', 'N.']).status, 0);
    assert.match(changelog(root, 'demo'), /^# Changelog\n\n## 1\.0\.1 /);
  });

  for (const [title, args, message] of [
    ['an unknown level', ['prepare', 'demo', 'huge', '--note', 'N.'], /usage/i],
    ['a missing note', ['prepare', 'demo', 'patch'], /--note/],
    ['an unknown plugin', ['prepare', 'nope', 'patch', '--note', 'N.'], /no plugin "nope"/],
    ['a path as a name', ['prepare', '../demo', 'patch', '--note', 'N.'], /invalid plugin name/],
    ['an unknown command', ['publish', 'demo'], /usage/i],
  ]) {
    test(`refuses ${title}`, () => {
      const { root } = published();
      const result = release(root, args);
      assert.equal(result.status, 1);
      assert.match(result.output, message);
      assert.equal(git(root, 'status', '--porcelain'), '');
    });
  }
});

describe('release tag', () => {
  test('--dry-run creates nothing', () => {
    const { root, origin } = published();
    const result = release(root, ['tag', 'demo', '--dry-run']);
    assert.equal(result.status, 0, result.output);
    assert.equal(tags(root) + tags(origin), '');
  });

  test('creates the tag locally without --push', () => {
    const { root, origin } = published();
    const result = release(root, ['tag', 'demo']);
    assert.equal(result.status, 0, result.output);
    assert.equal(tags(root), 'demo--v1.0.0');
    assert.equal(tags(origin), '');
  });

  test('--push publishes the tag', () => {
    const { root, origin } = published();
    const result = release(root, ['tag', 'demo', '--push']);
    assert.equal(result.status, 0, result.output);
    assert.equal(tags(origin), 'demo--v1.0.0');
  });

  const refused = (title, arrange, message) => test(`refuses ${title}`, () => {
    const { root, origin } = published();
    arrange(root);
    const before = tags(root);
    const result = release(root, ['tag', 'demo', '--push']);
    assert.equal(result.status, 1, result.output);
    assert.match(result.output, message);
    assert.equal(tags(root), before);
    assert.equal(tags(origin), '');
  });

  refused('another branch', (root) => git(root, 'switch', '-qc', 'feature'), /branch main/);
  refused('uncommitted changes', (root) => write(root, 'notes.txt', 'x'), /not clean/);
  refused('a commit that is not on origin', (root) => {
    write(root, 'notes.txt', 'x');
    commit(root);
  }, /origin\/main/);
  refused('a version without a changelog entry', (root) => {
    write(root, 'plugins/demo/CHANGELOG.md', '# Changelog\n\n## 1.0.0-old\n');
    publish(root);
  }, /CHANGELOG/);
  refused('a version that is already tagged', (root) => git(root, 'tag', 'demo--v1.0.0'), /not higher than/);
  refused('a version lower than a tagged one', (root) => git(root, 'tag', 'demo--v1.2.0'), /not higher than/);
  refused('a repository that fails the check', (root) => {
    write(root, 'plugins/unlisted/readme', 'x');
    publish(root);
  }, /C4/);

  test('compares versions as numbers and ignores other plugins', () => {
    const { root } = published();
    git(root, 'tag', 'demo--v0.9.0');
    git(root, 'tag', 'demo-two--v9.0.0');
    const result = release(root, ['tag', 'demo']);
    assert.equal(result.status, 0, result.output);
  });
});
