import { TYPE_ORDER, type Entry, type EntryType } from './entries.ts';

export type TypeChoice = 'all' | EntryType;
/** `type: null` means the visitor has not chosen one (search-cards/AC-21). */
export type Filters = { type: TypeChoice | null; keywords: string[]; authors: string[] };

export const INITIAL: Filters = { type: null, keywords: [], authors: [] };
export const isInitial = (f: Filters): boolean => f.type === null && f.keywords.length === 0 && f.authors.length === 0;
export const activeCount = (f: Filters): number => (f.type === null ? 0 : 1) + f.keywords.length + f.authors.length;
/** Browsing lists plugins; searching covers every type; an explicit choice always wins. */
export const effectiveType = (f: Filters, searching: boolean): TypeChoice => f.type ?? (searching ? 'all' : 'plugin');

const typeOk = (e: Entry, f: Filters, searching: boolean) => { const t = effectiveType(f, searching); return t === 'all' || e.type === t; };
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
