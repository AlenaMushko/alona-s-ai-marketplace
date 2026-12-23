import { readFileSync, existsSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { BASE, BRAND } from './src/config.ts';
import { t } from './src/i18n.ts';
import { DEFAULT_REPOSITORY, SITE_ORIGIN } from './build/config.ts';

const E2E = process.env.SITE_E2E === '1';
const REPOSITORY = process.env.GITHUB_REPOSITORY ?? DEFAULT_REPOSITORY;
const PUBLIC = E2E ? '.e2e/public' : 'public';

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
const DESCRIPTION = t.page.description;

/** Injects the hashed data file names (written by build/build.ts) and the document head. */
function catalogue(): Plugin {
  return {
    name: 'catalogue-head',
    transformIndexHtml(html, ctx) {
      const startFile = new URL(E2E ? './.e2e/start.json' : './.generated/start.json', import.meta.url);
      const start = existsSync(startFile) ? JSON.parse(readFileSync(startFile, 'utf8')) : { catalog: '', index: '' };
      const build = !ctx.server;
      const tags = [
        ...(build ? [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP } }] : []),
        { tag: 'meta', attrs: { name: 'description', content: DESCRIPTION } },
        { tag: 'meta', attrs: { name: 'repository', content: REPOSITORY } },
        { tag: 'meta', attrs: { name: 'catalog-file', content: start.catalog } },
        { tag: 'meta', attrs: { name: 'index-file', content: start.index } },
        { tag: 'link', attrs: { rel: 'canonical', href: `${SITE_ORIGIN}${BASE}` } },
        { tag: 'meta', attrs: { property: 'og:title', content: BRAND } },
        { tag: 'meta', attrs: { property: 'og:description', content: DESCRIPTION } },
        { tag: 'meta', attrs: { property: 'og:type', content: 'website' } },
        { tag: 'meta', attrs: { property: 'og:url', content: `${SITE_ORIGIN}${BASE}` } },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary' } },
        { tag: 'meta', attrs: { name: 'twitter:title', content: BRAND } },
        { tag: 'meta', attrs: { name: 'twitter:description', content: DESCRIPTION } },
      ];
      return { html: html.replaceAll('%BRAND%', BRAND).replaceAll('%REPOSITORY%', REPOSITORY).replaceAll('%NOSCRIPT%', t.page.noscript).replaceAll('%NOSCRIPT_LINK%', t.page.noscriptLink), tags: tags.map((t) => ({ ...t, injectTo: 'head-prepend' as const })) };
    },
  };
}

export default defineConfig({
  base: BASE,
  plugins: [react(), catalogue()],
  publicDir: PUBLIC,
  build: { target: 'es2022', sourcemap: false, assetsInlineLimit: 0, outDir: E2E ? '.e2e/dist' : 'dist', emptyOutDir: true },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
