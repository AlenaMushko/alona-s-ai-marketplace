// Installs a temporary fixture plugin with an isolated configuration and no credentials.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { env, marketplace } from './helpers.mjs';

function claude(...args) {
  const result = spawnSync(process.env.CLAUDE_BIN ?? 'claude', args, { env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return result.stdout;
}

test('a fixture plugin installs and lists its skill', () => {
  const root = marketplace('smoke');
  claude('plugin', 'marketplace', 'add', root);
  claude('plugin', 'install', 'smoke@fixture');
  assert.match(claude('plugin', 'details', 'smoke'), /Skills \(1\)\s+hi/);
});
