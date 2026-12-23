import { TYPE_ORDER, type Entry } from './entries.ts';

export type SortKey = 'relevance' | 'newest' | 'updated' | 'name-asc' | 'name-desc';
export const SORTS: { key: SortKey; label: string }[] = [
  { key: 'relevance', label: 'Relevance' }, { key: 'newest', label: 'Newest' }, { key: 'updated', label: 'Recently updated' },
  { key: 'name-asc', label: 'Name A–Z' }, { key: 'name-desc', label: 'Name Z–A' },
];
export const defaultSort = (searching: boolean): SortKey => (searching ? 'relevance' : 'newest');

const lower = (s: string) => s.toLowerCase();
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Relevance keeps the given (already ranked) order. Ties break by type, name, then id. */
export function sortEntries(entries: Entry[], key: SortKey): Entry[] {
  if (key === 'relevance') return entries;
  const tie = (a: Entry, b: Entry) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || cmp(lower(a.name), lower(b.name)) || cmp(a.id, b.id);
  const by: Record<Exclude<SortKey, 'relevance'>, (a: Entry, b: Entry) => number> = {
    newest: (a, b) => cmp(b.createdAt, a.createdAt) || tie(a, b),
    updated: (a, b) => cmp(b.updatedAt, a.updatedAt) || tie(a, b),
    'name-asc': (a, b) => cmp(lower(a.name), lower(b.name)) || tie(a, b),
    'name-desc': (a, b) => cmp(lower(b.name), lower(a.name)) || tie(a, b),
  };
  return [...entries].sort(by[key]);
}
