import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// WCAG 2.2 contrast for the token pairs the stylesheet uses, in both themes (NFR "Both themes").
const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');
const block = (selector: RegExp) => {
  const m = selector.exec(css)!;
  const body = css.slice(m.index + m[0].length, css.indexOf('}', m.index));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{3,6})/g)].map((x) => [x[1]!, x[2]!]));
};
const atlas = block(/:root, \[data-concept\] \{/);
const graphite = { ...atlas, ...block(/\[data-concept='graphite'\] \{/) };

const lum = (hex: string) => {
  const h = hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join('')}` : hex;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

const surfaces = ['--page', '--header', '--sidebar', '--panel', '--soft', '--hover', '--accent-soft'];
const TEXT: [string, string[]][] = [
  ['--ink', surfaces],
  ['--muted', surfaces],
  ['--accent-ink', surfaces],
  ['--type-plugin', ['--soft', '--panel', '--hover']], ['--type-skill', ['--soft', '--panel', '--hover']], ['--type-agent', ['--soft', '--panel', '--hover']],
  ['--type-command', ['--soft', '--panel', '--hover']], ['--type-hook', ['--soft', '--panel', '--hover']], ['--type-mcp', ['--soft', '--panel', '--hover']],
];
const UI: [string, string[]][] = [
  ['--control-line', ['--page', '--panel', '--header', '--sidebar']],
  ['--accent', ['--page', '--panel', '--header', '--sidebar']],
];

describe.each([['Atlas', atlas], ['Graphite', graphite]] as const)('%s theme contrast', (_name, t) => {
  it('has every token it needs', () => { for (const k of [...surfaces, '--ink', '--on-accent', '--accent', '--control-line']) expect(t[k], k).toMatch(/^#/); });
  it.each(TEXT.flatMap(([fg, bgs]) => bgs.map((bg) => [fg, bg] as const)))('text %s on %s is at least 4.5:1', (fg, bg) => {
    expect(ratio(t[fg]!, t[bg]!), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });
  it('text on the accent fill is at least 4.5:1', () => expect(ratio(t['--on-accent']!, t['--accent']!)).toBeGreaterThanOrEqual(4.5));
  it.each(UI.flatMap(([fg, bgs]) => bgs.map((bg) => [fg, bg] as const)))('control %s against %s is at least 3:1', (fg, bg) => {
    expect(ratio(t[fg]!, t[bg]!), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
  });
});
