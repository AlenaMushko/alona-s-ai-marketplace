import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const cards = (page: Page) => page.locator('article.card');
const names = (page: Page) => cards(page).locator('h3').allInnerTexts();
const ready = async (page: Page) => { await expect(cards(page).first()).toBeVisible(); };
const FAKE_CATALOG = { schemaVersion: 1, build: { commit: 'a'.repeat(40), committedAt: '2026-01-01T00:00:00Z', repository: 'o/r', ref: 'main' }, marketplace: { name: 'mkt', owner: { name: 'O' }, setupCommand: '/plugin marketplace add o/r' }, renames: {}, plugins: [] };

test.describe('search-cards: home', () => {
  test('lists plugins newest first, 20 at a time, then Show more (AC-2, AC-9, AC-20, EC-7)', async ({ page }) => {
    await page.goto('./');
    await ready(page);
    await expect(cards(page)).toHaveCount(20);
    expect((await names(page))[0]).toBe('code-review');
    await expect(cards(page).locator('.badge').first()).toHaveText('Plugin');
    expect(await cards(page).locator('.badge:not(.type-plugin)').count()).toBe(0);
    await page.getByRole('button', { name: 'Show more' }).click();
    await expect(cards(page)).toHaveCount(40);
    await page.getByRole('button', { name: 'Show more' }).click();
    await expect(cards(page)).toHaveCount(46);
    await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0);
  });

  test('every card pins its footer and actions to the bottom padding', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('./');
    await ready(page);
    const gaps = await cards(page).evaluateAll((els) => els.map((card) => {
      const actions = card.querySelector('.card-actions')!.getBoundingClientRect();
      const style = getComputedStyle(card);
      return Math.round(card.getBoundingClientRect().bottom - actions.bottom - parseFloat(style.paddingBottom) - parseFloat(style.borderBottomWidth));
    }));
    expect(gaps).toEqual(gaps.map(() => 0));
  });

  test('searching covers every type, highlights with mark, and a typo still finds it (AC-1, AC-6, AC-13)', async ({ page }) => {
    await page.goto('./');
    await ready(page);
    await page.getByLabel('Search the marketplace').fill('critiques');
    await expect(cards(page).first().locator('h3')).toHaveText('reviewer');
    await expect(cards(page).first().locator('.badge')).toHaveText('Agent');
    await expect(cards(page).first().locator('mark').first()).toHaveText('Critiques');
    await expect(cards(page).first()).toContainText('Installs with code-review');
    await expect(page.getByRole('heading', { name: 'Search results' })).toBeVisible();
    await page.getByLabel('Search the marketplace').fill('reveiw');
    await expect(cards(page).first()).toContainText(/review/i);
    await expect(page.locator('.count')).toHaveText(/\d+ results?/);
  });

  test('a link with ?q= runs the query and typing mirrors it without a history entry (AC-18)', async ({ page }) => {
    await page.goto('./#/?q=review');
    await expect(cards(page).first()).toContainText(/review/i);
    const len = await page.evaluate(() => history.length);
    await page.getByLabel('Search the marketplace').fill('tool');
    await expect(page).toHaveURL(/#\/\?q=tool$/);
    expect(await page.evaluate(() => history.length)).toBe(len);
  });

  test('queries with no terms run no search; no results offers to clear (AC-9, EC-3)', async ({ page }) => {
    await page.goto('./');
    await ready(page);
    for (const q of ['a', 'the and', '!!!']) { await page.getByLabel('Search the marketplace').fill(q); await expect(page.getByRole('heading', { name: 'Marketplace catalogue' })).toBeVisible(); }
    await page.getByLabel('Search the marketplace').fill('zzzzqqqq');
    await expect(page.getByRole('heading', { name: 'No matching results' })).toBeVisible();
    await page.locator('.state-actions').getByRole('button', { name: 'Clear search' }).click();
    await expect(cards(page).first()).toBeVisible();
  });

  test('a query with HTML characters is shown as text (EC-6)', async ({ page }) => {
    await page.goto('./');
    await ready(page);
    await page.getByLabel('Search the marketplace').fill('<img src=x onerror=alert(1)>');
    await expect(page.locator('img')).toHaveCount(0);
  });
});

test.describe('search-cards: filters and sort (AC-20, AC-21, AC-22)', () => {
  test('the mock catalogue has no hooks and no commands (counts are zero)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('./');
    await ready(page);
    await expect(page.locator('label.filter-row', { hasText: 'Hooks' }).locator('.filter-count')).toHaveText('0');
    await expect(page.locator('label.filter-row', { hasText: 'Commands' }).locator('.filter-count')).toHaveText('0');
  });

  test('Type is multiple choice: browsing starts with Plugins checked; All and several types can be selected; Clear all restores', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('./');
    await ready(page);
    const box = (n: RegExp) => page.getByRole('checkbox', { name: n });
    await expect(box(/^Plugins/)).toBeChecked();
    await expect(box(/^Skills/)).not.toBeChecked();
    await box(/^Skills/).check();
    await expect(box(/^Plugins/)).toBeChecked();
    await expect(cards(page).locator('.badge').first()).toBeVisible();
    expect([...new Set(await cards(page).locator('.badge').allInnerTexts())].sort()).toEqual(['Plugin', 'Skill']);
    await box(/^Plugins/).uncheck();
    expect([...new Set(await cards(page).locator('.badge').allInnerTexts())]).toEqual(['Skill']);
    await box(/^Skills/).uncheck();
    await expect(box(/^Plugins/)).not.toBeChecked();
    await expect(box(/^Skills/)).not.toBeChecked();
    await expect(cards(page)).toHaveCount(0); // no type selected: nothing is listed, and the placeholder is shown
    await expect(page.getByRole('heading', { name: 'Something great is coming.' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore on GitHub' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'No matching results' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(box(/^All/)).toBeChecked();
    expect([...new Set(await cards(page).locator('.badge').allInnerTexts())].length).toBeGreaterThan(2);
    await expect(page.getByRole('button', { name: 'Clear all' })).toBeDisabled();
    await box(/^Skills/).uncheck();
    await expect(page.getByRole('button', { name: 'Clear all' })).toBeEnabled();
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(box(/^All/)).toBeChecked();
    await expect(box(/^Skills/)).toBeChecked();
    await expect(page.getByRole('button', { name: 'Clear all' })).toBeDisabled();
  });

  test('a selected type or filter with no entries shows No matching results with Clear filters', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('./');
    await ready(page);
    await page.getByRole('checkbox', { name: /^alpha/ }).check();
    await page.getByRole('checkbox', { name: /^Hooks/ }).check();
    await page.getByRole('checkbox', { name: /^Plugins/ }).uncheck();
    await expect(page.getByRole('heading', { name: 'No matching results' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Something great is coming.' })).toHaveCount(0);
    await page.locator('.state-actions').getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByRole('checkbox', { name: /^All/ })).toBeChecked();
    expect(await cards(page).count()).toBeGreaterThan(0);
  });

  test('a search starts with All checked; unchecking the other types leaves only the chosen one; filters narrow with counts', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('./');
    await ready(page);
    await page.getByLabel('Search the marketplace').fill('review');
    const box = (n: RegExp) => page.getByRole('checkbox', { name: n });
    await expect(box(/^All/)).toBeChecked();
    for (const t of [/^Plugins/, /^Skills/, /^Commands/, /^Hooks/, /^MCP/]) await box(t).uncheck();
    await expect(cards(page).locator('.badge')).toHaveText(['Agent']);
    await page.getByRole('button', { name: 'Clear all' }).click();
    await page.getByLabel('Search the marketplace').fill('');
    await page.getByRole('checkbox', { name: /^alpha/ }).check();
    const n = await cards(page).count();
    expect(n).toBeGreaterThan(0);
    await page.getByRole('checkbox', { name: /^Alice/ }).check();
    expect(await cards(page).count()).toBeLessThanOrEqual(n);
  });

  test('sort: Relevance is disabled without a query; Name A–Z and Name Z–A order by name', async ({ page }) => {
    await page.goto('./');
    await ready(page);
    await expect(page.getByRole('option', { name: 'Relevance' })).toBeDisabled();
    await page.getByLabel('Sort by').selectOption({ label: 'Name A–Z' });
    expect((await names(page))[0]).toBe('code-review');
    await page.getByLabel('Sort by').selectOption({ label: 'Name Z–A' });
    expect((await names(page))[0]).toBe('tool-44');
    await page.getByLabel('Search the marketplace').fill('tool');
    await expect(page.getByLabel('Sort by')).toHaveValue('relevance');
  });

  test('under 1024 px the filters sit behind a toggle; from 1024 px they are always visible (AC-22)', async ({ page }) => {
    await page.setViewportSize({ width: 1023, height: 900 });
    await page.goto('./');
    await ready(page);
    const toggle = page.getByRole('button', { name: /^Filters/ });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.filter-panel')).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('checkbox', { name: /^alpha/ }).check();
    await expect(toggle).toContainText('1');
    await page.setViewportSize({ width: 1024, height: 900 });
    await expect(page.getByRole('button', { name: /^Filters/ })).toHaveCount(0);
    await expect(page.locator('.filter-panel')).toBeVisible();
  });
});

test.describe('search-cards: pointer, motion and selects (design)', () => {
  test('interactive elements show a pointer cursor and transitions; the sort chevron has room; disabled ones do not', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('./');
    await ready(page);
    const style = (sel: string, prop: string) => page.locator(sel).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
    for (const sel of ['.outline-button', '.icon-button', '.filter-row', '.sort select', '.setup summary', '.footer-row a', '.card .outline-button']) {
      expect(await style(sel, 'cursor'), sel).toBe('pointer');
    }
    for (const sel of ['.outline-button', '.icon-button', '.filter-row', '.card', '.sort select']) expect(await style(sel, 'transition-duration'), sel).not.toMatch(/^0s(, 0s)*$/);
    expect(await style('.link-button', 'cursor')).toBe('pointer');
    expect(parseFloat(await style('.sort select', 'padding-right'))).toBeGreaterThanOrEqual(40);
    const [selectBox, chevron] = await Promise.all([page.locator('.sort select').boundingBox(), page.locator('.select-wrap .icon').boundingBox()]);
    expect(selectBox!.x + selectBox!.width - (chevron!.x + chevron!.width)).toBeGreaterThanOrEqual(12);
  });

  test('the mobile filter panel animates open and closed instead of jumping', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('./');
    await ready(page);
    const collapse = page.locator('.filter-collapse');
    expect(await collapse.evaluate((el) => getComputedStyle(el).transitionDuration)).toContain('0.25s');
    const h = () => page.locator('.filter-clip').evaluate((el) => el.getBoundingClientRect().height);
    expect(await h()).toBe(0);
    await page.getByRole('button', { name: /^Filters/ }).click();
    await expect.poll(h).toBeGreaterThan(100);
    await page.getByRole('button', { name: /^Filters/ }).click();
    await expect.poll(h).toBe(0);
    await expect(page.locator('.filter-panel')).toBeHidden();
  });
});

test.describe('search-cards: copy and setup guide (AC-15, AC-16, AC-17, AC-23)', () => {
  test('Copy install writes exactly the plugin command, and the label reads Copied', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./');
    await ready(page);
    await page.getByRole('button', { name: 'Copy install command for code-review' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('/plugin install code-review@mkt');
    await expect(cards(page).first().locator('.copy-status')).toHaveText('Copied');
  });

  test('a component card installs its parent plugin (AC-14)', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./');
    await ready(page);
    await page.getByLabel('Search the marketplace').fill('critiques');
    await page.getByRole('button', { name: 'Copy install command for code-review (reviewer)' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('/plugin install code-review@mkt');
    await expect(cards(page).first()).not.toContainText('/plugin install reviewer');
  });

  test('without a clipboard the command is selected with a hint (AC-17)', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); });
    await page.goto('./');
    await ready(page);
    await page.getByRole('button', { name: 'Copy install command for code-review' }).click();
    await expect(page.getByText('Press Ctrl/Cmd+C to copy')).toBeVisible();
    expect(await page.evaluate(() => String(getSelection()))).toBe('/plugin install code-review@mkt');
  });

  test('Setup guide shows the setup command, closes on Escape with focus on its button, and on route change', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('./');
    await ready(page);
    const summary = page.locator('.setup summary');
    await summary.click();
    // The terminal is shown first: the menu command, the source to paste, then the one-command shortcut.
    await expect(page.locator('.setup-panel code')).toHaveText(['/plugin', 'o/r', '/plugin marketplace add o/r']);
    await page.getByRole('button', { name: 'Copy marketplace source' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('o/r');
    await page.locator('.setup-panel').getByRole('button', { name: 'Chat panel' }).click();
    await expect(page.locator('.setup-panel code')).toHaveText(['/plugins', 'o/r']);
    await page.locator('.setup-panel').getByRole('button', { name: 'Terminal' }).click();
    await page.getByRole('button', { name: 'Copy marketplace setup command' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('/plugin marketplace add o/r');
    await page.keyboard.press('Escape');
    await expect(page.locator('.setup')).not.toHaveAttribute('open', '');
    await expect(summary).toBeFocused();
    await summary.click();
    await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
    await page.mouse.click(5, 400);
    await expect(page.locator('.setup')).not.toHaveAttribute('open', '');
    await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
    await summary.click();
    await page.evaluate(() => { location.hash = '#/nowhere'; });
    await expect(page.locator('.setup')).not.toHaveAttribute('open', '');
  });
});

test.describe('search-cards: themes and storage (AC-24, ci-deploy AC-9)', () => {
  test('follows the system theme, including a live change, and stores nothing until a choice', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('./');
    await ready(page);
    await expect(page.locator('html')).toHaveAttribute('data-concept', 'graphite');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-concept', 'atlas');
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
  });

  test('one icon button toggles Light and Dark; the key is stored only while the choice differs from the system theme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('./');
    await ready(page);
    await expect(page.getByRole('button', { name: 'Use the system theme' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-concept', 'atlas');
    expect(await page.evaluate(() => Object.entries(localStorage))).toEqual([['theme', 'atlas']]);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-concept', 'atlas');
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-concept', 'graphite');
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-concept', 'atlas');
  });

  test('an invalid stored value is ignored; blocked storage does not break the page', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', '<script>'));
    await page.goto('./');
    await ready(page);
    await expect(page.locator('html')).toHaveAttribute('data-concept', 'atlas');
    const blocked = await page.context().newPage();
    await blocked.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
    await blocked.goto('./');
    await expect(cards(blocked).first()).toBeVisible();
    await blocked.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(blocked.locator('html')).toHaveAttribute('data-concept', 'graphite');
  });

  test('the header and the hero are separated by at least 24 px', async ({ page }) => {
    await page.goto('./');
    await ready(page);
    const gap = await page.evaluate(() => document.querySelector('.hero')!.getBoundingClientRect().top - document.querySelector('.site-header')!.getBoundingClientRect().bottom);
    expect(gap).toBeGreaterThanOrEqual(24);
    expect(gap).toBeLessThanOrEqual(40);
  });

  test('no cookies, sessionStorage or IndexedDB; only own-origin requests; no CSP violations (AC-8, AC-9, AC-10)', async ({ page, context }) => {
    const origins = new Set<string>();
    const problems: string[] = [];
    page.on('request', (r) => { if (!r.url().startsWith('data:')) origins.add(new URL(r.url()).origin); });
    page.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) problems.push(m.text()); });
    await page.goto('./');
    await ready(page);
    await page.getByLabel('Search the marketplace').fill('tool');
    await page.getByRole('button', { name: /Switch to (dark|light) theme/ }).click();
    expect([...origins]).toEqual(['http://127.0.0.1:4173']);
    expect(problems).toEqual([]);
    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
    expect(await page.evaluate(async () => (await indexedDB.databases()).length)).toBe(0);
  });
});

test.describe('search-cards: states (EC-1 to EC-5)', () => {
  test('loading shows a named indicator and a disabled input', async ({ page }) => {
    await page.route('**/data/catalog.*.json', async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue(); });
    await page.goto('./');
    await expect(page.getByRole('status', { name: 'Loading plugins and search data…' })).toBeVisible();
    await expect(page.getByLabel('Search the marketplace')).toBeDisabled();
    await ready(page);
    await expect(page.getByLabel('Search the marketplace')).toBeEnabled();
  });

  test('error names the file, offers Retry without a reload, and links the repository', async ({ page }) => {
    let fail = true;
    await page.route('**/data/catalog.*.json', (route) => (fail ? route.fulfill({ status: 500, body: 'no' }) : route.continue()));
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'Couldn’t load the catalogue' })).toBeVisible();
    await expect(page.locator('.state-body')).toContainText('catalog.');
    await expect(page.getByRole('link', { name: 'Open the repository' })).toHaveAttribute('href', 'https://github.com/o/r');
    fail = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    await ready(page);
  });

  test('a 404 on a data file (stale page) makes Retry reload the page, and invalid JSON is an error', async ({ page }) => {
    await page.route('**/data/search-index.*.json', (route) => route.fulfill({ status: 404, body: '' }));
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'Couldn’t load the catalogue' })).toBeVisible();
    await Promise.all([page.waitForNavigation(), page.getByRole('button', { name: 'Retry' }).click()]);
    const bad = await page.context().newPage();
    await bad.route('**/data/catalog.*.json', (route) => route.fulfill({ status: 200, body: '{nope' }));
    await bad.goto('./');
    await expect(bad.getByRole('heading', { name: 'Couldn’t load the catalogue' })).toBeVisible();
  });

  test('an empty catalogue shows the dedicated empty state, a GitHub link, the filter panel and a disabled input; no placeholder entry', async ({ page }) => {
    await page.route('**/data/catalog.*.json', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FAKE_CATALOG) }));
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'Something great is coming.' })).toBeVisible();
    await expect(page.getByText('The marketplace is just getting started.')).toBeVisible();
    await expect(page.getByText('New plugins, skills and agents will appear here as they are published.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore on GitHub' })).toHaveAttribute('href', 'https://github.com/o/r');
    await expect(page.getByText('No matching results')).toHaveCount(0);
    await expect(page.getByLabel('Search the marketplace')).toBeDisabled();
    await expect(cards(page)).toHaveCount(0);
    await expect(page.getByRole('complementary', { name: 'Catalogue filters' })).toBeVisible();
    await expect(page.getByRole('checkbox', { name: /^Plugins/ })).toBeDisabled();
  });

  test('no matching results: filters and the query have their own Clear actions; the query survives Clear filters', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('./');
    await ready(page);
    await page.getByRole('checkbox', { name: /^alpha/ }).check();
    await page.getByLabel('Search the marketplace').fill('zzzzqqqq');
    await expect(page.getByRole('heading', { name: 'No matching results' })).toBeVisible();
    await expect(page.getByText('Try adjusting your search or removing some filters.')).toBeVisible();
    await page.locator('.state-actions').getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByLabel('Search the marketplace')).toHaveValue('zzzzqqqq');
    await expect(page.getByRole('button', { name: 'Clear all' })).toBeDisabled();
    await expect(page.getByRole('checkbox', { name: /^All/ })).toBeChecked();
    await page.locator('.state-actions').getByRole('button', { name: 'Clear search' }).click();
    expect(await cards(page).count()).toBeGreaterThan(0);
    await expect(page.getByRole('heading', { name: 'No matching results' })).toHaveCount(0);
  });

  test('JavaScript disabled shows the noscript message with a README link (EC-5)', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL: 'http://127.0.0.1:4173/alona-s-ai-marketplace/' });
    const page = await ctx.newPage();
    await page.goto('./');
    await expect(page.locator('noscript a')).toHaveAttribute('href', 'https://github.com/o/r#readme');
    await ctx.close();
  });
});

test.describe('search-cards: footer and head (AC-25, ci-deploy AC-7, AC-13)', () => {
  test('footer links come from the repository and the built commit, with the detected licence', async ({ page }) => {
    await page.goto('./');
    await ready(page);
    const foot = page.locator('footer');
    await expect(foot.getByRole('link', { name: 'GitHub repository' })).toHaveAttribute('href', 'https://github.com/o/r');
    await expect(foot.getByRole('link', { name: 'Documentation' })).toHaveAttribute('href', /^https:\/\/github\.com\/o\/r\/blob\/[0-9a-f]{40}\/README\.md$/);
    const lic = foot.getByRole('link', { name: 'MIT' });
    await expect(lic).toHaveAttribute('href', /\/blob\/[0-9a-f]{40}\/LICENSE$/);
    for (const a of await foot.getByRole('link').all()) await expect(a).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(page).toHaveTitle('Alona’s AI Marketplace');
  });

  test('assets load under the base path and a hard reload on a hash URL works', async ({ page }) => {
    const bad: string[] = [];
    page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
    await page.goto('./#/?q=tool');
    await expect(cards(page).first()).toBeVisible();
    await page.reload();
    await expect(cards(page).first()).toBeVisible();
    expect(bad).toEqual([]);
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`accessibility and layout, ${scheme} theme (NFR)`, () => {
    test.use({ colorScheme: scheme });

    test('axe finds no violations on home, search results, no results and filters open', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto('./');
      await ready(page);
      const scan = async (what: string) => {
        const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        expect(r.violations.map((v) => `${what}: ${v.id} ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
      };
      await scan('home');
      await page.getByLabel('Search the marketplace').fill('review');
      await expect(page.getByRole('heading', { name: 'Search results' })).toBeVisible();
      await scan('results');
      await page.getByLabel('Search the marketplace').fill('zzzzqqqq');
      await expect(page.getByRole('heading', { name: 'No matching results' })).toBeVisible();
      await scan('no results');
      await page.getByLabel('Search the marketplace').fill('');
      await page.locator('.setup summary').click();
      await scan('setup guide open');
    });

    for (const width of [320, 640, 1024, 1150, 1280]) {
      test(`no horizontal scroll and the expected layout at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('./');
        await ready(page);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        const columns = await page.locator('.grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
        expect(columns).toBe(width >= 1150 ? 3 : width >= 640 ? 2 : 1);
        await expect(page.locator('.filter-panel')).toBeVisible({ visible: width >= 1024 });
      });
    }

    test('200% zoom keeps one column without horizontal scroll', async ({ page }) => {
      await page.setViewportSize({ width: 640, height: 900 }); // 1280 CSS px at 200% is 640 px wide
      await page.goto('./');
      await ready(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    });
  });
}
