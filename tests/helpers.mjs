// Fixtures are generated in temporary directories; no sample plugin is committed.
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after } from 'node:test';
import { fileURLToPath } from 'node:url';

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const CHECK = process.env.CHECK_SCRIPT ?? join(REPO, 'scripts', 'check.mjs');

const created = [];
after(() => created.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

export function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'mkt-'));
  created.push(dir);
  return dir;
}

export const env = {
  ...process.env,
  CLAUDE_CONFIG_DIR: tempDir(),
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
};
delete env.BASE_SHA;

export function write(root, path, content) {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  return file;
}

export function link(root, path, target) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  symlinkSync(target, join(root, path));
}

export function executable(root, path, content = '#!/bin/sh\n') {
  chmodSync(write(root, path, content), 0o755);
}

export const entry = (name, extra = {}) => ({ name, source: `./plugins/${name}`, ...extra });

export function catalogue(root, plugins, extra = {}) {
  write(root, '.claude-plugin/marketplace.json', {
    name: 'fixture',
    description: 'fixture',
    owner: { name: 'T' },
    plugins,
    ...extra,
  });
}

export function plugin(root, name, { version = '1.0.0', manifest = {}, dir = name } = {}) {
  write(root, `plugins/${dir}/.claude-plugin/plugin.json`, {
    name,
    version,
    description: 'fixture',
    author: { name: 'T' },
    ...manifest,
  });
  write(root, `plugins/${dir}/skills/hi/SKILL.md`, '---\ndescription: Says hi\n---\nSay hi.\n');
}

/** A repository with the named plugins, all valid. */
export function marketplace(...names) {
  const root = tempDir();
  names.forEach((name) => plugin(root, name));
  catalogue(root, names.map((name) => entry(name)));
  return root;
}

export function git(root, ...args) {
  const result = spawnSync('git', ['-C', root, ...args], { env, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr);
  return result.stdout.trim();
}

export function commit(root, message = 'change') {
  git(root, 'add', '-A');
  git(root, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false',
    'commit', '-qm', message, '--allow-empty');
  return git(root, 'rev-parse', 'HEAD');
}

export function repository(...names) {
  const root = marketplace(...names);
  git(root, 'init', '-q');
  return { root, base: commit(root, 'base') };
}

export function check(root, args = [], extraEnv = {}) {
  const result = spawnSync(process.execPath, [CHECK, '--root', root, ...args], {
    env: { ...env, ...extraEnv },
    encoding: 'utf8',
  });
  return { status: result.status, output: result.stdout + result.stderr };
}
