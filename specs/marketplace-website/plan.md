# Plan: Marketplace website
Spec ID: marketplace-website
Spec: [`spec.md`](spec.md) (approved 2026-12-23, revision 1) · Design: [`design.md`](design.md) (approved, revision 4) · Tokens and icons: [`design-reference/`](design-reference/)
Status: approved (2026-12-23)

The plan adds no requirements. Requirement text stays in `spec.md`; this file orders the work and maps it to IDs. Nothing is implemented.

## 1. Architecture and file structure

Reused as is: root `validate.yml` (jobs `validate`, then new `site` and `deploy`), `scripts/check.mjs` (not changed; C4 inspects `plugins/` only), `tests/helpers.mjs` (pattern for generated fixture repositories), `design-reference/tokens.css` and `icons.md`, `CONTRIBUTING.md` version rule (A-14).

New, all under `site/` except one test and the workflow edit:

```
site/
  package.json  package-lock.json  .npmrc  tsconfig.json  vite.config.ts  index.html
  public/                       robots.txt, sitemap.xml, favicon
  build/                        Node script, runs before `vite build`
    catalog.ts                  read allowlisted files, validate, EC-1..EC-14 fail-closed, secret guard
    dates.ts                    first-parent walk, rename chain, shallow check (AC-14, EC-22..26)
    license.ts                  SPDX from known headers (AC-15)
    components.ts  markdown-text.ts  index.ts  output-check.ts (ci-deploy/AC-12)
  src/
    shared/analyze.ts           one `analyze` export, shared by build and app (search-cards/AC-3)
    shared/search-options.ts    MiniSearch options, MAX_RENAME_HOPS
    config.ts                   BASE, BRAND
    router.ts                   hash router (3 routes, rename chain)
    data.ts                     load catalog + index by hashed name, error states
    search.ts  filters.ts  sort.ts   pure logic, unit tested
    theme.ts  theme-init.js     preference, validated storage read, pre-paint script (same-origin file)
    components/                 Header, ThemeControl, SetupGuide, SearchBox, FilterPanel, SortSelect,
                                ResultCard, CopyCommand, StateMessage, Footer, Markdown, DeclaredSection
    views/                      Home, PluginDetail, NotFound
    styles/                     tokens.css (copied from design-reference), base.css, components.css
  tests/unit/  tests/build/  tests/e2e/
scripts/ (root)                 no change
tests/workflow.test.mjs         parses validate.yml (ci-deploy AC-1, 3, 6); root Node built-ins only
.gitignore                      + site/dist/ (ci-deploy/EC-6)
```

Choices that avoid extra dependencies: `vitest` for unit and build tests, `@playwright/test` with `@axe-core/playwright` for e2e (all approved in `ci-deploy/AC-15`); the router, theme, filters and sort are plain TypeScript; contrast is computed by a small test helper, not a library; the workflow test uses a line-based parse in the root `tests/` so the root stays dependency-free (`yaml` is a `site/` dependency only).

## 2. Ordered tasks

Each task is RED, then GREEN, then REFACTOR (section 4). `Dep` lists tasks that must be done first. Rollout order follows the umbrella: data-pipeline, ci-deploy (`site` job), search-cards, plugin-detail, deploy.

| # | Task | Dep | Covers |
| :- | :- | :- | :- |
| T0 | **Gate G0:** A-1 confirmed (remote CI green on `main`), Pages source set to "GitHub Actions" (manual). Starting T1 to T9 needs only A-1; G0b (Pages) gates T12 | none | A-1, rollout 1 |
| T1 | Scaffold `site/`: `package.json` (engines `>=22.18`, only the `ci-deploy/AC-15` dependencies), lockfile, `.npmrc` (`ignore-scripts`, `engine-strict`), Vite `base`, `BRAND`, `.gitignore`, a dependency-allowlist test | T0 | ci-deploy AC-6, AC-7, AC-15, EC-3, EC-6 |
| T2 | Data pipeline core: allowlist reader, validation, deterministic writer, empty catalogue, rename map | T1 | data-pipeline AC-1 to AC-5, AC-8, AC-9, AC-13; EC-1 to EC-21 |
| T3 | Components, MCP and hook metadata, version rule, secret guard, hashed output names | T2 | AC-6, AC-7, AC-10, AC-11, AC-12; EC-12 |
| T4 | Dates and licence: shallow refusal, first-parent walk, rename chain, clamp, SPDX table | T2 | AC-14, AC-15; EC-22 to EC-26 |
| T5 | Search core: `analyze`, MiniSearch options, index build, search, filters, sort (pure modules) | T3 | search-cards AC-3 to AC-12, AC-20, AC-21; EC-6 to EC-8 |
| T6 | CI wiring: workflow `site` job (checkout `fetch-depth: 0`, Node 22.18+, `npm ci`, tests, build, output check, `dist/` scan, upload artifact); `deploy` job added but gated off by `if: false` until T12 | T1, T3 | ci-deploy AC-1 to AC-4, AC-6, AC-11 to AC-14, EC-1, EC-2, EC-4, EC-5 |
| T7 | App shell and Home: tokens, themes, header, Setup guide, search box, filter panel (in-flow under 1024 px), sort, cards, Show more, states, copy command, footer, CSP and head tags | T5, T6 | search-cards AC-1, AC-2, AC-13 to AC-19, AC-22 to AC-25; EC-1 to EC-10; ci-deploy AC-8, AC-9, AC-10, AC-13 |
| T8 | Plugin detail: router views, Markdown pipeline and link rules, declared section, deep links, renames, Not found, focus and title | T7 | plugin-detail AC-1 to AC-16; EC-1 to EC-9 |
| T9 | Hardening and benchmarks: search p95, 100 plugins × 20 versions under 30 s, size budgets, no-network and storage assertions, banned-wording scan | T8 | NFRs (section 3) |
| T10 | Verification gates V1 to V5 (section 5) | T9 | NFRs, ci-deploy AC-2, AC-4, AC-5 |
| T11 | Maintainer settings: `site` required check (AC-5), PR with two real runs | T10 | ci-deploy AC-2, AC-4, AC-5 |
| T12 | Gate G0b met, then remove the `deploy` guard and merge; check the first live deployment | T11 | ci-deploy AC-1, AC-3, AC-4; rollout 5 |

T3 and T4 are independent after T2. T5 may start once the catalogue types from T2 exist. T7 can build against a fixture catalogue, so it does not wait for T4.

## 3. Coverage

Every AC is listed once under the task that makes it pass; the verification level and fixture are the `Verification` tables in `spec.md` (not copied here).

| Spec | ACs | Task |
| :- | :- | :- |
| data-pipeline | AC-1 to AC-5, AC-8, AC-9, AC-13 | T2 |
| | AC-6, AC-7, AC-10, AC-11, AC-12 | T3 |
| | AC-14, AC-15 | T4 |
| search-cards | AC-3 to AC-12, AC-20, AC-21 | T5 |
| | AC-1, AC-2, AC-13 to AC-19, AC-22 to AC-25 | T7 |
| plugin-detail | AC-1 to AC-16 | T8 |
| ci-deploy | AC-6, AC-7, AC-15 | T1 |
| | AC-1, AC-3, AC-4, AC-11, AC-12, AC-14 | T6 |
| | AC-8, AC-9, AC-10, AC-13 | T7 |
| | AC-2, AC-5 | T10, T11 (manual) |

Edge cases: data-pipeline EC-1 to EC-14 in T2/T3 (one generated fixture each, `AC-8`), EC-15 to EC-21 in T2/T3 as listed in the spec's table, EC-22 to EC-26 in T4. search-cards EC-1 to EC-5 (states) and EC-6 to EC-10 in T5/T7. plugin-detail EC-1 to EC-9 in T8. ci-deploy EC-1, EC-2, EC-4, EC-5 in T6; EC-3, EC-6 in T1.

Non-functional requirements:

| NFR | Where verified | Task |
| :- | :- | :- |
| Scale 100 plugins, 1,000 components, build under 30 s with dates | `site/tests/build/` benchmark | T9 |
| Search p95 ≤ 50 ms over 500 queries; ≤ 50 ms main-thread per keystroke | benchmark test | T9 |
| Transfer budgets (150 KB shell, 400 KB data) and hard limits (300 KB, 800 KB, 10 MB) | output check (`ci-deploy/AC-12`) | T3, T9 |
| WCAG 2.2 AA, both themes, axe, keyboard, reflow, targets 24 px | e2e + unit contrast test | T7, T8, V2 |
| Contrast of every token pair (4.5:1 text, 3:1 controls and focus) | unit test over `tokens.css` | T7, V2 |
| Widths 320, 640, 1024, 1150, 1280 and 200% zoom | e2e | T7, V3 |
| Lighthouse mobile (LCP, CLS, INP) | manual, recorded in PR | V4 |
| Screen readers, keyboard-only journey, first live load | manual | V5 |
| No "AI-powered" wording | string scan | T9 |
| Pages limits (1 GB, no links, 10 min) | output check and deploy run | T6, T12 |

## 4. RED, GREEN, REFACTOR stages

| Task | RED (failing first) | GREEN (smallest change) | REFACTOR |
| :- | :- | :- | :- |
| T1 | Allowlist test fails on an extra dependency; engines and `.npmrc` assertions fail | Create manifest, lockfile, config | Share one config module for `BASE` and `BRAND` |
| T2 | Build tests per EC fixture: canary files not read, byte-identical twice, empty catalogue, fail-closed rows | Reader and writer for the allowlist | Extract one path-safety helper (`realpath`, `lstat`) used by every read |
| T3 | Component discovery per layout; secret and env fixtures; hashed names | Discovery, redaction, guard, hashing | Table-drive the layouts |
| T4 | Generated Git repos with fixed dates: merge-commit PR, squash, rename, docs-only, unbumped, shallow, future date, missing version | Walk first-parent history; fail on shallow; clamp | One `git` wrapper (`execFile`, no shell, stderr suppressed for absent paths) |
| T5 | Golden queries, order stability over ten runs, sort ties, filter counts, Clear all, no explicit Type (plugins when browsing, all types when searching), explicit Type constrains, Clear all restores the initial state | `analyze`, options, pure search, filter and sort functions | One options module imported by build and app |
| T6 | Workflow test: missing job, wrong permissions, unpinned action, missing `fetch-depth: 0`, `deploy` on a pull request | Edit `validate.yml` | Reuse `validate` env and Node setup steps |
| T7 | e2e and axe per AC (themes, storage keys, CSP, copy, drawer widths 1023/1024, Setup guide focus) | Components and views from the design | Move repeated styles to `components.css`; no inline styles |
| T8 | Hostile Markdown fixtures, link rules, rename chain, 404 documents, focus and title | Markdown pipeline, router views | One link-resolution function used by every view |
| T9 | Benchmarks and budgets that fail on the corpus | Fixes found, index and data trimmed | None beyond the above |

Rules: a test is committed failing before its code; `site/` tests run in CI on every pull request; the root `node --test tests/*.test.mjs` and `node scripts/check.mjs` stay green at each step (CLAUDE.md).

## 5. Security, accessibility and performance verification

| Gate | When | Checks | Failure means |
| :- | :- | :- | :- |
| **V1 Security** (T9, CI) | Every pull request | Build tests for secrets, emails, env values, symlinks, traversal; hostile Markdown (`<img onerror>`, `javascript:`, relative `..`); CSP meta, zero violations in a full e2e session; recorded requests only to own origin; `dist/` host scan; no cookies, `sessionStorage` or IndexedDB, `localStorage` only the theme key; dependency allowlist; gitleaks (existing) | Merge blocked |
| **V2 Accessibility** (T7, T8, CI) | Every pull request | axe in Atlas and Graphite on Home, filters open, Setup guide open, detail, Not found; contrast unit test; role names ("Copy install command for `<name>`"); count in a polite live region; focus order and focus after route change; 24 px targets | Merge blocked; a failing token pair is a design change that needs maintainer approval |
| **V3 Responsive** (T7, CI) | Every pull request | No horizontal scroll and the expected grid and filter layout at 320, 640, 1024, 1150, 1280 and at 200% zoom; drawer toggle at 1023 vs 1024 | Merge blocked |
| **V4 Performance** (T9, then manual) | Benchmarks in CI; Lighthouse before release | Search p95, build time, size budgets in CI; Lighthouse mobile on the deployed page (LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms), result recorded in the PR | CI numbers block; Lighthouse is advisory, not a CI gate |
| **V5 Visual and manual** (T10) | Before the first deployment | Compare the build with the maintainer's Figma screenshots of both themes (home, detail, mobile filters) saved in `design-reference/`; keyboard-only journey; VoiceOver plus one more screen reader; first live load with no 404 under the base path | Differences are fixed or recorded as maintainer-approved deviations |

Deferred checks now scheduled as gates, not planning blockers: screenshots (V5), contrast and responsive results (V2, V3), remote CI on `main` (G0, T0), Pages setting (G0b before T12).

## 6. CI/CD and deployment gates

| Gate | Condition | Task |
| :- | :- | :- |
| G0 | Remote `validate` green on `main` (A-1) | before T1 |
| G1 | `validate` passes; `site` job passes on a pull request, and no deploy runs (`ci-deploy/AC-2`) | T6, T10 |
| G2 | Ruleset requires `validate` and `site` (manual, `ci-deploy/AC-5`) | T11 |
| G0b | Maintainer sets Pages source to GitHub Actions | before T12 |
| G3 | Two real runs on `main`: first deploy, then queued second run (`ci-deploy/AC-4`, EC-2) | T12 |
| G4 | `deploy` runs only on `push` to `refs/heads/main`, with `pages: write` and `id-token: write` only there, actions pinned by SHA | T6 (workflow test), T12 |
| G5 | Rollback: re-run a previous successful `deploy`, or revert; nothing is written to the repository (`ci-deploy/AC-14`) | T12 |

The `site` job reuses the existing checkout and Node setup pattern, does not run `claude`, and uses no secret.

## 7. Final acceptance criteria

The feature is done when all of these hold:

1. Every AC, EC and NFR of the four sub-specs has a passing test or a recorded manual result, listed against its ID in the PR that enables deployment.
2. `node --test tests/*.test.mjs`, `node scripts/check.mjs`, `site` unit, build and e2e tests, and axe scans in both themes pass in CI on `main`.
3. Gates V1 to V5 and G0 to G5 are met; every deviation from the screenshots is fixed or approved by the maintainer.
4. The deployed site loads from `/alona-s-ai-marketplace/`, makes no third-party request, stores only the theme key, and shows the repository's real licence identifier and commands built from the catalogue.
5. Dependencies equal the `ci-deploy/AC-15` list; no installation counts or ratings; no change to `plugin.json`, marketplace manifests, or any auto-update or marketplace setting.
6. Documentation is limited to this plan, the spec, the design and the existing `CONTRIBUTING.md` and README; the Pages setting and the `site` required check are added to the research's A5 note.

## 8. Blockers and risks

No blocker prevents starting T1 once G0 is met.

- **G0** (A-1): remote CI on `main` is unconfirmed; the date logic relies on `check.mjs --require-base` running there (A-14).
- **G0b**: only the maintainer can set the Pages source; it gates T12, not earlier tasks.
- **Screenshots:** the maintainer supplies them; the V5 comparison needs them.
- **Date semantics:** dates are Git-derived version integration timestamps, not publication times (`data-pipeline/AC-14`); the UI says "Updated" and nothing more specific.
- **Empty marketplace:** `plugins: []` today, so the first real catalogue test uses fixture repositories; budgets are revised after the first real catalogue (spec NFR).

## 9. Implementation record (local, up to the T12 gate)

| Task | Commit | Result |
| :- | :- | :- |
| T0 | n/a | G0 passed 2026-12-23: GitHub Actions API shows `validate` on `main` (`c140c60`) succeeded, including the "Check the repository" step (`check.mjs --require-base`) |
| T1 | `fed1640` | Scaffold, dependency allowlist, base path |
| T2 | `ff57014`, `f488050` | Pipeline core, fail-closed rules, renames |
| T3 | `9d54d5c` | Components, declared metadata, publish guard, hashed output |
| T4 | `46b46ea` | Git-derived dates, SPDX licence |
| T5 | `d77f613` | Shared analyzer, index, search, filters, sort |
| T6 | `dce99aa` | `site` job, gated `deploy` job, workflow test, output check |
| T7 | `ba5042d` | Home page, themes, filters, setup guide, footer, e2e and axe |
| T8 | `368c127` | Plugin detail, Markdown policy, renames, e2e |
| T9 | `fea7515` | Benchmarks (search p95 2.0 ms; 100 × 20 build 8.9 s), wording scan |
| T10 | this change | V1 to V4 pass locally; V5 and the Lighthouse run wait for the maintainer |
| T11 | this change (A5 note only) | The `site` required check, two real runs and the Pages setting are maintainer actions |
| T12 | not started | Waits for G0b and approval to push |

UI refinements, approved 2026-12-23 and recorded in `design.md` (revision 6): icon-only sun/moon theme toggle with a conditional "Use the system theme" reset, 32 px header-to-hero spacing, filter panel visible in the empty-catalogue state. The mock-data dev server (`npm run dev:mock`) was removed; the E2E fixture catalogue is generated only into the ignored `site/.e2e/` by `test:e2e`, and `build/mock-isolation.test.ts` guards the isolation.
