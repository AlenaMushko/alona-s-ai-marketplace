#!/usr/bin/env node
// Checks approvals, detects changes to files that must stay fixed during a run, and saves the diff of a run.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative, resolve, sep } from 'node:path';

const USAGE = `Usage:
  integrity.mjs approved <spec> <plan>
  integrity.mjs start --runs <dir> <feature-dir>
  integrity.mjs record --run <dir> <file>...
  integrity.mjs verify --run <dir>
  integrity.mjs changes --base <commit> --out <dir>

Exit codes: 0 passed, 1 failed, 2 wrong usage.`;

const show = (file) => relative(process.cwd(), file) || file;

function finish(problems, success) {
  if (problems.length > 0) {
    problems.forEach((problem) => console.error(`✖ ${problem}`));
    process.exitCode = 1;
    return;
  }
  console.log(`✔ ${success}`);
}

/** The hash of a file, or null when it cannot be read. */
function hash(file) {
  try {
    return createHash('sha256').update(readFileSync(file)).digest('hex');
  } catch {
    return null;
  }
}

/** The first status outside a code block decides. */
function status(text) {
  const line = /^\s*\**Status:?\**:?[ \t]*(.*)$/im.exec(text.replace(/^```[\s\S]*?^```/gm, ''));
  return line ? line[1].trim() : null;
}

/** Printed by the first command of every run, so that the session, the transcript and the report name the active version. */
function showPlugin() {
  const { name, version } = JSON.parse(readFileSync(new URL('../../../.claude-plugin/plugin.json', import.meta.url), 'utf8'));
  console.log(`plugin: ${name} ${version}`);
}

function approved(files) {
  showPlugin();
  const problems = files.flatMap((file) => {
    if (!existsSync(file)) return [`${file}: not found`];
    const value = status(readFileSync(file, 'utf8'));
    if (value === null) return [`${file}: has no "Status:" line`];
    return /^approved(?![\w-])/i.test(value) ? [] : [`${file}: not approved (Status: ${value})`];
  });
  finish(problems, 'both documents are approved');
}

/** Creates the folder of a new run and prints its name, the run ID. All projects share the parent folder, so a random part keeps runs apart. */
function start(runs, feature) {
  const name = basename(resolve(feature)).replace(/[^\w-]+/g, '-');
  const [, date, hour, minute] = /^(.{10})T(..):(..)/.exec(new Date().toISOString());
  mkdirSync(runs, { recursive: true });
  console.log(basename(mkdtempSync(join(runs, `${name}-${date.replaceAll('-', '')}-${hour}${minute}-`))));
}

/** Recorded hashes by absolute path; null when there is no record, undefined when it is damaged. */
function load(run) {
  const file = join(run, 'hashes.json');
  if (!existsSync(file)) return null;
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    const entries = Object.entries(data.files);
    return entries.length > 0 && entries.every(([, value]) => typeof value === 'string') ? data.files : undefined;
  } catch {
    return undefined;
  }
}

function record(run, names) {
  const recorded = load(run);
  if (recorded === undefined) return finish([`${run}: the record is damaged`]);
  const files = { ...recorded };
  const problems = [];
  for (const name of names) {
    const file = resolve(name);
    const value = hash(file);
    if (value === null) problems.push(`${name}: cannot be read`);
    else if (files[file] && files[file] !== value) problems.push(`${name}: already recorded with other content`);
    else files[file] = value;
  }
  if (problems.length === 0) {
    mkdirSync(run, { recursive: true });
    const target = join(run, 'hashes.json');
    writeFileSync(`${target}.tmp`, `${JSON.stringify({ files }, null, 2)}\n`);
    renameSync(`${target}.tmp`, target);
  }
  finish(problems, `recorded ${names.length} files`);
}

function verify(run) {
  const recorded = load(run);
  if (recorded === null) return finish([`${run}: nothing was recorded`]);
  if (recorded === undefined) return finish([`${run}: the record is damaged`]);
  const entries = Object.entries(recorded);
  finish(entries.flatMap(([file, value]) => {
    if (!existsSync(file)) return [`deleted: ${show(file)}`];
    return hash(file) === value ? [] : [`changed: ${show(file)}`];
  }), `${entries.length} files unchanged`);
}

/** Compares the working tree, including new files, with a commit. A temporary index keeps the real one untouched. */
function changes(base, out) {
  const scratch = mkdtempSync(join(tmpdir(), 'changes-'));
  let root = process.cwd();
  const git = (...args) => {
    const result = spawnSync('git', args, {
      cwd: root, encoding: 'utf8', maxBuffer: 2 ** 28, env: { ...process.env, GIT_INDEX_FILE: join(scratch, 'index') },
    });
    if (result.status !== 0) throw new Error(result.stderr?.trim() || `git ${args[0]} failed`);
    return result.stdout;
  };
  try {
    root = git('rev-parse', '--show-toplevel').trim();
    const commit = git('rev-parse', '--verify', '--end-of-options', `${base}^{commit}`).trim();
    mkdirSync(out, { recursive: true });
    const own = relative(realpathSync(root), realpathSync(out)).split(sep).join('/');
    git('read-tree', commit);
    git('add', '--all', '--', '.', ...(own.startsWith('..') ? [] : [`:(exclude,top,literal)${own}`]));
    const diff = (...args) => git('-c', 'core.quotePath=false', 'diff', '--cached', '--no-renames', '--no-ext-diff', '--no-color', ...args, commit);
    writeFileSync(join(out, 'changes.diff'), diff());
    const names = diff('--name-status');
    writeFileSync(join(out, 'changed-files.txt'), names);
    finish([], `${names.split('\n').filter(Boolean).length} changed files, written to ${show(out)}`);
  } catch (error) {
    finish([error.message]);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

const [command, ...rest] = process.argv.slice(2);
const run = rest[0] === '--run' ? rest[1] : undefined;
const files = rest.slice(2);
if (command === 'approved' && rest.length === 2) approved(rest);
else if (command === 'start' && rest.length === 3 && rest[0] === '--runs') start(rest[1], rest[2]);
else if (command === 'record' && run && files.length > 0) record(run, files);
else if (command === 'verify' && run && files.length === 0) verify(run);
else if (command === 'changes' && rest.length === 4 && rest[0] === '--base' && rest[2] === '--out') changes(rest[1], resolve(rest[3]));
else {
  console.error(USAGE);
  process.exit(2);
}
