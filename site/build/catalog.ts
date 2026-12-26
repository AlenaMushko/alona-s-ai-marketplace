import { existsSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { git, assertFullHistory } from './git.ts';
import { BuildError, LIMITS, assertNoLinks, clean, guardSecrets, isName, isObject, isTruncated, readJson, readRegular, sha8 } from './util.ts';
import { splitFrontmatter, titleOf } from './markdown.ts';
import { marketplaceHistory, pluginDates, renameChain } from './dates.ts';
import { discoverComponents } from './components.ts';
import { detectLicense } from './license.ts';
import type { Catalog, DocRef, Plugin, PluginDocs } from './types.ts';

export const MAX_RENAME_HOPS = 8;
const REPOSITORY = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;

export type BuildOptions = { repository: string; ref: string };
export type BuildResult = { catalog: Catalog; docs: Record<string, PluginDocs>; warnings: string[] };

const https = (v: unknown, warn: (m: string) => void, what: string): string | undefined => {
  if (v === undefined || v === null || v === '') return undefined;
  try {
    const u = new URL(String(v));
    if (u.protocol === 'https:') return clean(u.href, 500);
  } catch { /* fall through */ }
  warn(`${what} is not an https URL and was dropped`);
  return undefined;
};

// Names and emails never leave the build as author text (data-pipeline/AC-9).
const person = (v: unknown, warn: (m: string) => void, what: string): { name: string; url?: string } | undefined => {
  const src = typeof v === 'string' ? { name: v } : isObject(v) ? v : undefined;
  if (!src) return undefined;
  const name = clean(String(src.name ?? '').replace(/<[^>]*>/g, '').replace(/\S+@\S+\.\S+/g, ''), 100, warn).trim();
  if (!name) return undefined;
  const url = https(src.url, warn, `${what} url`);
  return url ? { name, url } : { name };
};

const strings = (v: unknown, max: number, warn: (m: string) => void): string[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string').map((x) => clean(x, max, warn)).filter(Boolean).slice(0, 50) : [];

function validateRenames(raw: unknown, live: Set<string>): Record<string, string | null> {
  if (raw === undefined) return {};
  if (!isObject(raw)) throw new BuildError('.claude-plugin/marketplace.json', 'renames must be an object');
  const renames: Record<string, string | null> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!isName(k) || !(v === null || isName(v))) throw new BuildError('.claude-plugin/marketplace.json', `renames: invalid name "${k}"`);
    renames[k] = v;
  }
  for (const k of Object.keys(renames)) {
    if (live.has(k)) throw new BuildError('.claude-plugin/marketplace.json', `rename "${k}" starts at a live plugin`);
    const seen = new Set([k]);
    let cur = k, hops = 0;
    for (;;) {
      const next = renames[cur];
      if (next === null) break;
      if (next === undefined) throw new BuildError('.claude-plugin/marketplace.json', `rename chain from "${k}" does not end in a live plugin or null`);
      if (++hops > MAX_RENAME_HOPS) throw new BuildError('.claude-plugin/marketplace.json', `rename chain from "${k}" has more than ${MAX_RENAME_HOPS} hops`);
      if (seen.has(next)) throw new BuildError('.claude-plugin/marketplace.json', `rename chain from "${k}" is a loop`);
      if (live.has(next)) break;
      seen.add(next);
      cur = next;
    }
  }
  return Object.fromEntries(Object.entries(renames).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** The stable channel: a second catalogue whose plugins are pinned to release tags. Optional; a malformed one fails the build. */
const STABLE = 'channels/stable.json';
function readStable(root: string): { name: string; versions: Map<string, string> } | undefined {
  const raw = readJson(root, STABLE);
  if (raw === null) return undefined;
  if (!isObject(raw) || !isName(raw.name)) throw new BuildError(STABLE, 'invalid marketplace name');
  const versions = new Map<string, string>();
  for (const e of Array.isArray(raw.plugins) ? raw.plugins : []) {
    const ref = isObject(e) && isObject(e.source) ? String(e.source.ref) : '';
    const version = /--v(\d+\.\d+\.\d+)$/.exec(ref)?.[1];
    if (!isObject(e) || !isName(e.name) || !version || ref !== `${e.name}--v${version}`) throw new BuildError(STABLE, `ref "${ref}" is not a release tag of its plugin`);
    versions.set(e.name, version);
  }
  return { name: raw.name, versions };
}

/** README, CHANGELOG and docs/** of one plugin (allowlist, EC-10, EC-15). */
function collectDocs(root: string, plugin: string, repository: string, commit: string, warn: (m: string) => void) {
  const base = `plugins/${plugin}`;
  const refs: DocRef[] = [];
  const documents: Record<string, string> = {};
  const add = (id: string, rel: string) => {
    const path = `${base}/${rel}`;
    const text = readRegular(root, path, LIMITS.markdown);
    if (text === null) return false;
    const truncated = isTruncated(root, path, LIMITS.markdown);
    if (truncated) warn(`${path} truncated at 256 KiB`);
    const split = splitFrontmatter(text, path, warn);
    const clean_ = clean(split.body, LIMITS.markdown, undefined, true);
    guardSecrets(clean_, path);
    const ref: DocRef = { id, title: titleOf(split, rel.split('/').pop()!.replace(/\.md$/, '')), path: rel, sourceUrl: `https://github.com/${repository}/blob/${commit}/${path}`, truncated };
    if (split.frontmatter) ref.frontmatter = split.frontmatter;
    refs.push(ref);
    documents[id] = clean_;
    return true;
  };
  const hasReadme = add('readme', 'README.md');
  add('changelog', 'CHANGELOG.md');
  const files: string[] = [];
  const walk = (rel: string, depth: number) => {
    let entries;
    try { entries = readdirSync(join(root, base, rel), { withFileTypes: true }); } catch { return; }
    for (const e of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const next = `${rel}/${e.name}`;
      if (e.isDirectory()) { if (depth < 3) walk(next, depth + 1); }
      else if (e.isFile() && e.name.endsWith('.md')) files.push(next);
    }
  };
  if (existsSync(join(root, base, 'docs'))) walk('docs', 1);
  if (files.length > LIMITS.docs) throw new BuildError(`${base}/docs`, `${files.length} docs files, the limit is ${LIMITS.docs}`);
  for (const f of files) add(f, f);
  return { refs, documents, hasReadme };
}

export function buildCatalog(root: string, opts: BuildOptions): BuildResult {
  if (!REPOSITORY.test(opts.repository)) throw new BuildError('GITHUB_REPOSITORY', `"${opts.repository}" is not owner/name`);
  assertFullHistory(root);
  const warnings: string[] = [];
  const commit = git(root, ['rev-parse', 'HEAD']).trim();
  const committedAt = new Date(git(root, ['log', '-1', '--format=%cI', 'HEAD']).trim()).toISOString().replace('.000Z', 'Z');
  const mp = readJson(root, '.claude-plugin/marketplace.json');
  if (!isObject(mp)) throw new BuildError('.claude-plugin/marketplace.json', 'missing or not an object');
  if (!isName(mp.name)) throw new BuildError('.claude-plugin/marketplace.json', 'invalid marketplace name');
  const entries = Array.isArray(mp.plugins) ? mp.plugins : [];
  if (entries.length > LIMITS.plugins) throw new BuildError('.claude-plugin/marketplace.json', `${entries.length} plugins, the limit is ${LIMITS.plugins}`);

  const names = new Set<string>();
  for (const e of entries) {
    if (!isObject(e) || !isName(e.name)) throw new BuildError('.claude-plugin/marketplace.json', `invalid plugin name ${isObject(e) ? JSON.stringify(e.name) : ''}`);
    if (names.has(e.name)) throw new BuildError('.claude-plugin/marketplace.json', `duplicate plugin "${e.name}"`);
    names.add(e.name);
  }
  const renames = validateRenames(mp.renames, names);
  const marketplaceName = mp.name;
  const owner = person(mp.owner, (m) => warnings.push(`marketplace owner: ${m}`), 'owner') ?? { name: 'Unknown' };

  const stable = readStable(root);
  const history = marketplaceHistory(root);
  const plugins: Plugin[] = [];
  const docsOut: Record<string, PluginDocs> = {};
  const sorted = [...entries].sort((a, b) => ((a as { name: string }).name < (b as { name: string }).name ? -1 : 1));
  for (const e of sorted as Record<string, unknown>[]) {
    const name = e.name as string;
    const base = `plugins/${name}`;
    const pw: string[] = [];
    const warn = (m: string) => { pw.push(m); warnings.push(`${name}: ${m}`); };
    if (e.source !== `./plugins/${name}`) throw new BuildError('.claude-plugin/marketplace.json', `plugin "${name}" source must be ./plugins/${name}`);
    if (!existsSync(join(root, base)) || !lstatSync(join(root, base)).isDirectory()) throw new BuildError(base, 'plugin directory is missing');
    assertNoLinks(root, base);
    const pj = readJson(root, `${base}/.claude-plugin/plugin.json`);
    if (!isObject(pj)) throw new BuildError(`${base}/.claude-plugin/plugin.json`, 'missing or not an object');
    if (pj.name !== name) throw new BuildError(`${base}/.claude-plugin/plugin.json`, `name "${String(pj.name)}" differs from the entry "${name}" (name mismatch)`);

    // plugin.json is authoritative; the entry is the fallback and supplies category, tags and displayName.
    const field = (k: string): unknown => {
      if (pj[k] !== undefined && e[k] !== undefined && JSON.stringify(pj[k]) !== JSON.stringify(e[k])) warn(`${k} differs between plugin.json and the marketplace entry; plugin.json used`);
      return pj[k] ?? e[k];
    };
    const description = field('description');
    const version = field('version');
    const repoField = field('repository');
    const depsRaw = field('dependencies');
    if (description === undefined) warn('no description');
    if (version === undefined) warn('no version');
    const dependencies = (Array.isArray(depsRaw) ? depsRaw : []).flatMap((d): { name: string; version?: string }[] => {
      if (typeof d === 'string') return [{ name: clean(d, 100) }];
      if (isObject(d) && typeof d.name === 'string') return [typeof d.version === 'string' ? { name: clean(d.name, 100), version: clean(d.version, 100) } : { name: clean(d.name, 100) }];
      return [];
    });
    const docs = collectDocs(root, name, opts.repository, commit, warn);
    const found = discoverComponents({ root, plugin: name, repository: opts.repository, commit, warn }, pj);
    const { components, declared } = found;
    Object.assign(docs.documents, found.documents);
    const dates = pluginDates(root, name, typeof version === 'string' ? version : undefined, renameChain(name, renames), history, committedAt, warn);
    const stableVersion = stable?.versions.get(name);
    const docsJson: PluginDocs = { schemaVersion: 1, plugin: name, documents: docs.documents };
    docsOut[name] = docsJson;
    const plugin: Plugin = {
      id: `plugin:${name}`, name,
      ...(typeof e.displayName === 'string' ? { displayName: clean(e.displayName, 100, warn) } : {}),
      ...(description !== undefined ? { description: clean(description, 1000, warn) } : {}),
      ...(version !== undefined ? { version: clean(version, 100, warn) } : {}),
      ...dates,
      ...(() => { const a = person(field('author'), warn, 'author'); return a ? { author: a } : {}; })(),
      ...(typeof field('license') === 'string' ? { license: clean(field('license'), 100, warn) } : {}),
      ...(() => { const h = https(field('homepage'), warn, 'homepage'); return h ? { homepage: h } : {}; })(),
      ...(() => { const r = https(typeof repoField === 'string' ? repoField : isObject(repoField) ? repoField.url : undefined, warn, 'repository'); return r ? { repository: r } : {}; })(),
      keywords: strings(field('keywords'), 100, warn),
      ...(typeof e.category === 'string' ? { category: clean(e.category, 100, warn) } : {}),
      tags: strings(e.tags, 100, warn),
      dependencies,
      install: { command: `/plugin install ${name}@${marketplaceName}` },
      ...(stable && stableVersion ? {
        stable: {
          version: stableVersion,
          commands: stableVersion === version ? [] : [
            `claude plugin uninstall ${name}@${marketplaceName}`,
            'claude plugin prune',
            `claude plugin marketplace add https://raw.githubusercontent.com/${opts.repository}/main/${STABLE}`,
            `claude plugin install ${name}@${stable.name}`,
            'claude plugin list',
          ],
        },
      } : {}),
      source: { path: base, url: `https://github.com/${opts.repository}/tree/${commit}/${base}` },
      components,
      docs: docs.refs,
      docsFile: `data/docs/${name}.${sha8(JSON.stringify(docsJson))}.json`,
      declared, hasReadme: docs.hasReadme, warnings: pw,
    };
    guardSecrets(JSON.stringify(plugin), base);
    plugins.push(plugin);
  }

  const license = detectLicense(root);
  const catalog: Catalog = {
    schemaVersion: 1,
    build: { commit, committedAt, repository: opts.repository, ref: opts.ref },
    marketplace: {
      name: marketplaceName,
      ...(typeof mp.description === 'string' ? { description: clean(mp.description, 1000) } : {}),
      owner,
      setupCommand: `/plugin marketplace add ${opts.repository}`,
      ...(license ? { license } : {}),
    },
    renames, plugins,
  };
  return { catalog, docs: docsOut, warnings };
}
