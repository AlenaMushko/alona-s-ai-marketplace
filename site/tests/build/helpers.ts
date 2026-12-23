import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export type Repo = ReturnType<typeof makeRepo>;

/** A generated Git repository with controllable committer dates. */
export function makeRepo() {
  const root = mkdtempSync(join(tmpdir(), 'site-fixture-'));
  const run = (args: string[], date?: string) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.invalid', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.invalid', ...(date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {}) } });
  run(['init', '-q', '-b', 'main']);
  run(['config', 'commit.gpgsign', 'false']);
  const api = {
    root,
    run,
    write(rel: string, text: string | Buffer) { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); return api; },
    json(rel: string, value: unknown) { return api.write(rel, JSON.stringify(value, null, 2)); },
    link(rel: string, target: string) { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); symlinkSync(target, p); return api; },
    remove(rel: string) { rmSync(join(root, rel), { recursive: true, force: true }); return api; },
    commit(date: string, message = 'c') { run(['add', '-A']); run(['commit', '-q', '--allow-empty', '-m', message], date); return run(['rev-parse', 'HEAD']).trim(); },
    cleanup() { rmSync(root, { recursive: true, force: true }); },
  };
  return api;
}

export const mkt = (plugins: unknown[], extra: Record<string, unknown> = {}) => ({ name: 'mkt', description: 'Test marketplace', owner: { name: 'Owner', email: 'owner@example.invalid' }, plugins, ...extra });
export const entry = (name: string, extra: Record<string, unknown> = {}) => ({ name, source: `./plugins/${name}`, description: `${name} plugin`, ...extra });

/** A plugin with one skill, ready for `commit`. */
export function addPlugin(repo: Repo, name: string, version = '1.0.0', manifest: Record<string, unknown> = {}) {
  repo.json(`plugins/${name}/.claude-plugin/plugin.json`, { name, version, description: `${name} plugin`, author: { name: 'Alice' }, ...manifest });
  repo.write(`plugins/${name}/skills/hello/SKILL.md`, '---\nname: hello\ndescription: Says hello\n---\n# Hello\nSay hello.\n');
  return repo;
}
