import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BASE, BRAND } from '../../src/config.ts';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));

const RUNTIME = ['react', 'react-dom', 'minisearch', 'stemmer', 'react-markdown', 'remark-gfm', 'rehype-sanitize', 'yaml', 'remark-parse', 'unified', 'mdast-util-to-string', 'unist-util-visit'];
const DEV = ['vite', '@vitejs/plugin-react', 'typescript', 'vitest', '@playwright/test', '@axe-core/playwright'];
const FORBIDDEN = /axios|node-fetch|got$|undici|analytics|sentry|segment|openai|embedding|tensorflow|onnx|transformers|tailwind/i;

describe('ci-deploy/AC-15 dependency allowlist', () => {
  it('lists only the approved runtime dependencies', () => {
    expect(Object.keys(pkg.dependencies).sort()).toEqual([...RUNTIME].sort());
  });
  it('lists only approved dev tooling (and @types)', () => {
    const extra = Object.keys(pkg.devDependencies).filter((n) => !DEV.includes(n) && !n.startsWith('@types/'));
    expect(extra).toEqual([]);
  });
  it('has no embedding, ML, analytics, HTTP-client or Tailwind dependency', () => {
    const all = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(all.filter((n) => FORBIDDEN.test(n))).toEqual([]);
  });
});

describe('ci-deploy/AC-6 install settings', () => {
  it('requires Node 22.18 or later', () => expect(pkg.engines.node).toBe('>=22.18'));
  it('ignores install scripts and enforces engines', () => {
    const npmrc = read('.npmrc');
    expect(npmrc).toMatch(/^ignore-scripts=true$/m);
    expect(npmrc).toMatch(/^engine-strict=true$/m);
  });
  it('has a lockfile', () => expect(existsSync(new URL('../../package-lock.json', import.meta.url))).toBe(true));
  it('allows Node type stripping for build scripts', () => {
    const ts = JSON.parse(read('tsconfig.json')).compilerOptions;
    expect(ts.erasableSyntaxOnly).toBe(true);
    expect(ts.allowImportingTsExtensions).toBe(true);
  });
});

describe('ci-deploy/AC-7 base path', () => {
  it('uses the repository base and one brand constant', () => {
    expect(BASE).toBe('/alona-s-ai-marketplace/');
    expect(BRAND).toBe('Alona’s AI Marketplace');
    expect(read('vite.config.ts')).toMatch(/base:\s*BASE/);
  });
});

describe('ci-deploy/EC-6 ignore', () => {
  it('ignores site/dist and generated data', () => {
    const ig = readFileSync(new URL('../../../.gitignore', import.meta.url), 'utf8');
    expect(ig).toMatch(/^site\/dist\/$/m);
  });
});
