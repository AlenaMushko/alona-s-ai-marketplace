import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Markdown from '../../src/components/Markdown.tsx';
import { resolveLink, type LinkContext } from '../../src/markdown/policy.ts';
import { prerequisites } from '../../src/markdown/prerequisites.ts';
import { resolvePlugin } from '../../src/rename.ts';

const ctx: LinkContext = { repository: 'o/r', commit: 'c'.repeat(40), plugin: 'p', docDir: '' };
const render = (text: string, c: LinkContext = ctx, baseLevel = 3) => renderToStaticMarkup(createElement(Markdown, { text, context: c, baseLevel }));

const HOSTILE = [
  '<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '<iframe src="https://evil.example"></iframe>', '<svg onload=alert(1)><circle/></svg>',
  '<!-- hidden --> text', '<div><p onclick="x()">nested</p></div>', '<style>body{display:none}</style>', '<form action="/x"><input name=a></form>',
  '[x](//evil.example/x)', '[x](JaVaScRiPt:alert(1))', '[x](data:text/html;base64,AAAA)', '[x](vbscript:msgbox)', '[x](file:///etc/passwd)', '[x](http://insecure.example)',
  '[x](#section)', 'http://auto.example.com and https://auto.example.com', '![alt text](https://evil.example/pixel.png)', '![ref][1]\n\n[1]: https://evil.example/x.png',
].join('\n\n');

describe('plugin-detail/AC-4, AC-5, AC-7, AC-9 hostile Markdown', () => {
  const html = render(HOSTILE);
  const own = html.replace('<div class="markdown">', '<div>'); // the wrapper's own class is not document content
  it('has no executable or remote element', () => {
    for (const bad of ['<script', '<img', '<iframe', '<svg', '<style', '<form', 'onerror', 'onclick', 'onload', 'javascript:', 'data:text', 'vbscript:', 'file:', 'style=', 'class=', ' id=', '<!--']) {
      expect(own.toLowerCase(), bad).not.toContain(bad);
    }
    expect(html).not.toContain('evil.example/pixel');
    expect(html).not.toContain('evil.example/x.png');
  });
  it('keeps only https and mailto links, and turns images into alt text', () => {
    const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    expect(hrefs.every((h) => /^(https:|mailto:)/.test(h!))).toBe(true);
    expect(hrefs).toContain('https://auto.example.com/');
    expect(html).toContain('alt text');
    expect(html).not.toContain('insecure.example</a>');
    expect(html).toMatch(/rel="noopener noreferrer"/);
  });
  it('lets only disabled task-list checkboxes through', () => {
    const t = render('- [x] done\n- [ ] todo');
    expect(t).toContain('type="checkbox"');
    expect(t).toContain('disabled');
  });
  it('shifts headings below the page headings and wraps scrolling content', () => {
    const t = render('# One\n\n## Two\n\n```\ncode\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n', ctx, 3);
    expect(t).toContain('<h3>One</h3>');
    expect(t).toContain('<h4>Two</h4>');
    expect(t).toContain('<pre tabindex="0">');
    expect(t).toContain('class="table-scroll" tabindex="0"');
    expect(render('###### Deep', ctx, 5)).toContain('<h6>Deep</h6>');
  });
});

describe('plugin-detail/AC-8 relative links', () => {
  const r = (href: string, docDir = '') => resolveLink(href, { ...ctx, docDir });
  it('turns in-plugin links into GitHub URLs at the built commit', () => {
    expect(r('./docs/setup.md')).toEqual({ kind: 'link', href: `https://github.com/o/r/blob/${'c'.repeat(40)}/plugins/p/docs/setup.md`, external: true });
    expect(r('guide.md', 'docs/a')).toMatchObject({ href: expect.stringContaining('/plugins/p/docs/a/guide.md') });
    expect(r('../x.md', 'docs/a')).toMatchObject({ href: expect.stringContaining('/plugins/p/docs/x.md') });
    expect(r('skills/')).toMatchObject({ href: expect.stringContaining('/tree/') });
  });
  it('renders anything that escapes the plugin as text', () => {
    for (const h of ['../../../etc/passwd', '../other-plugin/README.md', '/etc/passwd', '//evil.example', '#frag', '\\\\host\\share', 'javascript:alert(1)']) expect(r(h), h).toEqual({ kind: 'text' });
    expect(r('../other', 'docs')).toMatchObject({ kind: 'link' }); // stays inside plugins/p
    expect(r('../../other', 'docs')).toEqual({ kind: 'text' });
  });
  it('renders the same in the component', () => {
    const t = render('[a](../../../etc/passwd) [b](./docs/setup.md)');
    expect(t).not.toContain('etc/passwd"');
    expect(t).toContain('/plugins/p/docs/setup.md');
  });
});

describe('plugin-detail/AC-9 metadata URLs', () => {
  it('re-validates https before an href', () => {
    expect(resolveLink('javascript:alert(1)', ctx)).toEqual({ kind: 'text' });
    expect(resolveLink('https://example.com/a', ctx)).toMatchObject({ kind: 'link' });
    expect(resolveLink('http://example.com', ctx)).toEqual({ kind: 'text' });
  });
});

describe('plugin-detail/AC-12 prerequisites', () => {
  it('takes the section titled Prerequisites or Requirements', () => {
    expect(prerequisites('# T\n\n## Prerequisites\n\nNode 22\n\n## Usage\nx')).toBe('Node 22');
    expect(prerequisites('# T\n## requirements\n- git\n')).toBe('- git');
    expect(prerequisites('# T\n## Usage\nx')).toBeUndefined();
    expect(prerequisites('# T\n## Prerequisites\n\n## Next')).toBeUndefined();
  });
});

describe('plugin-detail/AC-14 renames and EC-7, EC-9', () => {
  const live = (n: string) => n === 'c';
  it('follows a chain and reports the old name', () => {
    expect(resolvePlugin('a', live, { a: 'b', b: 'c' })).toEqual({ kind: 'live', name: 'c', from: 'a' });
    expect(resolvePlugin('c', live, {})).toEqual({ kind: 'live', name: 'c' });
  });
  it('reports a removed plugin and treats loops, long chains and unknown names as unknown', () => {
    expect(resolvePlugin('gone', live, { gone: null })).toEqual({ kind: 'removed' });
    expect(resolvePlugin('a', live, { a: 'b', b: 'a' })).toEqual({ kind: 'unknown' });
    const long = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`n${i}`, i === 9 ? 'c' : `n${i + 1}`]));
    expect(resolvePlugin('n0', live, long)).toEqual({ kind: 'unknown' });
    expect(resolvePlugin('nope', live, {})).toEqual({ kind: 'unknown' });
    expect(resolvePlugin('constructor', live, {})).toEqual({ kind: 'unknown' });
  });
});
