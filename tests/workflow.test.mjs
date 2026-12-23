// Parses .github/workflows/validate.yml as text (no YAML dependency at the root) and checks the website jobs.
// Covers specs/marketplace-website: ci-deploy AC-1, AC-2, AC-3, AC-4, AC-6, AC-14, AC-15 (no secrets).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const text = readFileSync(new URL('../.github/workflows/validate.yml', import.meta.url), 'utf8');

function jobs() {
  const body = text.slice(text.indexOf('\njobs:\n') + 7);
  const out = {};
  let name = null;
  for (const line of body.split('\n')) {
    const m = /^  ([a-z][a-z0-9_-]*):\s*$/.exec(line);
    if (m) { name = m[1]; out[name] = []; } else if (name) out[name].push(line);
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.join('\n')]));
}
const J = jobs();

test('the workflow has validate, site and deploy jobs, with no path filters', () => {
  assert.deepEqual(Object.keys(J), ['validate', 'site', 'deploy']);
  assert.doesNotMatch(text, /^\s*paths(-ignore)?:/m);
});

test('site needs validate and checks out full history with Node 22.18 or later (AC-1, AC-6)', () => {
  assert.match(J.site, /^    needs: validate$/m);
  assert.match(J.site, /fetch-depth: 0/);
  assert.match(J.site, /node-version: 22\s*$/m);
  assert.match(J.site, /working-directory: site/);
  assert.match(J.site, /npm ci/);
  assert.match(J.site, /npm run build/);
});

test('site builds and tests on pull requests without deploying (AC-2)', () => {
  assert.doesNotMatch(J.site, /deploy-pages/);
  assert.match(J.site, /upload-pages-artifact/);
  assert.match(J.site, /npm test/);
  assert.match(J.site, /test:e2e/);
});

test('deploy runs only for a push to main, after validate and site (AC-1, AC-4)', () => {
  assert.match(J.deploy, /^    needs: \[validate, site\]$/m);
  assert.match(J.deploy, /if: github\.event_name == 'push' && github\.ref == 'refs\/heads\/main'/);
  assert.match(J.deploy, /environment:\s*\n\s+name: github-pages/);
  assert.match(J.deploy, /concurrency:\s*\n\s+group: pages\s*\n\s+cancel-in-progress: false/);
  assert.match(J.deploy, /deploy-pages/);
  assert.doesNotMatch(J.deploy, /npm ci|npm run build/); // one build only
});

test('permissions: contents read by default; pages and id-token write only in deploy (AC-3)', () => {
  const head = text.slice(0, text.indexOf('\njobs:'));
  assert.match(head, /^permissions:\n  contents: read$/m);
  assert.doesNotMatch(J.validate + J.site, /pages: write|id-token: write/);
  assert.match(J.deploy, /pages: write/);
  assert.match(J.deploy, /id-token: write/);
});

test('every action is pinned by a full commit SHA; no secrets, no pull_request_target (AC-3, AC-15)', () => {
  for (const m of text.matchAll(/^\s*-?\s*uses:\s*(\S+)/gm)) assert.match(m[1], /@[0-9a-f]{40}$/, `${m[1]} is not pinned`);
  assert.doesNotMatch(text, /secrets\./);
  assert.doesNotMatch(text, /pull_request_target/);
});

test('the site job never invokes claude, tags or writes to the repository (AC-14)', () => {
  assert.doesNotMatch(J.site, /\bclaude\b|git (push|tag|commit)|gh (release|pr)/);
});
