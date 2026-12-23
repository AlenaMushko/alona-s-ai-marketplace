import { TYPE_ORDER, type Entry, type EntryType } from './entries.ts';

export type TypeChoice = 'all' | EntryType;
/** `types` is the visitor's explicit selection: null means no choice yet (browsing lists plugins, searching covers every
 *  type); an empty list means every filter was cleared, so every type is eligible (search-cards/AC-21). */
export type Filters = { types: EntryType[] | null; keywords: string[]; authors: string[] };

export const INITIAL: Filters = { types: null, keywords: [], authors: [] };
export const CLEARED: Filters = { types: [], keywords: [], authors: [] };
/** Clear all is unavailable once everything is already cleared. */
export const isCleared = (f: Filters): boolean => f.types?.length === 0 && f.keywords.length === 0 && f.authors.length === 0;
/** Filters the visitor has actually selected. */
export const filtersActive = (f: Filters): boolean => (f.types?.length ?? 0) > 0 || f.keywords.length > 0 || f.authors.length > 0;
export const activeCount = (f: Filters): number => (f.types?.length ?? 0) + f.keywords.length + f.authors.length;
/** The types the panel shows as checked; an empty selection makes every type eligible. */
export const effectiveTypes = (f: Filters, searching: boolean): EntryType[] => (f.types === null ? (searching ? TYPE_ORDER : ['plugin']) : f.types.length === 0 ? TYPE_ORDER : f.types);
/** The boxes shown as checked: an empty selection shows none, though every type is eligible. */
export const checkedTypes = (f: Filters, searching: boolean): EntryType[] => (f.types === null ? effectiveTypes(f, searching) : f.types);
/** Toggle one type (or All) starting from the boxes shown as checked. Unchecking the last one clears the selection. */
export function toggleType(f: Filters, searching: boolean, t: TypeChoice): Filters {
  const now = checkedTypes(f, searching);
  const next = t === 'all'
    ? (now.length === TYPE_ORDER.length ? [] : TYPE_ORDER)
    : now.includes(t) ? now.filter((x) => x !== t) : TYPE_ORDER.filter((x) => now.includes(x) || x === t);
  return { ...f, types: next };
}

const typeOk = (e: Entry, f: Filters, searching: boolean) => effectiveTypes(f, searching).includes(e.type);
const kwOk = (e: Entry, f: Filters) => f.keywords.length === 0 || f.keywords.some((k) => e.keywords.includes(k));
const auOk = (e: Entry, f: Filters) => f.authors.length === 0 || (e.author !== undefined && f.authors.includes(e.author));

export const filterEntries = (entries: Entry[], f: Filters, searching: boolean): Entry[] => entries.filter((e) => typeOk(e, f, searching) && kwOk(e, f) && auOk(e, f));

export type Facets = { types: Record<TypeChoice, number>; keywords: [string, number][]; authors: [string, number][] };

/** Each group is counted with the other groups applied; Type counts cover every document of the base set. */
export function facets(base: Entry[], f: Filters, searching: boolean): Facets {
  const types = Object.fromEntries(['all', ...TYPE_ORDER].map((t) => [t, 0])) as Record<TypeChoice, number>;
  const kw = new Map<string, number>(), au = new Map<string, number>();
  for (const e of base) {
    if (kwOk(e, f) && auOk(e, f)) { types.all++; types[e.type]++; }
    if (typeOk(e, f, searching) && auOk(e, f)) for (const k of e.keywords) kw.set(k, (kw.get(k) ?? 0) + 1);
    if (typeOk(e, f, searching) && kwOk(e, f) && e.author) au.set(e.author, (au.get(e.author) ?? 0) + 1);
  }
  // keep selected options visible even when their count is zero
  for (const k of f.keywords) if (!kw.has(k)) kw.set(k, 0);
  for (const a of f.authors) if (!au.has(a)) au.set(a, 0);
  const list = (m: Map<string, number>): [string, number][] => [...m].sort((a, b) => (a[0].toLowerCase() < b[0].toLowerCase() ? -1 : 1));
  return { types, keywords: list(kw), authors: list(au) };
}
