// Kept in the plugin, so that a rollback to a version without this behaviour removes the test as well.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../skills/run-plan/scripts/integrity.mjs', import.meta.url));
const { version } = JSON.parse(readFileSync(new URL('../.claude-plugin/plugin.json', import.meta.url), 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'sdd-'));
after(() => rmSync(dir, { recursive: true, force: true }));

for (const status of ['approved', 'draft']) {
  test(`run-plan names the active plugin version when the spec is ${status}`, () => {
    writeFileSync(join(dir, 'spec.md'), `Status: ${status}\n`);
    writeFileSync(join(dir, 'plan.md'), 'Status: approved\n');
    const { stdout } = spawnSync(process.execPath, [script, 'approved', 'spec.md', 'plan.md'], { cwd: dir, encoding: 'utf8' });
    assert.equal(stdout.split('\n')[0], `plugin: sdd-engineering ${version}`);
  });
}
