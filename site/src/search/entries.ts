import type { Catalog, ComponentType } from '../../build/types.ts';

export type EntryType = 'plugin' | ComponentType;
export const TYPE_ORDER: EntryType[] = ['plugin', 'skill', 'agent', 'command', 'hook', 'mcp'];

/** A catalogue document as the search, filters and sort see it. Components use their plugin's dates, keywords and author. */
export type Entry = { id: string; type: EntryType; name: string; plugin: string; keywords: string[]; author?: string; createdAt: string; updatedAt: string };

export function entriesOf(catalog: Catalog): Entry[] {
  const out: Entry[] = [];
  for (const p of catalog.plugins) {
    const base = { plugin: p.name, keywords: [...new Set([...p.keywords, ...p.tags])].sort(), ...(p.author ? { author: p.author.name } : {}), createdAt: p.createdAt, updatedAt: p.updatedAt };
    out.push({ id: p.id, type: 'plugin', name: p.displayName ?? p.name, ...base });
    for (const c of p.components) out.push({ id: c.id, type: c.type, name: c.name, ...base });
  }
  return out;
}
