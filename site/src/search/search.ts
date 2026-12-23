import MiniSearch from 'minisearch';
import { terms } from '../shared/analyze.ts';
import { BOOST, CUTOFF, MAX_QUERY, MINISEARCH_OPTIONS, WEIGHTS } from '../shared/search-options.ts';
import { TYPE_ORDER, type Entry } from './entries.ts';

export const loadIndex = (json: string): MiniSearch => MiniSearch.loadJSON(json, MINISEARCH_OPTIONS);

export const truncateQuery = (q: string): string => Array.from(q).slice(0, MAX_QUERY).join('');

/** Edits allowed by term length: 1 to 3 none, 4 to 7 one, 8 or more two (search-cards/AC-6). */
const fuzzy = (term: string): number | false => (term.length < 4 ? false : term.length < 8 ? 1 : 2);
const swapped = (w: string): string[] => {
  const out = new Set<string>();
  for (let i = 0; i + 1 < w.length; i++) if (w[i] !== w[i + 1]) out.add(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2));
  return [...out];
};
const verbatim = (s: string): string[] => [s];
const same = (t: string): string => t;

/** Ranked ids for a query, or null when the query has no terms after analysis (search-cards/AC-9). */
export function search(ms: MiniSearch, query: string, byId: Map<string, Entry>): { id: string; score: number }[] | null {
  const ts = terms(truncateQuery(query), false);
  if (ts.length === 0) return null;
  const last = ts.length - 1;
  const leaves = ts.flatMap((t, i) => {
    const stem = { queries: [t.stem], prefix: false, fuzzy };
    // Levenshtein counts a swap of neighbouring letters as two edits; "reveiw" must still reach "review" with one.
    const swaps = t.stem.length < 4 ? [] : swapped(t.stem).map((v) => ({ queries: [v], prefix: false, fuzzy: false as const, boostTerm: () => WEIGHTS.fuzzy }));
    // Only the last term is a prefix, and only on the unstemmed form (search-cards/AC-7).
    // The unstemmed prefix leaf serves partial words ("revie"). Its exact-form matches are damped so that "reviews",
    // "reviewing" and "reviewed" rank like "review" (search-cards/AC-8).
    const raw = { queries: [t.raw], prefix: true, fuzzy, boostTerm: () => (t.raw === t.stem ? 1 : WEIGHTS.prefix) };
    return i === last ? [raw, stem, ...swaps] : [stem, ...swaps];
  });
  const hits = ms.search({ combineWith: 'OR', queries: leaves }, { boost: BOOST, weights: WEIGHTS, tokenize: verbatim, processTerm: same });
  const top = hits[0]?.score ?? 0;
  const rank = (id: string) => byId.get(id);
  return hits
    .filter((h) => h.score >= top * CUTOFF && byId.has(h.id))
    .sort((a, b) => b.score - a.score
      || TYPE_ORDER.indexOf(rank(a.id)!.type) - TYPE_ORDER.indexOf(rank(b.id)!.type)
      || (rank(a.id)!.name.toLowerCase() < rank(b.id)!.name.toLowerCase() ? -1 : rank(a.id)!.name.toLowerCase() > rank(b.id)!.name.toLowerCase() ? 1 : 0)
      || (a.id < b.id ? -1 : 1))
    .map((h) => ({ id: h.id, score: h.score }));
}
