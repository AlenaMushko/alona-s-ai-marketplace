import { MAX_RENAME_HOPS } from './shared/search-options.ts';

export type Resolution = { kind: 'live'; name: string; from?: string } | { kind: 'removed' } | { kind: 'unknown' };

/** Follows the catalogue's `renames` map only (plugin-detail/AC-14). A loop, a chain over MAX_RENAME_HOPS or a dangling
 *  end is treated as unknown, never redirected (EC-9). */
export function resolvePlugin(name: string, live: (n: string) => boolean, renames: Record<string, string | null>): Resolution {
  if (live(name)) return { kind: 'live', name };
  if (!Object.hasOwn(renames, name)) return { kind: 'unknown' };
  const seen = new Set([name]);
  let cur = name;
  for (let hops = 0; hops < MAX_RENAME_HOPS; hops++) {
    const next = renames[cur];
    if (next === null) return { kind: 'removed' };
    if (next === undefined || seen.has(next)) return { kind: 'unknown' };
    if (live(next)) return { kind: 'live', name: next, from: name };
    seen.add(next);
    cur = next;
  }
  return { kind: 'unknown' };
}
