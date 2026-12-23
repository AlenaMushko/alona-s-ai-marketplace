import { readFileSync, existsSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { BASE, BRAND, SITE_ORIGIN } from './src/config.ts';

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
const DESCRIPTION = `${BRAND}: browse and search Claude Code plugins, skills, agents, commands, hooks and MCP servers, and copy the install command.`;

/** Injects the hashed data file names (written by build/build.ts) and the document head. */
function catalogue(): Plugin {
  return {
    name: 'catalogue-head',
    transformIndexHtml(html, ctx) {
      const startFile = new URL('./public/data/start.json', import.meta.url);
      const start = existsSync(startFile) ? JSON.parse(readFileSync(startFile, 'utf8')) : { catalog: '', index: '' };
      const build = !ctx.server;
      const tags = [
        ...(build ? [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP } }] : []),
        { tag: 'meta', attrs: { name: 'description', content: DESCRIPTION } },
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
      return { html: html.replace('%BRAND%', BRAND), tags: tags.map((t) => ({ ...t, injectTo: 'head-prepend' as const })) };
    },
  };
}

export default defineConfig({
  base: BASE,
  plugins: [react(), catalogue()],
  build: { target: 'es2022', sourcemap: false, assetsInlineLimit: 0, outDir: 'dist', emptyOutDir: true },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
