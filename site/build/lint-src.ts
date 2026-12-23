// Source rules that fail the build (plugin-detail/AC-6, ci-deploy/AC-8): no HTML sinks, no eval, no inline style or script.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RULES: [string, RegExp][] = [
  ['dangerouslySetInnerHTML (no-danger)', /dangerouslySetInnerHTML/],
  ['innerHTML', /\.innerHTML\b/],
  ['outerHTML', /\.outerHTML\b/],
  ['insertAdjacentHTML', /insertAdjacentHTML/],
  ['document.write', /document\.write\s*\(/],
  ['eval', /(^|[^.\w])eval\s*\(/],
  ['new Function', /new\s+Function\s*\(/],
  ['inline style attribute', /\bstyle=\{/],
  ['third-party analytics', /\b(gtag|ga\(|mixpanel|sentry|segment\.com)\b/i],
];

export function lintSource(source: string, file: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  return RULES.filter(([, re]) => re.test(code)).map(([name]) => `${file}: ${name}`);
}

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.(tsx?|css)$/.test(e.name) ? [join(dir, e.name)] : []));
}

export function lintDir(dir: string): string[] {
  return files(dir).flatMap((f) => lintSource(readFileSync(f, 'utf8'), f));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = lintDir(fileURLToPath(new URL('../src/', import.meta.url)));
  if (problems.length) { console.error(`source rules failed:\n${problems.map((p) => `  - ${p}`).join('\n')}`); process.exit(1); }
  console.log('source rules passed');
}
