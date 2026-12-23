import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO, env } from './helpers.mjs';

// Tags are annotated, so git needs an identity without any global configuration.
const identity = {
  GIT_AUTHOR_NAME: 't',
  GIT_AUTHOR_EMAIL: 't@example.com',
  GIT_COMMITTER_NAME: 't',
  GIT_COMMITTER_EMAIL: 't@example.com',
};

function run(script, root, args) {
  const result = spawnSync(process.execPath, [join(REPO, 'scripts', script), ...args, '--root', root], {
    env: { ...env, ...identity },
    encoding: 'utf8',
  });
  return { status: result.status, output: result.stdout + result.stderr };
}

export const release = (root, args) => run('release.mjs', root, args);
export const rollback = (root, args) => run('rollback.mjs', root, args);

const read = (root, path) => readFileSync(join(root, path), 'utf8');
export const version = (root, name) => JSON.parse(read(root, `plugins/${name}/.claude-plugin/plugin.json`)).version;
export const changelog = (root, name) => read(root, `plugins/${name}/CHANGELOG.md`);
