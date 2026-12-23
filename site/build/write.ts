import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sha8 } from './util.ts';
import type { BuildResult } from './catalog.ts';

export type StartNames = { catalog: string; index: string };

/** Writes catalog, search index and per-plugin documents with content-hashed names, replacing any earlier output.
 *  The two start-up names are returned for index.html; no manifest file is published (data-pipeline/AC-12). */
export function writeData(dir: string, result: BuildResult, searchIndex: string): StartNames {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'docs'), { recursive: true });
  for (const p of result.catalog.plugins) {
    // docsFile was hashed from the same JSON text by the catalogue step
    writeFileSync(join(dir, p.docsFile.replace(/^data\//, '')), JSON.stringify(result.docs[p.name]));
  }
  const catalogText = JSON.stringify(result.catalog);
  const catalog = `data/catalog.${sha8(catalogText)}.json`;
  const index = `data/search-index.${sha8(searchIndex)}.json`;
  writeFileSync(join(dir, catalog.replace(/^data\//, '')), catalogText);
  writeFileSync(join(dir, index.replace(/^data\//, '')), searchIndex);
  return { catalog, index };
}
