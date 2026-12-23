import { git, showFile } from './git.ts';
import { isObject } from './util.ts';

export type Dates = { createdAt: string; updatedAt: string };
export type MarketplaceHistory = { date: string; listed: Set<string> }[];

const iso = (d: string): string => new Date(d).toISOString().replace('.000Z', 'Z');
const MARKETPLACE = '.claude-plugin/marketplace.json';

/** `<sha> <committer date>` of first-parent commits that touched the paths, newest first. */
function touching(root: string, paths: string[]): { sha: string; date: string }[] {
  const out = git(root, ['log', '--first-parent', '--format=%H %cI', '--', ...paths]).trim();
  return out ? out.split('\n').map((l) => { const [sha, date] = l.split(' '); return { sha: sha!, date: iso(date!) }; }) : [];
}

const parse = (text: string | null): Record<string, unknown> | null => {
  if (text === null) return null;
  try { const v = JSON.parse(text); return isObject(v) ? v : null; } catch { return null; }
};

/** Which plugin names marketplace.json lists at each commit that touched it, read once per build. */
export function marketplaceHistory(root: string): MarketplaceHistory {
  return touching(root, [MARKETPLACE]).map(({ sha, date }) => {
    const mp = parse(showFile(root, sha, MARKETPLACE));
    const listed = new Set<string>();
    if (mp && Array.isArray(mp.plugins)) for (const e of mp.plugins) if (isObject(e) && typeof e.name === 'string') listed.add(e.name);
    return { date, listed };
  });
}

/** The plugin's own name plus every earlier name whose rename chain ends at it. */
export function renameChain(name: string, renames: Record<string, string | null>): string[] {
  const set = new Set([name]);
  for (let grew = true; grew;) {
    grew = false;
    for (const [from, to] of Object.entries(renames)) if (to !== null && set.has(to) && !set.has(from)) { set.add(from); grew = true; }
  }
  return [name, ...[...set].filter((n) => n !== name).sort()];
}

/**
 * createdAt: oldest commit of the unbroken run in which marketplace.json lists the plugin (or an earlier name).
 * updatedAt: oldest commit of the unbroken run in which plugin.json carries the built version.
 * Both are committer dates on first-parent history, clamped to the build commit (data-pipeline/AC-14, EC-22 to EC-26).
 */
export function pluginDates(root: string, name: string, version: string | undefined, chain: string[], history: MarketplaceHistory, committedAt: string, warn: (m: string) => void): Dates {
  let created: string | undefined;
  for (const h of history) {
    if (!chain.some((n) => h.listed.has(n))) break;
    created = h.date;
  }
  if (created === undefined) {
    warn(`no commit in the history lists "${name}"; the build commit date is used`);
    created = committedAt;
  }
  let updated: string | undefined;
  if (version !== undefined) {
    const paths = chain.map((n) => `plugins/${n}/.claude-plugin/plugin.json`);
    for (const { sha, date } of touching(root, paths)) {
      let v: unknown;
      for (const p of paths) { const m = parse(showFile(root, sha, p)); if (m) { v = m.version; break; } }
      if (v !== version) break;
      updated = date;
    }
    if (updated === undefined) warn(`no commit in the history carries version ${version} of "${name}"; the build commit date is used`);
  }
  const clamp = (d: string, what: string) => {
    if (d > committedAt) { warn(`${what} ${d} is after the build commit and was clamped`); return committedAt; }
    return d;
  };
  const createdAt = clamp(created, 'createdAt');
  let updatedAt = clamp(updated ?? committedAt, 'updatedAt');
  if (updatedAt < createdAt) updatedAt = createdAt;
  return { createdAt, updatedAt };
}
