import { linkSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import MiniSearch from 'minisearch';
import { describe, expect, it } from 'vitest';
import { checkOutput } from '../../build/output-check.ts';
import { MINISEARCH_OPTIONS } from '../../src/shared/search-options.ts';
import { BASE, BRAND } from '../../src/config.ts';
import { SITE_ORIGIN } from '../../build/config.ts';

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
const html = (extra = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${BRAND}</title><meta http-equiv="Content-Security-Policy" content="${CSP}"><meta name="description" content="d">
<meta name="catalog-file" content="data/catalog.aaaaaaaa.json"><meta name="index-file" content="data/search-index.bbbbbbbb.json">
<link rel="canonical" href="${SITE_ORIGIN}${BASE}"><link rel="icon" href="${BASE}favicon.svg">
<meta property="og:title" content="t"><meta property="og:description" content="d"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="t">
<script type="module" src="${BASE}assets/app.js"></script><link rel="stylesheet" href="${BASE}assets/app.css">${extra}</head><body><div id="root"></div><noscript>JavaScript is required.</noscript></body></html>`;

function dist(over: Record<string, string | null> = {}, plugins = true) {
  const dir = mkdtempSync(join(tmpdir(), 'site-dist-'));
  const ms = new MiniSearch<{ id: string; name: string; keywords: string; description: string; plugin: string; meta: string; body: string }>(MINISEARCH_OPTIONS);
  const catalog = { schemaVersion: 1, plugins: plugins ? [{ id: 'plugin:alpha', name: 'alpha', docsFile: 'data/docs/alpha.cccccccc.json' }] : [] };
  if (plugins) ms.add({ id: 'plugin:alpha', name: 'alpha', keywords: '', description: 'alpha tools', plugin: '', meta: '', body: '' });
  const files: Record<string, string | null> = {
    'index.html': html(), 'assets/app.js': 'console.log("ok")', 'assets/app.css': 'body{margin:0}', 'favicon.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
    'robots.txt': `User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}${BASE}sitemap.xml\n`,
    'sitemap.xml': `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE_ORIGIN}${BASE}</loc></url></urlset>`,
    'data/catalog.aaaaaaaa.json': JSON.stringify(catalog), 'data/search-index.bbbbbbbb.json': JSON.stringify(ms), 'data/docs/alpha.cccccccc.json': '{}', ...over,
  };
  for (const [rel, text] of Object.entries(files)) { if (text === null) continue; const p = join(dir, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); }
  return dir;
}

describe('ci-deploy/AC-12, AC-13, AC-11 output check', () => {
  it('accepts a valid output, with plugins or an empty catalogue', () => {
    expect(checkOutput(dist())).toEqual([]);
    const empty = new MiniSearch(MINISEARCH_OPTIONS);
    expect(checkOutput(dist({ 'data/catalog.aaaaaaaa.json': JSON.stringify({ schemaVersion: 1, plugins: [] }), 'data/search-index.bbbbbbbb.json': JSON.stringify(empty), 'data/docs/alpha.cccccccc.json': null }, false))).toEqual([]);
  });
  it('fails on a missing referenced file and on invalid JSON', () => {
    expect(checkOutput(dist({ 'data/docs/alpha.cccccccc.json': null })).join()).toMatch(/docs\/alpha/);
    expect(checkOutput(dist({ 'assets/app.js': null })).join()).toMatch(/app\.js/);
    expect(checkOutput(dist({ 'data/catalog.aaaaaaaa.json': '{nope' })).join()).toMatch(/JSON/);
  });
  it('fails when the index cannot be loaded or finds nothing', () => {
    expect(checkOutput(dist({ 'data/search-index.bbbbbbbb.json': '{"x":1}' })).join()).toMatch(/index/i);
  });
  it('fails on a symbolic link and on a hard link', () => {
    const a = dist();
    symlinkSync(join(a, 'robots.txt'), join(a, 'link.txt'));
    expect(checkOutput(a).join()).toMatch(/symbolic link/);
    const b = dist();
    linkSync(join(b, 'robots.txt'), join(b, 'hard.txt'));
    expect(checkOutput(b).join()).toMatch(/hard link/);
  });
  it('fails over the raw 10 MB data limit and the compressed budgets', () => {
    const noise = (n: number) => Array.from({ length: n }, (_, i) => Math.sin(i).toString(36)).join('');
    expect(checkOutput(dist({ 'assets/app.js': noise(200000) })).join()).toMatch(/300 KB|page weight/i);
    expect(checkOutput(dist({ 'data/docs/alpha.cccccccc.json': '{}', 'data/catalog.aaaaaaaa.json': JSON.stringify({ plugins: [{ name: 'alpha', docsFile: 'data/docs/alpha.cccccccc.json', pad: noise(400000) }] }) })).join()).toMatch(/800 KB|data size/i);
  });
  it('AC-11 fails on a third-party origin in code and allows the permitted hosts', () => {
    expect(checkOutput(dist({ 'assets/app.js': 'fetch("https://evil.example.com/x")' })).join()).toMatch(/evil\.example\.com/);
    const ok = 'a="https://github.com/o/r";b="http://www.w3.org/2000/svg";c="https://react.dev/errors/1";d="' + SITE_ORIGIN + '"';
    expect(checkOutput(dist({ 'assets/app.js': ok }))).toEqual([]);
  });
  it('AC-13 requires the head tags, lang, noscript, and a root-only robots and sitemap', () => {
    expect(checkOutput(dist({ 'index.html': html().replace(' lang="en"', '') })).join()).toMatch(/lang/);
    expect(checkOutput(dist({ 'index.html': html().replace(/<meta name="description"[^>]*>/, '') })).join()).toMatch(/description/);
    expect(checkOutput(dist({ 'index.html': html().replace(/<noscript>.*<\/noscript>/, '') })).join()).toMatch(/noscript/);
    expect(checkOutput(dist({ 'index.html': html().replace(CSP, "default-src *") })).join()).toMatch(/Content-Security-Policy/);
    expect(checkOutput(dist({ 'sitemap.xml': html().replace(/.*/s, `<urlset><url><loc>${SITE_ORIGIN}${BASE}#/plugin/x</loc></url></urlset>`) })).join()).toMatch(/sitemap/);
  });
});
