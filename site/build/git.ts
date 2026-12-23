import { execFileSync } from 'node:child_process';
import { BuildError } from './util.ts';

// Read-only Git queries only: log, show, rev-parse (data-pipeline/AC-1). No shell, stderr discarded.
const READ_ONLY = new Set(['log', 'show', 'rev-parse']);
export function git(cwd: string, args: string[], input?: string): string {
  if (!READ_ONLY.has(args[0] ?? '')) throw new Error(`git ${args[0]} is not a read-only query`);
  return execFileSync('git', args, { cwd, encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'ignore'], maxBuffer: 256 * 1024 * 1024 });
}

export function assertFullHistory(cwd: string): void {
  let out = '';
  try { out = git(cwd, ['rev-parse', '--is-shallow-repository']).trim(); } catch { /* not a repository */ }
  if (out !== 'false') throw new BuildError('.git', 'full history required (fetch-depth: 0); the checkout is shallow or not a Git repository');
}

/** The file at a commit, or null when the path does not exist there. */
export function showFile(cwd: string, sha: string, path: string): string | null {
  try { return git(cwd, ['show', `${sha}:${path}`]); } catch { return null; }
}
