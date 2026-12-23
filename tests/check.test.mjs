import assert from 'node:assert/strict';
import { chmodSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import {
  REPO, catalogue, check, commit, entry, executable, git, link, marketplace, plugin,
  repository, tempDir, write,
} from './helpers.mjs';

function passes(root, args, extraEnv) {
  const { status, output } = check(root, args, extraEnv);
  assert.equal(status, 0, output);
  return output;
}

function fails(rule, root, args, extraEnv) {
  const { status, output } = check(root, args, extraEnv);
  assert.equal(status, 1, `expected ${rule} to fail, exit ${status}\n${output}`);
  assert.ok(output.includes(`[${rule}]`), `expected [${rule}]\n${output}`);
  return output;
}

function empty(extra) {
  const root = tempDir();
  catalogue(root, [], extra);
  return root;
}

describe('bootstrap', () => {
  test('empty catalogue without plugins/ passes', () => passes(empty()));
  test('this repository passes', () => passes(REPO));
  test('empty catalogue with an unknown key fails', () => fails('C1', empty({ oops: 1 })));
  test('empty catalogue with a plugin directory fails', () => {
    const root = empty();
    plugin(root, 'x');
    fails('C4', root);
  });
});

describe('C1 official validation', () => {
  function fakeCli(body) {
    const file = join(tempDir(), 'claude');
    write(join(file, '..'), 'claude', `#!${process.execPath}\n${body}\n`);
    chmodSync(file, 0o755);
    return { CLAUDE_BIN: file };
  }
  const report = (warnings) => JSON.stringify({
    success: true, manifest: { errors: [], warnings }, contents: [],
  });

  test('valid plugin passes', () => passes(marketplace('a')));
  test('invalid skill YAML inside a plugin fails', () => {
    const root = marketplace('a');
    write(root, 'plugins/a/skills/hi/SKILL.md', '---\ndescription: "open\nname: {{{\n\t- : :\n---\nx\n');
    fails('C1', root);
  });
  test('missing binary fails closed', () =>
    fails('C1', empty(), [], { CLAUDE_BIN: '/nonexistent/claude' }));
  test('nonzero exit fails closed', () =>
    fails('C1', empty(), [], fakeCli(`console.log('${report([])}'); process.exit(2);`)));
  test('non-JSON output fails closed', () =>
    fails('C1', empty(), [], fakeCli("console.log('Validation passed');")));
  test('unexpected report shape fails closed', () =>
    fails('C1', empty(), [], fakeCli("console.log('{}');")));
  test('a changed empty-catalogue message fails closed', () =>
    fails('C1', empty(), [], fakeCli(
      `console.log('${report([{ path: 'plugins', message: 'No plugins here' }])}');`)));
});

describe('C2 sources', () => {
  const withSource = (source, extra) => {
    const root = marketplace('a');
    catalogue(root, [{ name: 'a', source }], extra);
    return root;
  };
  test('object source fails', () => fails('C2', withSource({ source: 'github', repo: 'o/r' })));
  test('parent traversal fails', () => fails('C2', withSource('./plugins/../a')));
  test('source outside plugins/ fails', () => fails('C2', withSource('./a')));
  test('missing directory fails', () => fails('C2', withSource('./plugins/nope')));
  test('missing plugin.json fails', () => {
    const root = marketplace('a');
    rmSync(join(root, 'plugins/a/.claude-plugin'), { recursive: true });
    fails('C2', root);
  });
  test('metadata.pluginRoot fails', () =>
    fails('C2', withSource('./plugins/a', { metadata: { pluginRoot: './plugins' } })));
});

describe('C3 names', () => {
  test('entry and manifest mismatch fails', () => {
    const root = marketplace('a');
    plugin(root, 'b', { dir: 'a' });
    fails('C3', root);
  });
  test('directory mismatch fails', () => {
    const root = tempDir();
    plugin(root, 'a', { dir: 'other' });
    catalogue(root, [{ name: 'a', source: './plugins/other' }]);
    fails('C3', root);
  });
});

describe('C4 listing', () => {
  test('two listed plugins pass', () => passes(marketplace('a', 'b')));
  test('unlisted directory fails', () => {
    const root = marketplace('a');
    plugin(root, 'b');
    fails('C4', root);
  });
});

describe('C5 symlinks', () => {
  const cases = {
    'file link leaving the plugin': '../../../../outside.txt',
    'directory link leaving the plugin': '../../../..',
    'link inside the plugin': 'SKILL.md',
    'broken link': 'nowhere',
  };
  for (const [name, target] of Object.entries(cases)) {
    test(name, () => {
      const root = marketplace('a');
      write(root, 'outside.txt', 'x');
      link(root, 'plugins/a/skills/hi/ref', target);
      fails('C5', root);
    });
  }
  test('tracked link inside node_modules fails', () => {
    const { root } = repository('a');
    link(root, 'plugins/a/node_modules/x', '../../../..');
    commit(root);
    fails('C5', root);
  });
  test('plugin directory that is a link fails', () => {
    const root = marketplace('a');
    link(root, 'plugins/b', 'a');
    fails('C5', root);
  });
});

describe('C6 referenced paths', () => {
  const hook = (handler) => ({
    hooks: { PostToolUse: [{ matcher: 'Write', hooks: [{ type: 'command', ...handler }] }] },
  });
  const withHook = (handler) => {
    const root = marketplace('a');
    write(root, 'plugins/a/hooks/hooks.json', hook(handler));
    return root;
  };
  const exec = (path) => ({ command: 'node', args: [`\${CLAUDE_PLUGIN_ROOT}/${path}`] });

  test('exec form with an existing script passes', () => {
    const root = withHook(exec('scripts/run.mjs'));
    write(root, 'plugins/a/scripts/run.mjs', '');
    passes(root);
  });
  test('exec form with a missing script fails', () => fails('C6', withHook(exec('scripts/no.mjs'))));
  test('path leaving the plugin fails', () => fails('C6', withHook(exec('../x.mjs'))));
  test('quoted shell form passes', () => {
    const root = withHook({ command: '"${CLAUDE_PLUGIN_ROOT}/scripts/run.sh" --fix' });
    executable(root, 'plugins/a/scripts/run.sh');
    passes(root);
  });
  test('quoted variable followed by a path is checked', () =>
    fails('C6', withHook({ command: '"${CLAUDE_PLUGIN_ROOT}"/scripts/no.sh' })));
  test('script run directly without the executable bit fails', () => {
    const root = withHook({ command: '"${CLAUDE_PLUGIN_ROOT}/scripts/run.sh"' });
    write(root, 'plugins/a/scripts/run.sh', '#!/bin/sh\n');
    fails('C6', root);
  });
  test('dynamic path is reported as not verified', () => {
    const output = passes(withHook(exec('scripts/${NAME}.mjs')));
    assert.match(output, /not verified/);
  });
  test('missing MCP server script fails', () => {
    const root = marketplace('a');
    write(root, 'plugins/a/.mcp.json', { mcpServers: { s: exec('server.mjs') } });
    fails('C6', root);
  });
  test('missing script in inline manifest config fails', () => {
    const root = marketplace('a');
    plugin(root, 'a', { manifest: { mcpServers: { s: exec('server.mjs') } } });
    fails('C6', root);
  });
  test('missing script in a referenced config file fails', () => {
    const root = marketplace('a');
    plugin(root, 'a', { manifest: { hooks: './config/extra.json' } });
    write(root, 'plugins/a/config/extra.json', hook(exec('no.mjs')));
    fails('C6', root);
  });
  test('command map pointing into tests/ fails', () => {
    const root = marketplace('a');
    plugin(root, 'a', { manifest: { commands: { x: { source: './tests/x.md' } } } });
    write(root, 'plugins/a/tests/x.md', '---\ndescription: x\n---\nx\n');
    fails('C6', root);
  });
  test('runtime path into tests/ fails', () => {
    const root = withHook(exec('tests/run.mjs'));
    write(root, 'plugins/a/tests/run.mjs', '');
    fails('C6', root);
  });
});

describe('C7 version format', () => {
  const withVersion = (version) => {
    const root = marketplace('a');
    plugin(root, 'a', { version });
    return root;
  };
  for (const version of ['banana', '1.0', '01.0.0', '1.1.0-rc.1', '1.0.0+build']) {
    test(`${version} fails`, () => fails('C7', withVersion(version)));
  }
  test('version in the marketplace entry fails', () => {
    const root = marketplace('a');
    catalogue(root, [entry('a', { version: '1.0.0' })]);
    fails('C7', root);
  });
});

describe('C8 versions and renames', () => {
  const since = (base) => ['--base', base, '--require-base'];
  const skill = (root, name, text) =>
    write(root, `plugins/${name}/skills/hi/SKILL.md`, `---\ndescription: hi\n---\n${text}\n`);

  test('release-affecting change without a bump fails', () => {
    const { root, base } = repository('a');
    skill(root, 'a', 'new');
    commit(root);
    fails('C8', root, since(base));
  });
  test('change with a higher version passes, other plugins keep theirs', () => {
    const { root, base } = repository('a', 'b');
    skill(root, 'a', 'new');
    plugin(root, 'a', { version: '1.0.1' });
    commit(root);
    passes(root, since(base));
  });
  test('1.0.9 to 1.0.10 is higher', () => {
    const { root } = repository('a');
    plugin(root, 'a', { version: '1.0.9' });
    const base = commit(root);
    plugin(root, 'a', { version: '1.0.10' });
    commit(root);
    passes(root, since(base));
  });
  test('lower version fails', () => {
    const { root, base } = repository('a');
    plugin(root, 'a', { version: '0.9.0' });
    commit(root);
    fails('C8', root, since(base));
  });
  test('README, CHANGELOG, tests/ and evals/ need no bump', () => {
    const { root, base } = repository('a');
    for (const path of ['README.md', 'CHANGELOG.md', 'tests/x.mjs', 'evals/c/prompt.md']) {
      write(root, `plugins/a/${path}`, 'x');
    }
    commit(root);
    passes(root, since(base));
  });
  test('a nested README is release-affecting', () => {
    const { root, base } = repository('a');
    write(root, 'plugins/a/skills/hi/README.md', 'x');
    commit(root);
    fails('C8', root, since(base));
  });
  test('deleting a file is release-affecting', () => {
    const { root } = repository('a');
    write(root, 'plugins/a/skills/hi/extra.md', 'x');
    const base = commit(root);
    rmSync(join(root, 'plugins/a/skills/hi/extra.md'));
    commit(root);
    fails('C8', root, since(base));
  });
  test('new plugin passes', () => {
    const { root, base } = repository('a');
    plugin(root, 'b', { version: '0.1.0' });
    catalogue(root, [entry('a'), entry('b')]);
    commit(root);
    passes(root, since(base));
  });

  const remove = (root, extra) => {
    rmSync(join(root, 'plugins/b'), { recursive: true });
    catalogue(root, [entry('a')], extra);
    commit(root);
  };
  test('removal without renames fails', () => {
    const { root, base } = repository('a', 'b');
    remove(root);
    fails('C8', root, since(base));
  });
  test('removal with a null rename passes', () => {
    const { root, base } = repository('a', 'b');
    remove(root, { renames: { b: null } });
    passes(root, since(base));
  });

  const rename = (root, version) => {
    rmSync(join(root, 'plugins/a'), { recursive: true });
    plugin(root, 'z', { version });
    catalogue(root, [entry('z')], { renames: { a: 'z' } });
    commit(root);
  };
  test('rename with a higher version passes', () => {
    const { root, base } = repository('a');
    rename(root, '1.0.1');
    passes(root, since(base));
  });
  test('rename without a higher version fails', () => {
    const { root, base } = repository('a');
    rename(root, '1.0.0');
    fails('C8', root, since(base));
  });

  for (const [name, renames] of Object.entries({ removed: {}, changed: { old: null } })) {
    test(`a ${name} renames entry fails`, () => {
      const { root } = repository('a');
      catalogue(root, [entry('a')], { renames: { old: 'a' } });
      const base = commit(root);
      catalogue(root, [entry('a')], { renames });
      commit(root);
      fails('C8', root, since(base));
    });
  }
  test('reusing an old name fails', () => {
    const { root, base } = repository('a');
    catalogue(root, [entry('a')], { renames: { a: null } });
    commit(root);
    fails('C8', root, since(base));
  });

  test('BASE_SHA is read from the environment', () => {
    const { root, base } = repository('a');
    skill(root, 'a', 'new');
    commit(root);
    fails('C8', root, ['--require-base'], { BASE_SHA: base });
  });
  test('all-zero base treats every plugin as new', () => {
    const { root } = repository('a');
    passes(root, since('0'.repeat(40)));
  });
  test('base without a catalogue treats every plugin as new', () => {
    const root = tempDir();
    git(root, 'init', '-q');
    const base = commit(root);
    plugin(root, 'a');
    catalogue(root, [entry('a')]);
    commit(root);
    passes(root, since(base));
  });
  test('unavailable base fails', () => {
    const { root } = repository('a');
    fails('C8', root, since('1'.repeat(40)));
  });
  test('shallow clone without the base fails', () => {
    const { root, base } = repository('a');
    commit(root, 'next');
    const clone = tempDir();
    git(root, 'clone', '-q', '--depth', '1', `file://${root}`, clone);
    fails('C8', clone, since(base));
  });
  test('without a base C8 is skipped and reported', () => {
    const { root } = repository('a');
    assert.match(passes(root), /C8 skipped/);
  });
  test('--require-base without a base fails', () => {
    const { root } = repository('a');
    fails('C8', root, ['--require-base']);
  });
  test('uncommitted changes are seen', () => {
    const { root, base } = repository('a');
    write(root, 'plugins/a/skills/hi/new.md', 'x');
    fails('C8', root, since(base));
  });
  test('executable script stays verifiable after commit', () => {
    const { root } = repository('a');
    executable(root, 'plugins/a/scripts/run.sh');
    write(root, 'plugins/a/hooks/hooks.json', { hooks: { Stop: [{ hooks: [
      { type: 'command', command: '"${CLAUDE_PLUGIN_ROOT}/scripts/run.sh"' }] }] } });
    commit(root);
    passes(root);
  });
});
