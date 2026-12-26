// Runs the tests that plugins keep in their own tests/ directory. They follow the plugin's version, also in a rollback.
import { globSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO } from './helpers.mjs';

for (const file of globSync('plugins/*/tests/*.test.mjs', { cwd: REPO })) await import(pathToFileURL(join(REPO, file)));
