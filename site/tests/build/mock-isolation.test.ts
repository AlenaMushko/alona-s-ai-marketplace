import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).scripts as Record<string, string>;
const ignore = readFileSync(new URL('../../../.gitignore', import.meta.url), 'utf8');

describe('mock catalogue isolation', () => {
  it('only dev:mock and the e2e scripts touch the fixture; build, dev and preview never do', () => {
    expect(pkg['dev:mock']).toBe('node tests/e2e/dev-mock.ts');
    for (const k of ['dev', 'build', 'preview']) expect(pkg[k], k).not.toMatch(/e2e|mock|SITE_E2E|SITE_ROOT/);
  });
  it('keeps the generated fixture out of Git and out of the production output directory', () => {
    expect(ignore).toMatch(/^site\/\.e2e\/$/m);
    const cfg = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');
    expect(cfg).toMatch(/outDir: E2E \? '\.e2e\/dist' : 'dist'/);
    expect(cfg).toMatch(/const E2E = process\.env\.SITE_E2E === '1'/);
  });
});
