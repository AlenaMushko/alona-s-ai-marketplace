import type MiniSearch from 'minisearch';
import { BASE } from './config.ts';
import type { Catalog, Plugin } from '../build/types.ts';
import { entriesOf, type Entry } from './search/entries.ts';
import { loadIndex } from './search/search.ts';

export type Loaded = { catalog: Catalog; ms: MiniSearch; entries: Entry[]; byId: Map<string, Entry>; plugins: Map<string, Plugin> };

/** A load failure names the file, so the error state can say what failed (search-cards/EC-4). */
export class LoadError extends Error {
  file: string;
  stale: boolean;
  constructor(file: string, message: string, stale = false) {
    super(message);
    this.file = file;
    this.stale = stale;
  }
}

const meta = (name: string): string => document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') ?? '';
/** owner/name, written into the page head by the build from GITHUB_REPOSITORY. */
export const repositorySlug = (): string => meta('repository');
export const TIMEOUT_MS = 10_000;

async function fetchText(file: string, signal: AbortSignal): Promise<string> {
  let res: Response;
  try { res = await fetch(`${BASE}${file}`, { signal }); } catch { throw new LoadError(file, 'The file could not be reached.'); }
  if (res.status === 404) throw new LoadError(file, 'The file was not found; this page is out of date.', true);
  if (res.status === 429) throw new LoadError(file, 'GitHub Pages is rate limiting requests. Try again in a minute.');
  if (!res.ok) throw new LoadError(file, `The server answered ${res.status}.`);
  return res.text();
}

export function isCatalog(v: unknown): v is Catalog {
  const c = v as Catalog;
  return !!c && typeof c === 'object' && c.schemaVersion === 1 && Array.isArray(c.plugins) && !!c.build && !!c.marketplace && typeof c.marketplace.setupCommand === 'string';
}

export async function load(signal: AbortSignal): Promise<Loaded> {
  const catalogFile = meta('catalog-file'), indexFile = meta('index-file');
  if (!catalogFile || !indexFile) throw new LoadError('index.html', 'The page does not name its data files.', true);
  const [catText, idxText] = await Promise.all([fetchText(catalogFile, signal), fetchText(indexFile, signal)]);
  let catalog: unknown;
  try { catalog = JSON.parse(catText); } catch { throw new LoadError(catalogFile, 'The file is not valid JSON.'); }
  if (!isCatalog(catalog)) throw new LoadError(catalogFile, 'The catalogue has an unsupported format.');
  let ms: MiniSearch;
  try { ms = loadIndex(idxText); } catch { throw new LoadError(indexFile, 'The search index could not be read.'); }
  const entries = entriesOf(catalog);
  return { catalog, ms, entries, byId: new Map(entries.map((e) => [e.id, e])), plugins: new Map(catalog.plugins.map((p) => [p.name, p])) };
}
