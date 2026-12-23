// `npm run dev:mock`: the dev server with hot reload on the E2E fixture catalogue. Fixture data lives only in .e2e/
// (ignored by Git) and is selected by SITE_E2E=1, which no production script sets.
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('../../', import.meta.url));
execFileSync(process.execPath, ['tests/e2e/prepare.ts', '--data-only'], { cwd: site, stdio: 'inherit' });
const vite = spawn(`${site}node_modules/.bin/vite`, [], { cwd: site, stdio: 'inherit', env: { ...process.env, SITE_E2E: '1', GITHUB_REPOSITORY: 'o/r' } });
vite.on('exit', (code) => process.exit(code ?? 0));
