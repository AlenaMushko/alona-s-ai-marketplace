# Alona’s AI Marketplace: website

A static site (React, TypeScript, Vite, plain CSS) that lists the plugins in this repository. Everything lives in `site/`; the marketplace manifests and `plugins/` are only read. Specification: `specs/marketplace-website/` (`spec.md`, `design.md`, `plan.md`).

The catalogue is generated at build time from `.claude-plugin/marketplace.json`, each `plugin.json` and the allowlisted plugin files, so only real plugins appear. An empty marketplace shows an honest empty state. A plugin whose version is the one in `channels/stable.json` shows “Stable x”. When its latest release is another one, its card and page show “Latest x · Stable y” and the page lists the commands that return to the stable version. Dates come from Git history, so the checkout must be complete (`git fetch --unshallow` if needed).

UI text, accessibility labels included, lives in one typed file, `src/i18n.ts`. Components hold no text of their own (`tests/build/i18n.test.ts` checks this). Catalogue content comes from the plugins and is never put there.

## Commands (Node 22.18 or later)

Run these in `site/`.

| Command | What it does |
| :- | :- |
| `npm ci` | Install the locked dependencies (scripts are disabled by `.npmrc`) |
| `npm run dev` | Generate the catalogue, then start Vite with hot reload at `http://127.0.0.1:5173/alona-s-ai-marketplace/`. Re-run it after changing a manifest or plugin file |
| `npm run build` | Generate the catalogue, type-check, build into `dist/`, and run the output check |
| `npm run preview` | Serve `dist/` at `http://127.0.0.1:4173/alona-s-ai-marketplace/`, the same base path as GitHub Pages |
| `npm test` | Unit and build tests (Vitest) |
| `npm run test:e2e` | Build against a generated fixture catalogue and run the Playwright and axe tests (first time: `npx playwright install chromium`) |
| `npm run typecheck` | TypeScript only |

Data goes to `public/data/` and `.generated/` (both ignored); `dist/` is ignored. Set `GITHUB_REPOSITORY=owner/name` to build commands for a fork.

## This stack with GitHub Actions and Pages

- **Advantages:** no server or credentials; the same files drive the marketplace and the site; each push rebuilds the catalogue; hashed data files avoid stale caches; the CSP can forbid inline script and any third-party origin; GitHub Pages is free and serves static files.
- **Disadvantages:** hash routes (`#/plugin/<name>`) are not separately indexable and cannot return a real 404; Pages has no SPA fallback or custom headers (the CSP is a meta tag, and `frame-ancestors` cannot be set); the full Git history must be checked out for dates; the build, tests and a Chromium download make the CI job slower than a plain deploy.
