// Output check for dist/ (ci-deploy/AC-11, AC-12, AC-13 and the CSP of AC-8). Returns problems; the CLI exits 1 on any.
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import MiniSearch from 'minisearch';
import { BASE } from '../src/config.ts';
import { SITE_ORIGIN } from './config.ts';
import { MINISEARCH_OPTIONS } from '../src/shared/search-options.ts';

const KB = 1024;
export const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
const ALLOWED_HOSTS = new Set([new URL(SITE_ORIGIN).host, 'github.com', 'www.w3.org', 'www.sitemaps.org', 'react.dev']);
const TEXT = /\.(html|js|css|svg|xml|txt|webmanifest)$/;

function walk(dir: string, rel = '', out: string[] = [], problems: string[] = []): { files: string[]; problems: string[] } {
  for (const e of readdirSync(join(dir, rel))) {
    const r = rel ? `${rel}/${e}` : e;
    const st = lstatSync(join(dir, r));
    if (st.isSymbolicLink()) problems.push(`${r}: symbolic link`);
    else if (st.isDirectory()) walk(dir, r, out, problems);
    else if (!st.isFile()) problems.push(`${r}: not a regular file`);
    else { if (st.nlink > 1) problems.push(`${r}: hard link`); out.push(r); }
  }
  return { files: out, problems };
}

const gz = (buf: Buffer | string) => gzipSync(buf).length;
const decode = (s: string) => s.replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const attr = (html: string, re: RegExp) => { const v = re.exec(html)?.[1]; return v === undefined ? undefined : decode(v); };

export function checkHead(html: string): string[] {
  const p: string[] = [];
  const need = (ok: boolean, what: string) => { if (!ok) p.push(`index.html: missing ${what}`); };
  need(/<html[^>]*\slang="en"/.test(html), 'lang="en"');
  need(/<title>[^<]+<\/title>/.test(html), 'a title');
  need(/<meta name="description" content="[^"]+"/.test(html), 'meta description');
  need(/<meta name="viewport"/.test(html), 'viewport');
  need(new RegExp(`<link rel="canonical" href="${SITE_ORIGIN}${BASE}"`).test(html), 'canonical link to the site root');
  need(/<meta property="og:title"/.test(html) && /<meta property="og:description"/.test(html), 'Open Graph tags');
  need(/<meta name="twitter:card"/.test(html) && /<meta name="twitter:title"/.test(html), 'Twitter tags');
  need(/<link rel="icon"/.test(html), 'a favicon');
  need(/<noscript>[\s\S]*?\S[\s\S]*?<\/noscript>/.test(html), 'a noscript text');
  if (attr(html, /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/) !== CSP) p.push('index.html: missing or wrong Content-Security-Policy meta');
  if (/<script(?![^>]*\ssrc=)[^>]*>[^<]/.test(html) || /\son[a-z]+="/.test(html) || /\sstyle="/.test(html)) p.push('index.html: inline script, event handler or style attribute');
  return p;
}

export function checkOutput(dist: string): string[] {
  const { files, problems } = walk(dist);
  const has = new Set(files);
  const exists = (rel: string, from: string) => { if (!has.has(rel)) problems.push(`${from}: references ${rel}, which does not exist`); };
  const base = (u: string) => (u.startsWith(BASE) ? u.slice(BASE.length) : u);

  if (!has.has('index.html')) return [...problems, 'index.html is missing'];
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  problems.push(...checkHead(html));

  // Referenced files: scripts, stylesheets, icons and the two start-up data files.
  const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]!).filter((u) => u.startsWith(BASE));
  for (const u of assets) exists(base(u), 'index.html');
  const catalogName = attr(html, /<meta name="catalog-file" content="([^"]*)"/);
  const indexName = attr(html, /<meta name="index-file" content="([^"]*)"/);
  if (!catalogName || !indexName) problems.push('index.html: start-up data file names are missing');
  else { exists(catalogName, 'index.html'); exists(indexName, 'index.html'); }

  // JSON files re-parse; the catalogue's document files exist; the index loads and answers a sample query.
  for (const f of files.filter((x) => x.endsWith('.json'))) {
    try { JSON.parse(readFileSync(join(dist, f), 'utf8')); } catch { problems.push(`${f}: invalid JSON`); }
  }
  if (catalogName && indexName && has.has(catalogName) && has.has(indexName)) {
    const catText = readFileSync(join(dist, catalogName), 'utf8');
    const idxText = readFileSync(join(dist, indexName), 'utf8');
    if (Buffer.byteLength(catText) + Buffer.byteLength(idxText) > 10 * KB * KB) problems.push('data size: catalog plus search index exceeds 10 MB');
    if (gz(catText) + gz(idxText) > 800 * KB) problems.push('data size: compressed catalog plus search index exceeds 800 KB');
    try {
      const catalog = JSON.parse(catText) as { plugins?: { name: string; docsFile?: string }[] };
      for (const pl of catalog.plugins ?? []) if (pl.docsFile) exists(pl.docsFile, catalogName);
      const ms = MiniSearch.loadJSON(idxText, MINISEARCH_OPTIONS);
      const first = catalog.plugins?.[0];
      if (first && ms.search(first.name).length === 0) problems.push(`${indexName}: a sample query for "${first.name}" returned no result`);
    } catch (e) { problems.push(`${indexName}: the index cannot be loaded (${(e as Error).message})`); }
  }

  // Page weight: compressed home HTML, CSS and JS.
  const weight = ['index.html', ...assets.map(base).filter((a) => /\.(js|css)$/.test(a) && has.has(a))].reduce((n, f) => n + gz(readFileSync(join(dist, f))), 0);
  if (weight > 300 * KB) problems.push(`page weight: compressed HTML, CSS and JS are ${(weight / KB).toFixed(0)} KB, the limit is 300 KB`);

  // No third-party origin in code or markup. Data files hold plugin-authored links that are never fetched.
  for (const f of files.filter((x) => TEXT.test(x))) {
    for (const m of readFileSync(join(dist, f), 'utf8').matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
      if (!ALLOWED_HOSTS.has(m[1]!.toLowerCase())) problems.push(`${f}: third-party origin ${m[1]}`);
    }
  }

  // robots.txt and sitemap.xml name only the site root.
  const root = `${SITE_ORIGIN}${BASE}`;
  const sitemap = has.has('sitemap.xml') ? readFileSync(join(dist, 'sitemap.xml'), 'utf8') : '';
  const locs = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  if (locs.length !== 1 || locs[0] !== root) problems.push('sitemap.xml: must list only the site root');
  if (!has.has('robots.txt')) problems.push('robots.txt is missing');
  return [...new Set(problems)];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = checkOutput(fileURLToPath(new URL('../dist/', import.meta.url)));
  if (problems.length) { console.error(`output check failed:\n${problems.map((p) => `  - ${p}`).join('\n')}`); process.exit(1); }
  console.log('output check passed');
}
