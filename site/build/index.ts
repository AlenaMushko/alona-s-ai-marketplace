import MiniSearch from 'minisearch';
import { MAX_BODY, MINISEARCH_OPTIONS } from '../src/shared/search-options.ts';
import { plainText } from './markdown-text.ts';
import type { Catalog, Component, Plugin, PluginDocs } from './types.ts';

type Doc = { id: string; name: string; keywords: string; description: string; plugin: string; meta: string; body: string };

const join = (...p: (string | undefined | (string | undefined)[])[]): string => p.flat().filter(Boolean).join(' ');

function pluginDoc(p: Plugin, docs: PluginDocs | undefined): Doc {
  const body = p.docs.map((d) => plainText(docs?.documents[d.id] ?? '')).join('\n').slice(0, MAX_BODY);
  return { id: p.id, name: join(p.name, p.displayName), keywords: join(p.keywords, p.tags, p.category), description: p.description ?? '', plugin: '', meta: join('plugin', p.author?.name), body };
}

function componentDoc(p: Plugin, c: Component, docs: PluginDocs | undefined): Doc {
  const d = c.declared;
  const hook = c.type === 'hook' ? p.declared.hooks.filter((h) => (h.matcher ? `${h.event} ${h.matcher}` : h.event) === c.name) : [];
  const mcp = c.type === 'mcp' ? p.declared.mcpServers.filter((m) => m.name === c.name) : [];
  const meta = join(c.type, d?.tools, d?.disallowedTools, d?.model, hook.flatMap((h) => [h.event, h.matcher, h.command]), mcp.flatMap((m) => [m.transport, m.command, m.host]), p.author?.name);
  const body = c.doc ? plainText(docs?.documents[c.doc.id] ?? '') : '';
  return { id: c.id, name: c.name, keywords: join(p.keywords, p.tags, p.category), description: c.description ?? '', plugin: p.name, meta, body };
}

/** One document per plugin and per component; serialised with JSON.stringify (search-cards/AC-12). */
export function buildSearchIndex(catalog: Catalog, docs: Record<string, PluginDocs>): string {
  const ms = new MiniSearch<Doc>(MINISEARCH_OPTIONS);
  const all: Doc[] = [];
  for (const p of catalog.plugins) {
    all.push(pluginDoc(p, docs[p.name]));
    for (const c of p.components) all.push(componentDoc(p, c, docs[p.name]));
  }
  ms.addAll(all);
  return JSON.stringify(ms);
}
