import type { Options } from 'minisearch';
import { indexTokens } from './analyze.ts';

// One options module for the build and the app. No storeFields: display data comes from catalog.json by ID.
export const MAX_RENAME_HOPS = 8;
export const FIELDS = ['name', 'keywords', 'description', 'plugin', 'meta', 'body'] as const;
export const BOOST = { name: 5, keywords: 3, description: 2.5, plugin: 1.5, meta: 1, body: 1 } as const;
export const MAX_BODY = 20000;
export const MAX_QUERY = 200;
export const CUTOFF = 0.15;
export const WEIGHTS = { prefix: 0.35, fuzzy: 0.2 } as const;

export const MINISEARCH_OPTIONS: Options = {
  idField: 'id',
  fields: [...FIELDS],
  tokenize: indexTokens,
  processTerm: (t) => t,
};
