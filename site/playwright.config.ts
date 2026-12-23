import { defineConfig } from '@playwright/test';
import { BASE } from './src/config.ts';

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://127.0.0.1:4173${BASE}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: {
    command: 'node_modules/.bin/vite preview --outDir .e2e/dist --port 4173 --strictPort',
    env: { SITE_E2E: '1' },
    url: `http://127.0.0.1:4173${BASE}`,
    reuseExistingServer: false,
  },
});
