import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Json = Record<string, any>;
const editCatalog = (page: Page, edit: (c: Json) => void) => page.route('**/data/catalog.*.json', async (route) => { const res = await route.fetch(); const json = await res.json(); edit(json); await route.fulfill({ response: res, json }); });
const editDocs = (page: Page, edit: (d: Json) => void) => page.route('**/data/docs/code-review.*.json', async (route) => { const res = await route.fetch(); const json = await res.json(); edit(json); await route.fulfill({ response: res, json }); });
const h1 = (page: Page) => page.getByRole('heading', { level: 1 });

test.describe('plugin-detail: view, deep links, focus and title (AC-1, AC-13, AC-16)', () => {
  test('a cold load of a plugin link shows the plugin, its components by type and both install steps', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./#/plugin/code-review');
    await expect(h1(page)).toHaveText('code-review');
    await expect(page).toHaveTitle('code-review · Alona’s AI Marketplace');
    await expect(page.getByRole('heading', { name: 'README' })).toBeVisible();
    await expect(page.getByText('Automated pull request feedback.')).toBeVisible();
    const components = page.locator('section[aria-labelledby="components-h"]');
    for (const g of ['Skills', 'Agents', 'MCP servers']) await expect(components.getByRole('heading', { level: 3, name: g, exact: true })).toBeVisible();
    const install = page.locator('section[aria-labelledby="install-h"]');
    await expect(install.getByRole('button', { name: 'Terminal' })).toHaveAttribute('aria-pressed', 'true');
    await expect(install.locator('code')).toHaveText(['/plugin', 'o/r', '/reload-plugins', '/plugin marketplace add o/r', '/plugin install code-review@mkt']);
    await expect(install).toContainText('Browse plugins, choose code-review');
    await expect(install).toContainText('Install for you');
    await install.getByRole('button', { name: 'Chat panel' }).click();
    await expect(install.getByRole('button', { name: 'Chat panel' })).toHaveAttribute('aria-pressed', 'true');
    await expect(install.locator('code')).toHaveText(['/plugins', 'o/r']);
    await expect(install).toContainText('find code-review and select Install');
    await install.getByRole('button', { name: 'Terminal' }).click();
    await page.getByRole('button', { name: 'Copy install command for code-review' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('/plugin install code-review@mkt');
    await expect(page.getByRole('link', { name: 'plugins/code-review' })).toHaveAttribute('href', /^https:\/\/github\.com\/o\/r\/tree\/[0-9a-f]{40}\/plugins\/code-review$/);
    await expect(page.locator('body')).not.toContainText(/undefined|null/);
    await page.reload();
    await expect(h1(page)).toHaveText('code-review');
  });

  test('a plugin with an older stable release shows both versions and the commands that return to it', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./#/?q=code-review');
    await expect(page.locator('article.card[data-type="plugin"]').first()).toContainText('Latest 1.2.0 · Stable 1.1.0');
    await page.goto('./#/plugin/code-review');
    await expect(page.locator('.detail-title')).toContainText('Latest 1.2.0 · Stable 1.1.0');
    const stable = page.locator('section[aria-labelledby="stable-h"]');
    await expect(stable.locator('code')).toHaveCount(5);
    await stable.getByRole('button', { name: 'Copy command: Install the stable version' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('claude plugin install code-review@mkt-stable');
    expect((await new AxeBuilder({ page }).include('section[aria-labelledby="stable-h"]').analyze()).violations).toEqual([]);
  });

  test('a plugin whose latest release is the stable one says only Stable; one outside the channel shows the plain version', async ({ page }) => {
    for (const [name, label] of [['tool-00', 'Stable 1.0.0'], ['tool-01', 'v1.0.0']] as const) {
      await page.goto(`./#/plugin/${name}`);
      await expect(h1(page)).toHaveText(name);
      await expect(page.locator('.detail-title .version')).toHaveText(label);
      await expect(page.locator('section[aria-labelledby="stable-h"]')).toHaveCount(0);
      await expect(page.locator('dl.info dt', { hasText: 'Stable' })).toHaveCount(0);
    }
  });

  test('a component link opens its document and moves focus to its heading; frontmatter is a labelled list', async ({ page }) => {
    await page.goto('./#/plugin/code-review/agent/reviewer');
    const heading = page.getByRole('heading', { level: 4, name: 'reviewer' });
    await expect(heading).toBeFocused();
    await expect(page.locator('details.row[open]')).toHaveCount(1);
    await expect(page.locator('.frontmatter')).toContainText('Model');
    await expect(page.locator('.frontmatter')).toContainText('sonnet');
    await expect(page.getByText('You review patches.')).toBeVisible();
    await expect(page.locator('.frontmatter dt').first()).toBeVisible();
  });

  test('a route change moves focus to the new h1 and sets the title (AC-16)', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel('Search the marketplace').fill('code-review');
    await expect(page.getByRole('heading', { name: 'Search results' })).toBeVisible();
    await page.getByRole('link', { name: 'View details for code-review', exact: true }).first().click();
    await expect(h1(page)).toBeFocused();
    await expect(page).toHaveTitle(/^code-review · /);
    await page.getByRole('link', { name: 'Back to catalogue' }).click();
    await expect(page).toHaveURL(/#\/\?q=code-review$/);
    await expect(page.getByLabel('Search the marketplace')).toHaveValue('code-review');
  });

  test('a plugin without a README shows what exists, with no empty headings (EC-1)', async ({ page }) => {
    await page.goto('./#/plugin/tool-00');
    await expect(page.getByText('No README is provided.')).toBeVisible();
    await expect(page.getByText('No prerequisites listed in README')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Components' })).toBeVisible();
    await expect(page.locator('section[aria-labelledby="components-h"]').getByRole('heading', { level: 3, name: 'Agents' })).toHaveCount(0);
  });

  test('loads one plugin document file, and the Markdown chunk only on a detail view (AC-4, NFR)', async ({ page }) => {
    const reqs: string[] = [];
    page.on('request', (r) => reqs.push(new URL(r.url()).pathname));
    await page.goto('./');
    await expect(page.locator('article.card').first()).toBeVisible();
    const homeScripts = reqs.filter((p) => p.endsWith('.js')).length;
    expect(reqs.filter((p) => p.includes('/data/docs/'))).toEqual([]);
    await page.evaluate(() => { location.hash = '#/plugin/code-review'; });
    await expect(h1(page)).toHaveText('code-review');
    await expect(page.getByText('Automated pull request feedback.')).toBeVisible();
    expect(reqs.filter((p) => p.includes('/data/docs/'))).toHaveLength(1);
    expect(reqs.filter((p) => p.endsWith('.js')).length).toBeGreaterThan(homeScripts);
  });
});

test.describe('plugin-detail: declared metadata (AC-10, AC-11, EC-5, EC-6)', () => {
  test('shows MCP key names only, agent tools and the notice, with no forbidden words', async ({ page }) => {
    await page.goto('./#/plugin/code-review');
    const section = page.locator('section[aria-labelledby="declared-h"]');
    await expect(section.getByText('MCP server · lint')).toBeVisible();
    await expect(section.getByRole('list', { name: 'Environment variables (names only)' })).toContainText('TOKEN');
    await expect(section.getByText('Read, Grep')).toBeVisible();
    await expect(section.getByText('Model: sonnet')).toBeVisible();
    await expect(section.getByText('Tools declared by the skill')).toHaveCount(0); // the fixture skill declares none
    await expect(section.getByText('Tools declared by the agent · reviewer')).toBeVisible();
    await expect(section.locator('.notice')).toContainText('has not executed, tested or audited');
    expect((await section.innerText()).toLowerCase()).not.toMatch(/\b(safe|verified|secure|trusted)\b/);
    await expect(page.locator('body')).not.toContainText('SECRET-ENV-VALUE');
  });

  test('a command over 500 characters is truncated with a source link', async ({ page }) => {
    await page.route('**/data/catalog.*.json', async (route) => {
      const res = await route.fetch(); const c = await res.json();
      const p = c.plugins.find((x: Json) => x.name === 'code-review'); p.declared.mcpServers[0].command = 'x'.repeat(700); p.declared.mcpServers[0].args = []; p.declared.notes = ['bin/ is present and is not indexed'];
      await route.fulfill({ response: res, json: c });
    });
    await page.goto('./#/plugin/code-review');
    await expect(page.getByText('truncated ·')).toBeVisible();
    await expect(page.locator('.cmd-box code').first()).toHaveText('x'.repeat(500));
    await expect(page.getByText('bin/ is present and is not indexed')).toBeVisible();
  });
});

test.describe('plugin-detail: hostile Markdown in the browser (AC-4 to AC-9, EC-3, EC-4)', () => {
  test('renders no executable element, remote image or unsafe link', async ({ page }) => {
    const hostile = [
      '# Title', '<script>window.__pwned = 1</script>', '<img src=x onerror="window.__pwned = 2">', '<iframe src="https://evil.example"></iframe>',
      '[a](javascript:window.__pwned=3)', '[b](//evil.example)', '[c](../../../etc/passwd)', '[d](./docs/setup.md)', '[e](https://example.com/ok)', '![pixel](https://evil.example/p.png)', '## Prerequisites', 'Needs Node 22.',
    ].join('\n\n');
    await editDocs(page, (d) => { d.documents.readme = hostile; });
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.goto('./#/plugin/code-review');
    await expect(page.locator('.markdown h3')).toHaveText('Title');
    expect(await page.evaluate(() => (window as any).__pwned)).toBeUndefined();
    await expect(page.locator('.markdown script, .markdown iframe, .markdown img, .markdown svg')).toHaveCount(0);
    const hrefs = await page.locator('.markdown a').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')));
    expect(hrefs).toEqual([expect.stringMatching(/^https:\/\/github\.com\/o\/r\/blob\/[0-9a-f]{40}\/plugins\/code-review\/docs\/setup\.md$/), 'https://example.com/ok']);
    await expect(page.locator('.markdown')).toContainText('pixel');
    expect(requests.filter((u) => u.includes('evil.example'))).toEqual([]);
    await expect(page.locator('.prereq')).toHaveText('Needs Node 22.');
  });
});

test.describe('plugin-detail: renames, unknown routes and failures (AC-14, AC-15, EC-7 to EC-9)', () => {
  test('an old name reaches the new plugin, replaces the URL and shows a one-time notice (EC-7)', async ({ page }) => {
    await editCatalog(page, (c) => { c.renames = { a: 'b', b: 'code-review' }; });
    await page.goto('./#/plugin/a');
    await expect(h1(page)).toHaveText('code-review');
    await expect(page).toHaveURL(/#\/plugin\/code-review$/);
    await expect(page.getByText('Renamed from a')).toBeVisible();
    await page.getByRole('link', { name: 'Back to catalogue' }).click();
    await page.evaluate(() => { location.hash = '#/plugin/code-review'; });
    await expect(h1(page)).toHaveText('code-review');
    await expect(page.getByText('Renamed from')).toHaveCount(0);
  });

  test('a removed plugin says so; a loop or an unknown name is Not found with noindex (EC-9)', async ({ page }) => {
    await editCatalog(page, (c) => { c.renames = { gone: null, x: 'y', y: 'x' }; });
    await page.goto('./#/plugin/gone');
    await expect(h1(page)).toHaveText('This plugin was removed');
    await expect(page.getByRole('link', { name: 'Back to catalogue' })).toBeVisible();
    await page.evaluate(() => { location.hash = '#/plugin/x'; });
    await expect(h1(page)).toHaveText('Not found');
    await expect(page.locator('meta[name="robots"][content="noindex"]')).toHaveCount(1);
    await expect(page).toHaveTitle('Not found · Alona’s AI Marketplace');
    await page.evaluate(() => { location.hash = '#/plugin/nope'; });
    await expect(h1(page)).toHaveText('Not found');
    await page.evaluate(() => { location.hash = '#/plugin/code-review'; });
    await expect(h1(page)).toHaveText('code-review');
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  });

  test('an unknown component opens the plugin with a notice and no noindex', async ({ page }) => {
    await page.goto('./#/plugin/code-review/skill/ghost');
    await expect(h1(page)).toHaveText('code-review');
    await expect(page.getByText('Component not found. Showing the plugin instead.')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  });

  test('a stale document file shows a Reload page action, not a raw error (EC-8)', async ({ page }) => {
    await page.route('**/data/docs/code-review.*.json', (route) => route.fulfill({ status: 404, body: '' }));
    await page.goto('./#/plugin/code-review');
    await expect(page.getByRole('heading', { name: 'Couldn’t load the documents' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reload page' }).first()).toBeVisible();
  });

  test('a truncated README says so and links to the source (EC-2)', async ({ page }) => {
    await editCatalog(page, (c) => { c.plugins.find((p: Json) => p.name === 'code-review').docs[0].truncated = true; });
    await page.goto('./#/plugin/code-review');
    await expect(page.getByText('This document is truncated.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Read the full file on GitHub' })).toHaveAttribute('href', /github\.com\/o\/r\/blob\//);
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test(`axe finds no violations on the detail view, ${scheme} theme`, async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: scheme, baseURL: 'http://127.0.0.1:4173/alona-s-ai-marketplace/', viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto('./#/plugin/code-review/agent/reviewer');
    await expect(page.getByRole('heading', { level: 4, name: 'reviewer' })).toBeFocused();
    await page.getByText('lint', { exact: true }).first().click();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
    await page.setViewportSize({ width: 320, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await ctx.close();
  });
}
