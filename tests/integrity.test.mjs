import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { commit, env, git, REPO, tempDir, write } from './helpers.mjs';

const SCRIPT = join(REPO, 'plugins/sdd-engineering/skills/run-plan/scripts/integrity.mjs');

function run(cwd, ...args) {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], { cwd, env, encoding: 'utf8' });
  return { status: result.status, output: result.stdout + result.stderr };
}

/** A project with three files, and a run directory outside it. */
function project() {
  const root = tempDir();
  write(root, 'spec.md', '# Spec\nStatus: approved (2026-01-01)\n');
  write(root, 'plan.md', '# Plan\nStatus: approved\n');
  write(root, 'test/a b.test.ts', 'expect(1)');
  return { root, dir: join(tempDir(), 'data', 'run-1') };
}

describe('approved', () => {
  const { version } = JSON.parse(readFileSync(join(REPO, 'plugins/sdd-engineering/.claude-plugin/plugin.json'), 'utf8'));
  const check = (spec, plan = 'Status: approved') => {
    const { root } = project();
    write(root, 'spec.md', spec);
    write(root, 'plan.md', plan);
    return run(root, 'approved', 'spec.md', 'plan.md');
  };

  test('accepts two approved documents', () => {
    const { root } = project();
    const result = run(root, 'approved', 'spec.md', 'plan.md');
    assert.equal(result.status, 0, result.output);
  });

  test('accepts bold status lines', () => assert.equal(check('**Status:** Approved by Kim').status, 0));

  for (const [name, text] of [
    ['a draft', 'Status: draft'],
    ['no status', '# Spec'],
    ['a status that only starts like approved', 'Status: approved-pending'],
    ['a negated status', 'Status: not approved'],
    ['an approval that is only an example further down', 'Status: draft\n\nStatus: approved'],
    ['an approval inside a code block', '```\nStatus: approved\n```\n'],
  ]) {
    test(`rejects ${name} and names the file`, () => {
      const result = check(text);
      assert.equal(result.status, 1);
      assert.match(result.output, /spec\.md/);
      assert.doesNotMatch(result.output, /plan\.md/);
    });
  }

  test('names the running plugin version, whether the documents are approved or not', () => {
    for (const text of ['Status: approved', 'Status: draft']) {
      assert.match(check(text).output, new RegExp(`^plugin: sdd-engineering ${version.replaceAll('.', '\\.')}$`, 'm'));
    }
  });

  test('names every document that is not approved', () => {
    const result = check('Status: draft', 'Status: draft');
    assert.equal(result.status, 1);
    assert.match(result.output, /spec\.md[\s\S]*plan\.md/);
  });

  test('rejects a missing document', () => {
    const { root } = project();
    const result = run(root, 'approved', 'spec.md', 'nope.md');
    assert.equal(result.status, 1);
    assert.match(result.output, /nope\.md/);
  });
});

describe('start', () => {
  test('gives runs with the same feature name in the same moment their own record', () => {
    const runs = join(tempDir(), 'data', 'runs');
    const [one, two] = [project(), project()].map(({ root }) => {
      const result = run(root, 'start', '--runs', runs, 'specs/refunds/');
      assert.equal(result.status, 0, result.output);
      const id = result.output.trim();
      assert.match(id, /^refunds-\d{8}-\d{4}-\w{6}$/);
      assert.equal(run(root, 'record', '--run', join(runs, id), 'spec.md').status, 0);
      return { root, id };
    });
    assert.notEqual(one.id, two.id);
    write(two.root, 'spec.md', 'changed');
    assert.equal(run(one.root, 'verify', '--run', join(runs, one.id)).status, 0);
    assert.equal(run(two.root, 'verify', '--run', join(runs, two.id)).status, 1);
  });

  test('uses the folder name for "." and replaces unusual characters', () => {
    const { root } = project();
    write(root, 'my feature/spec.md', '');
    const result = run(join(root, 'my feature'), 'start', '--runs', join(root, 'runs'), '.');
    assert.match(result.output, /^my-feature-\d{8}-/);
  });
});

describe('record and verify', () => {
  test('passes while nothing changes, including a path with spaces', () => {
    const { root, dir } = project();
    assert.equal(run(root, 'record', '--run', dir, 'spec.md', 'test/a b.test.ts').status, 0);
    const result = run(root, 'verify', '--run', dir);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /2 files/);
  });

  test('adds files to an existing record', () => {
    const { root, dir } = project();
    run(root, 'record', '--run', dir, 'spec.md');
    run(root, 'record', '--run', dir, 'plan.md');
    write(root, 'spec.md', 'changed');
    write(root, 'plan.md', 'changed');
    const result = run(root, 'verify', '--run', dir);
    assert.equal(result.status, 1);
    assert.match(result.output, /spec\.md/);
    assert.match(result.output, /plan\.md/);
  });

  test('names a changed file and a deleted file, but not the others', () => {
    const { root, dir } = project();
    run(root, 'record', '--run', dir, 'spec.md', 'plan.md', 'test/a b.test.ts');
    write(root, 'test/a b.test.ts', 'expect(2)');
    rmSync(join(root, 'plan.md'));
    const result = run(root, 'verify', '--run', dir);
    assert.equal(result.status, 1);
    assert.match(result.output, /changed: .*a b\.test\.ts/);
    assert.match(result.output, /deleted: .*plan\.md/);
    assert.doesNotMatch(result.output, /spec\.md/);
  });

  test('works from another folder of the project', () => {
    const { root, dir } = project();
    run(root, 'record', '--run', dir, 'spec.md');
    assert.equal(run(join(root, 'test'), 'verify', '--run', dir).status, 0);
  });

  test('refuses to replace a recorded hash', () => {
    const { root, dir } = project();
    run(root, 'record', '--run', dir, 'spec.md');
    write(root, 'spec.md', 'changed');
    const result = run(root, 'record', '--run', dir, 'plan.md', 'spec.md');
    assert.equal(result.status, 1);
    assert.match(result.output, /spec\.md/);
    const verify = run(root, 'verify', '--run', dir);
    assert.equal(verify.status, 1);
    assert.match(verify.output, /changed: .*spec\.md/);
    // the refused call recorded nothing
    assert.doesNotMatch(readFileSync(join(dir, 'hashes.json'), 'utf8'), /plan\.md/);
  });

  test('accepts the same file again when it has not changed', () => {
    const { root, dir } = project();
    run(root, 'record', '--run', dir, 'spec.md');
    assert.equal(run(root, 'record', '--run', dir, 'spec.md').status, 0);
  });

  test('records nothing when a file is missing', () => {
    const { root, dir } = project();
    const result = run(root, 'record', '--run', dir, 'spec.md', 'nope.md');
    assert.equal(result.status, 1);
    assert.match(result.output, /nope\.md/);
    assert.equal(existsSync(dir) && readdirSync(dir).length > 0, false);
  });

  test('verify fails when nothing was recorded', () => {
    const { root, dir } = project();
    const result = run(root, 'verify', '--run', dir);
    assert.equal(result.status, 1);
    assert.match(result.output, /nothing was recorded/);
  });

  test('verify fails on a damaged record', () => {
    const { root, dir } = project();
    for (const content of ['{', '{}', '[]', 'null']) {
      write(dir, 'hashes.json', content);
      assert.equal(run(root, 'verify', '--run', dir).status, 1, content);
    }
  });
});

describe('changes', () => {
  function repo() {
    const { root } = project();
    write(root, '.gitignore', 'ignored.txt\n');
    write(root, 'old.ts', 'old\n');
    git(root, 'init', '-q');
    const base = commit(root, 'base');
    return { root, base, out: join(root, 'specs/x/run') };
  }
  const list = (out) => readFileSync(join(out, 'changed-files.txt'), 'utf8').trim().split('\n').filter(Boolean);

  test('lists changed, new and deleted files, with their content in the diff', () => {
    const { root, base, out } = repo();
    write(root, 'plan.md', 'other\n');
    write(root, 'src/new file.ts', 'brand new\n');
    write(root, 'ignored.txt', 'x');
    rmSync(join(root, 'old.ts'));
    const result = run(root, 'changes', '--base', base, '--out', out);
    assert.equal(result.status, 0, result.output);
    assert.deepEqual(list(out), ['D\told.ts', 'M\tplan.md', 'A\tsrc/new file.ts']);
    assert.match(readFileSync(join(out, 'changes.diff'), 'utf8'), /\+brand new/);
  });

  test('includes work that was committed or staged after the base', () => {
    const { root, base, out } = repo();
    write(root, 'a.ts', 'a');
    commit(root, 'later');
    write(root, 'b.ts', 'b');
    git(root, 'add', 'b.ts');
    run(root, 'changes', '--base', base, '--out', out);
    assert.deepEqual(list(out), ['A\ta.ts', 'A\tb.ts']);
  });

  test('leaves out its own folder and does not touch the index', () => {
    const { root, base, out } = repo();
    write(root, 'a.ts', 'a');
    run(root, 'changes', '--base', base, '--out', out);
    const before = git(root, 'status', '--porcelain');
    run(root, 'changes', '--base', base, '--out', out);
    assert.deepEqual(list(out), ['A\ta.ts']);
    assert.equal(git(root, 'status', '--porcelain'), before);
    assert.match(before, /\?\? a\.ts/);
  });

  test('covers the whole repository when it runs in a subfolder', () => {
    const { root, base, out } = repo();
    write(root, 'a.ts', 'a');
    assert.equal(run(join(root, 'test'), 'changes', '--base', base, '--out', out).status, 0);
    assert.deepEqual(list(out), ['A\ta.ts']);
  });

  test('fails outside a repository and on an unknown base', () => {
    const { root, out } = repo();
    assert.equal(run(root, 'changes', '--base', 'nope', '--out', out).status, 1);
    assert.equal(run(root, 'changes', '--base', '--output=x', '--out', out).status, 1);
    const plain = project();
    assert.equal(run(plain.root, 'changes', '--base', 'HEAD', '--out', join(plain.root, 'run')).status, 1);
  });
});

test('wrong usage exits with 2', () => {
  const { root, dir } = project();
  for (const args of [[], ['nope'], ['approved'], ['approved', 'spec.md'], ['record', 'spec.md'], ['record', '--run', dir], ['verify'], ['start', 'x'], ['start', '--runs', dir], ['changes', '--base', 'HEAD']]) {
    const result = run(root, ...args);
    assert.equal(result.status, 2, args.join(' '));
    assert.match(result.output, /Usage/);
  }
});
