// Generates the catalogue, the search index and the document files into public/data/ from the repository
// manifests. Run by `npm run build` and `npm run dev`. Nothing is written outside site/ (ci-deploy/AC-14).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { git } from './git.ts';
import { buildCatalog } from './catalog.ts';
import { buildSearchIndex } from './index.ts';
import { writeData } from './write.ts';
import { BuildError } from './util.ts';
import { DEFAULT_REPOSITORY } from './config.ts';

const root = process.env.SITE_ROOT ?? fileURLToPath(new URL('../../', import.meta.url));

try {
  const repository = process.env.GITHUB_REPOSITORY ?? DEFAULT_REPOSITORY;
  const ref = process.env.GITHUB_REF_NAME ?? git(root, ['rev-parse', '--abbrev-ref', 'HEAD']).trim();
  const result = buildCatalog(root, { repository, ref });
  const startFile = process.env.SITE_START_FILE ?? fileURLToPath(new URL('../.generated/start.json', import.meta.url));
  const names = writeData(process.env.SITE_DATA_DIR ?? fileURLToPath(new URL('../public/data/', import.meta.url)), result, buildSearchIndex(result.catalog, result.docs));
  mkdirSync(dirname(startFile), { recursive: true });
  writeFileSync(startFile, JSON.stringify(names));
  for (const w of result.warnings) console.warn(`warning: ${w}`);
  console.log(`catalogue: ${result.catalog.plugins.length} plugin(s), ${result.catalog.plugins.reduce((n, p) => n + p.components.length, 0)} component(s) -> ${names.catalog}`);
} catch (e) {
  console.error(e instanceof BuildError ? `build failed: ${e.message}` : e);
  process.exit(1);
}
