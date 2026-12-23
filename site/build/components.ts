import { existsSync, lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { splitFrontmatter, titleOf } from './markdown.ts';
import { t } from '../src/i18n.ts';
import { BuildError, LIMITS, assertReadablePath, clean, guardSecrets, isObject, isTruncated, readJson, readRegular, slug } from './util.ts';
import type { Component, ComponentDeclared, ComponentType, Declared, DocRef } from './types.ts';

type Ctx = { root: string; plugin: string; repository: string; commit: string; warn: (m: string) => void };
type Found = { type: 'skill' | 'agent' | 'command'; rel: string; base: string };
const TYPE_ORDER: ComponentType[] = ['skill', 'agent', 'command', 'hook', 'mcp'];
const UNSUPPORTED_KEYS = ['lspServers', 'outputStyles', 'workflows', 'monitors'];

const unsupported = (where: string, what: string) => new BuildError(where, `unsupported component declaration: ${what}`);

/** `./`-relative paths only; returns paths relative to the plugin directory (EC-5, EC-9). */
function declaredPaths(value: unknown, key: string, where: string): string[] {
  const list = Array.isArray(value) ? value : [value];
  return list.map((v) => {
    if (typeof v !== 'string' || !v.startsWith('./')) throw unsupported(where, `${key} must be ./-relative paths`);
    const rel = v.slice(2).replace(/\/+$/, '');
    if (rel === '' || rel === '.' || rel.split('/').includes('..')) throw unsupported(where, `${key} path "${v}"`);
    assertReadablePath(rel);
    return rel;
  });
}

/** Parenthesis-aware split of a tool list given as a string or a YAML list (EC-21). */
export function splitTools(v: string | string[] | undefined): string[] | undefined {
  if (v === undefined) return undefined;
  if (Array.isArray(v)) return v.map((x) => x.trim()).filter(Boolean);
  const out: string[] = [];
  let cur = '', depth = 0;
  for (const ch of v) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && (ch === ',' || /\s/.test(ch))) { if (cur) out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

const entries = (root: string, rel: string) => {
  try { return readdirSync(join(root, rel), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)); } catch { return []; }
};
const isFile = (root: string, rel: string) => { try { return lstatSync(join(root, rel)).isFile(); } catch { return false; } };

function markdownIn(root: string, base: string, rel: string, type: 'agent' | 'command'): Found[] {
  if (isFile(root, `${base}/${rel}`)) return rel.endsWith('.md') ? [{ type, rel, base: rel.split('/').pop()!.replace(/\.md$/, '') }] : [];
  return entries(root, `${base}/${rel}`).filter((e) => e.isFile() && e.name.endsWith('.md') && !e.name.startsWith('.')).map((e) => ({ type, rel: `${rel}/${e.name}`, base: e.name.replace(/\.md$/, '') }));
}
function skillsIn(root: string, base: string, rel: string): Found[] {
  if (isFile(root, `${base}/${rel}/SKILL.md`)) return [{ type: 'skill', rel: `${rel}/SKILL.md`, base: rel.split('/').pop()! }];
  return entries(root, `${base}/${rel}`).filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules' && isFile(root, `${base}/${rel}/${e.name}/SKILL.md`)).map((e) => ({ type: 'skill' as const, rel: `${rel}/${e.name}/SKILL.md`, base: e.name }));
}

function jsonSource(root: string, base: string, v: unknown, key: string, where: string): Record<string, unknown>[] {
  const list = Array.isArray(v) ? v : [v];
  return list.map((x) => {
    if (isObject(x)) return x;
    if (typeof x === 'string') {
      const [rel] = declaredPaths(x, key, where);
      const data = readJson(root, `${base}/${rel}`);
      if (!isObject(data)) throw unsupported(`${base}/${rel}`, `${key} file is missing or not an object`);
      return data;
    }
    throw unsupported(where, `${key} must be an object or a ./-relative file`);
  });
}

function mcpTransport(cfg: Record<string, unknown>): { transport: 'stdio' | 'http' | 'sse' | 'unknown'; host?: string } {
  if (typeof cfg.url === 'string') {
    try {
      const host = new URL(cfg.url).host;
      const t = String(cfg.type ?? 'http').toLowerCase();
      if (host) return { transport: t === 'sse' ? 'sse' : 'http', host };
    } catch { /* unparsable */ }
    return { transport: 'unknown' };
  }
  return typeof cfg.command === 'string' ? { transport: 'stdio' } : { transport: 'unknown' };
}

export function discoverComponents(ctx: Ctx, pj: Record<string, unknown>) {
  const { root, plugin, warn } = ctx;
  const base = `plugins/${plugin}`;
  const where = `${base}/.claude-plugin/plugin.json`;
  const documents: Record<string, string> = {};
  const components: Component[] = [];
  const origin = new Map<string, string>();
  const declared: Declared = { hooks: [], mcpServers: [], notes: [] };
  const add = (c: Component, path: string) => {
    const prev = origin.get(c.id);
    if (prev) throw new BuildError(path, `duplicate component ${c.id} (also ${prev})`);
    origin.set(c.id, path);
    components.push(c);
  };

  // Markdown components: defaults plus the plugin.json keys.
  const found: Found[] = [
    ...skillsIn(root, base, 'skills'),
    ...markdownIn(root, base, 'agents', 'agent'),
    ...markdownIn(root, base, 'commands', 'command'),
  ];
  if (pj.skills !== undefined) for (const rel of declaredPaths(pj.skills, 'skills', where)) found.push(...skillsIn(root, base, rel));
  if (pj.agents !== undefined) for (const rel of declaredPaths(pj.agents, 'agents', where)) found.push(...markdownIn(root, base, rel, 'agent'));
  if (pj.commands !== undefined) for (const rel of declaredPaths(pj.commands, 'commands', where)) found.push(...markdownIn(root, base, rel, 'command'));
  const seen = new Set<string>();
  for (const f of found) {
    if (seen.has(f.rel)) continue;
    seen.add(f.rel);
    const path = `${base}/${f.rel}`;
    const text = readRegular(root, path, LIMITS.markdown);
    if (text === null) continue;
    const truncated = isTruncated(root, path, LIMITS.markdown);
    const split = splitFrontmatter(text, path, warn);
    if (f.type === 'skill' && !split.frontmatter) warn(`${f.rel}: SKILL.md has no frontmatter; name taken from the directory "${f.base}"`);
    const fm = split.frontmatter ?? {};
    const sl = slug(f.base);
    const body = clean(split.body, LIMITS.markdown, undefined, true);
    guardSecrets(body, path);
    const id = `${f.type}/${sl}`;
    const doc: DocRef = { id, title: titleOf(split, f.base), path: f.rel, sourceUrl: `https://github.com/${ctx.repository}/blob/${ctx.commit}/${path}`, truncated, ...(split.frontmatter ? { frontmatter: split.frontmatter } : {}) };
    documents[id] = body;
    const decl: ComponentDeclared = {};
    const tools = splitTools(f.type === 'agent' ? fm.tools : fm['allowed-tools']);
    if (tools) decl.tools = tools;
    const dis = splitTools(fm.disallowedTools ?? fm['disallowed-tools']);
    if (dis) decl.disallowedTools = dis;
    if (typeof fm.model === 'string') decl.model = fm.model;
    const name = typeof fm.name === 'string' && fm.name ? clean(fm.name, 100, warn) : f.base;
    add({
      id: `${f.type}:${plugin}/${sl}`, type: f.type, plugin, name, slug: sl,
      ...(typeof fm.description === 'string' ? { description: clean(fm.description, 1000, warn) } : {}),
      doc, ...(Object.keys(decl).length ? { declared: decl } : {}),
    }, path);
  }

  // Hooks: one component per event and matcher; the handlers are listed under declared.hooks.
  const hookSources: Record<string, unknown>[] = [];
  const hookFile = readJson(root, `${base}/hooks/hooks.json`);
  if (isObject(hookFile)) hookSources.push(hookFile);
  if (pj.hooks !== undefined) hookSources.push(...jsonSource(root, base, pj.hooks, 'hooks', where));
  const hookKeys = new Map<string, string>();
  for (const src of hookSources) {
    const map = isObject(src.hooks) ? src.hooks : src;
    for (const [event, groups] of Object.entries(map)) {
      if (!Array.isArray(groups)) throw unsupported(`${base}/hooks`, `hook event "${event}" must be a list`);
      for (const g of groups) {
        if (!isObject(g) || !Array.isArray(g.hooks)) throw unsupported(`${base}/hooks`, `hook group for "${event}"`);
        const matcher = typeof g.matcher === 'string' && g.matcher ? clean(g.matcher, 200, warn) : undefined;
        for (const h of g.hooks) {
          if (!isObject(h)) continue;
          declared.hooks.push({
            event: clean(event, 100), ...(matcher ? { matcher } : {}), type: clean(h.type ?? 'command', 50),
            ...(typeof h.command === 'string' ? { command: clean(h.command, 500, warn) } : {}),
            ...(Array.isArray(h.args) ? { args: h.args.map((a) => clean(a, 200, warn)).slice(0, 20) } : {}),
          });
        }
        hookKeys.set(`${event}\u0000${matcher ?? ''}`, matcher ? `${event} ${matcher}` : event);
      }
    }
  }
  declared.hooks.sort((a, b) => `${a.event}\u0000${a.matcher ?? ''}\u0000${a.command ?? ''}`.localeCompare(`${b.event}\u0000${b.matcher ?? ''}\u0000${b.command ?? ''}`));
  for (const name of hookKeys.values()) {
    const sl = slug(name);
    add({ id: `hook:${plugin}/${sl}`, type: 'hook', plugin, name: clean(name, 100), slug: sl }, `${base}/hooks`);
  }

  // MCP servers: command or host and the key names only.
  const mcpSources: Record<string, unknown>[] = [];
  const mcpFile = readJson(root, `${base}/.mcp.json`);
  if (isObject(mcpFile)) mcpSources.push(mcpFile);
  if (pj.mcpServers !== undefined) mcpSources.push(...jsonSource(root, base, pj.mcpServers, 'mcpServers', where));
  for (const src of mcpSources) {
    const map = isObject(src.mcpServers) ? src.mcpServers : src;
    for (const [name, cfg] of Object.entries(map)) {
      if (!isObject(cfg)) throw unsupported(`${base}/.mcp.json`, `MCP server "${name}"`);
      const t = mcpTransport(cfg);
      const sl = slug(name);
      declared.mcpServers.push({
        name: clean(name, 100), transport: t.transport,
        ...(typeof cfg.command === 'string' ? { command: clean(cfg.command, 500, warn) } : {}),
        ...(Array.isArray(cfg.args) ? { args: cfg.args.map((a) => clean(a, 200, warn)).slice(0, 20) } : {}),
        ...(t.host ? { host: t.host } : {}),
        envKeys: isObject(cfg.env) ? Object.keys(cfg.env).sort() : [],
        headerKeys: isObject(cfg.headers) ? Object.keys(cfg.headers).sort() : [],
      });
      add({ id: `mcp:${plugin}/${sl}`, type: 'mcp', plugin, name: clean(name, 100), slug: sl }, `${base}/.mcp.json`);
    }
  }
  declared.mcpServers.sort((a, b) => (a.name < b.name ? -1 : 1));

  // Present but never indexed (EC-14).
  for (const k of UNSUPPORTED_KEYS) if (pj[k] !== undefined) declared.notes.push(t.declared.keyNotIndexed(k));
  for (const d of ['bin', 'monitors', 'output-styles']) if (existsSync(join(root, base, d))) declared.notes.push(t.declared.dirNotIndexed(d));
  declared.notes.sort();

  if (components.length > LIMITS.components) throw new BuildError(base, `${components.length} components, the limit is ${LIMITS.components}`);
  components.sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : a.id < b.id ? -1 : 1));
  return { components, declared, documents };
}
