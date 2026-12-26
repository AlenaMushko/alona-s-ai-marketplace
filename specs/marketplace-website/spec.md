# Spec: Marketplace website (umbrella)
Spec ID: marketplace-website
Parent: none
Created: 2026-12-23
Status: approved (2026-12-23)
Revision: 3, 2026-12-24: install instructions per place of use (`search-cards/AC-15`, `AC-23`), at the maintainer's request. Revision 2, 2026-12-23: `search-cards/AC-26` added at the maintainer's request, no other change. Revision 1, 2026-12-23 (change record: [`spec-revision-1.md`](spec-revision-1.md); approved design: [`design.md`](design.md))
Supersedes: none (revises the draft V1 in place)

One file holds the umbrella and four sub-feature specs. Each sub-feature has its own header, and its IDs (`US-n`, `AC-n`, `EC-n`) are unique inside it. Elsewhere cite `<slug>/AC-n`, for example `search-cards/AC-7`. Nothing here is implemented. If a sub-feature is later split into its own directory, it moves as written.

| Sub-feature (Spec ID) | Scope | ACs |
| :- | :- | :- |
| `data-pipeline` | Repository files and Git history → `catalog.json`, search index, document files | 15 |
| `search-cards` | Home, search, filters, sort, result cards, install command, states, theme, footer, UI strings | 26 |
| `plugin-detail` | Detail view, Markdown rendering, declared metadata, deep links, renames | 16 |
| `ci-deploy` | Workflow, Pages, build output, CSP, site-wide limits | 15 |

The AC counts exceed the advisory 12-per-spec heuristic because the user fixed the split at four sub-features. Security and rule tables are parametrised through `EC-n` rows to keep them from growing.

## Problem and user

People cannot see what the marketplace offers (plugins, skills, agents, commands, hooks, MCP servers), judge what a plugin runs, or copy the right install command. The site is a read-only static view of `.claude-plugin/marketplace.json` and `plugins/`, published at `https://alenamushko.github.io/alona-s-ai-marketplace/`. Users: developers new to the marketplace, developers evaluating a plugin, and the maintainer, who wants no manual catalogue. The architecture, security and versioning decisions of [`MARKETPLACE-RESEARCH.md`](../../MARKETPLACE-RESEARCH.md) (the "research") are preserved.

Labels: **[Verified]** was checked against official docs or package metadata on 2026-12-23. **[Decision]** is a choice made here. **[Assumption]** is unverified and listed in the Assumptions table.

## Goals / Non-goals

Goals:
1. A visitor reaches a copied, correct install command in two interactions: type a query, then activate the copy button.
2. A plugin added, changed, renamed or removed on `main` shows on the site after the next successful deployment. The only manual edits are in `plugins/` and `.claude-plugin/marketplace.json`.
3. The site makes no network request except for its own static files (same origin).

Non-goals (V1): browse, command palette, What's New, statistics, collections and onboarding (V1.1); semantic search (V2); any runtime backend, database, analytics, accounts, or GitHub API call; images from READMEs; standalone install of a single skill or agent (no documented capability [Verified: install docs]); per-plugin indexable pages; external-source plugins (research 4.1 allows only `./plugins/<name>`); installation counts and ratings (they need a reliable data source; none exists); i18n (English only). The visual design is the approved [`design.md`](design.md), not a non-goal.

## Architecture in brief

- Vite + React + TypeScript in `site/`, with its own `package.json`. `base` is `/alona-s-ai-marketplace/`. Styling is plain CSS with custom properties (`design-reference/tokens.css`); no CSS framework. The brand "Alona’s AI Marketplace" is one constant (`BRAND`) in the site config module beside `base`; `marketplace.name` stays an identifier used in commands.
- **Hash routing** with a small in-house router (about 50 lines, three routes). Reasons: Pages documents a custom `404.html` but not an SPA fallback or its status, and `react-router` is 3.1 MB unpacked. Cost: hash routes are not separately indexable (`ci-deploy/AC-13`).
- **MiniSearch 7.3.0** is the only search library [Verified: npm]. The index is built at build time and loaded with `loadJSON`. Display data comes from `catalog.json` by ID.
- Manifests and plugin files are the single source of truth. Generated files are never committed.
- Build and deploy are extra jobs in the existing `validate.yml`. The site is independent of Claude Code's update mechanism.

## Shared data contract: `catalog.json`

Schema version `1`. These types are the source for the app's runtime guards.

```ts
type Catalog = {
  schemaVersion: 1;
  build: { commit: string; committedAt: string /* commit time, ISO 8601 UTC */; repository: string /* GITHUB_REPOSITORY */; ref: string };
  marketplace: { name: string; description?: string; owner: { name: string; url?: string };
                 setupCommand: string /* "/plugin marketplace add o/r" */;
                 license?: string /* SPDX id detected from the root LICENSE (data-pipeline/AC-15) */ };
  renames: Record<string, string | null>;   // copied as is from marketplace.json
  plugins: Plugin[];                         // sorted by name
};
type Plugin = {
  id: string;                  // "plugin:<name>"
  name: string; displayName?: string; description?: string;
  version?: string;            // plugin.json only (research C7)
  createdAt: string; updatedAt: string;      // ISO 8601 UTC from Git history (data-pipeline/AC-14); components use their plugin's
  author?: { name: string; url?: string };   // never the email
  license?: string; homepage?: string; repository?: string;  // https only
  keywords: string[]; category?: string; tags: string[];
  dependencies: { name: string; version?: string }[];
  install: { command: string /* "/plugin install <name>@<marketplace>" */ };
  stable?: { version: string; commands: string[] }; // from channels/stable.json; commands is empty when its pinned version equals `version`
  source: { path: string; url: string };     // "plugins/<name>", GitHub tree URL at build.commit
  components: Component[];     // by type order, then name
  docs: DocRef[]; docsFile: string;          // "data/docs/<name>.<hash>.json"
  declared: Declared; hasReadme: boolean; warnings: string[];
};
type ComponentType = "skill" | "agent" | "command" | "hook" | "mcp";
type Component = { id: string /* "<type>:<plugin>/<slug>" */; type: ComponentType; plugin: string;
  name: string; slug: string /* [a-z0-9._-]+ */; description?: string; doc?: DocRef; declared?: ComponentDeclared };
type DocRef = { id: string /* "readme" | "changelog" | "docs/<path>" | "<type>/<slug>" */; title: string;
  path: string; sourceUrl: string; frontmatter?: Record<string, string | string[]>; truncated: boolean };
type Declared = {
  hooks: { event: string; matcher?: string; type: string; command?: string; args?: string[] }[];
  mcpServers: { name: string; transport: "stdio" | "http" | "sse" | "unknown"; command?: string; args?: string[];
                host?: string; envKeys: string[]; headerKeys: string[] }[];
  notes: string[];
};
type ComponentDeclared = { tools?: string[]; disallowedTools?: string[]; model?: string };
type PluginDocs = { schemaVersion: 1; plugin: string; documents: Record<string /* DocRef.id */, string /* Markdown, frontmatter removed */> };
```

Generated files in `site/dist/data/`: `catalog.<hash>.json` and `search-index.<hash>.json` (loaded on start, in parallel), and `docs/<plugin>.<hash>.json` (loaded when a detail view opens). The names are content-hashed (`data-pipeline/AC-12`).

## Inputs and provenance (shared)

| Input | Source | Trust |
| :- | :- | :- |
| `marketplace.json`, `plugin.json` | Repository, validated first by `check.mjs` | Untrusted text, structurally checked |
| README, CHANGELOG, `docs/**`, `SKILL.md`, agent and command Markdown | Allowlisted files only (`data-pipeline` allowlist) | Untrusted |
| `hooks.json`, `.mcp.json` | Allowlisted files | Untrusted; shown as declared, never executed |
| Query text | The visitor | Untrusted; text only |
| Build environment | `GITHUB_REPOSITORY`, commit SHA | Trusted |
| Root `LICENSE` | Repository | Untrusted text; only the first line is matched against known headers |
| Git history (first-parent log of `marketplace.json` and each `plugin.json`) | Full checkout, read-only | Dates are committer-controlled: parsed as ISO dates, clamped (`data-pipeline/EC-25`) |

## Rollout order

1. Prerequisite: research Phase A accepted, not only committed (A-1). The maintainer sets Pages source to "GitHub Actions" (manual; added to research A5).
2. `data-pipeline`.
3. `ci-deploy`: the `site` job without `deploy`.
4. `search-cards`, then `plugin-detail`.
5. Enable the `deploy` job, then run the manual checks.

## Extension points (not implemented; V1 must not add their dependencies, files or credentials)

- **V1.1:** a command palette over the same index; What's New (needs parsed changelog releases); statistics, including installation counts and ratings (`stats.json` at build; needs a reliable data source, none exists); onboarding page; collections (a hand-edited `site/collections.json` that lists plugin names and is validated against the catalogue).
- **V2 semantic search:** document embeddings can be precomputed; **query embeddings cannot** and need either an in-browser model (tens of MB) or a hosted API (a backend or credentials, which is excluded). Hybrid ranking would extend the V1 golden set. Additive files rely on `schemaVersion`, and V1 clients ignore unknown files and fields.
- **Other:** prerendered per-plugin pages (needs path routing and a real sitemap), external-source plugins, more component types (`declared.notes` already records them).

## Verified sources

| Claim | Source |
| :- | :- |
| Install and marketplace-add forms; `--marketplace` needs 2.1.275 (slash) or 2.1.292 (CLI), so it is excluded | `code.claude.com/docs/en/plugins/install` |
| Marketplace entry fields, `renames`, unknown keys ignored; `plugin.json` fields, default component discovery | `…/plugins/marketplace-reference`, `…/plugins/manifest-reference` |
| Agent frontmatter `tools`, `disallowedTools`, `model` | `…/plugins/components` |
| Skill frontmatter field `allowed-tools` (space- or comma-separated string, or a YAML list) | `code.claude.com/docs/en/skills`; read directly from the page's frontmatter table on 2026-12-23 (A-4) |
| Vite `base`, official Pages workflow, `pages: write` and `id-token: write`; Pages limits (1 GB, 100 GB/month soft, 10-minute timeout; the 10 builds/hour limit does not apply to custom Actions); custom 404 documented, SPA fallback and its status not | `vite.dev/guide/static-deploy.html`; GitHub Pages docs |
| MiniSearch `boost`, `prefix`, `fuzzy`, `processTerm` returning arrays, `toJSON`/`loadJSON`, no stemming or stopwords; silent on `storeFields` serialisation and on 10k-document performance | `lucaong.github.io/minisearch` |
| Fragments are not for distinct content; soft-404 mitigations | Google JavaScript SEO basics |
| `react-markdown` 10.1.0 safe by default, `skipHtml`, `urlTransform`; package versions and licences (minisearch 7.3.0 MIT, rehype-sanitize 6.0.0 MIT, yaml 2.9.1 ISC, stemmer 2.0.1 MIT) | npm README and `npm view` |
| Node runs `.ts` unflagged | Local test on 22.23.5; the 22.18 floor is the user's requirement |
| Rename rules: `renames["old"]` is a new name or `null`; entries are never removed or changed; an old name is never reused; a missing target is an error on Ubuntu | Research 4.4 (lines 245–247) and 1.5 |

## Assumptions (status as of the final review, 2026-12-23)

| # | Assumption | Status and impact |
| :- | :- | :- |
| A-1 | Phase A is in the repository: `marketplace.json` (`"plugins": []`), `check.mjs`, `tests/`, `validate.yml` (job `validate`, Node 22), `CODEOWNERS`, `dependabot.yml`, PR template, `CONTRIBUTING.md` with release and rollback rules, `SECURITY.md`, `CLAUDE.md`. | **Deferred.** Remote CI on `main` and the ruleset cannot be checked locally (research §7). Impact: blocks starting implementation, not approving this spec. |
| A-2 | The `stemmer` package (2.0.1, MIT) exports a pure Porter function usable from ESM. | **Accepted.** Existence and licence verified on npm; the API is checked in the first implementation step. Fallback: a small in-repo stemmer. Impact: the golden set decides. |
| A-3 | The entry-vs-`plugin.json` field precedence is only partly documented. | **Accepted.** `data-pipeline/AC-5` fixes the site's rule and warns on conflict. Impact: a warning, never a failure. |
| A-4 | `allowed-tools` is the skill field name. | **Verified** against `code.claude.com/docs/en/skills` (frontmatter table): "Accepts a space- or comma-separated string, or a YAML list", and the distribution table says plugin skills accept every field. Reflected in `data-pipeline/EC-21`. |
| A-5 | Pages offers no response-header control, and the meta CSP supports every directive in `ci-deploy/AC-8`. | **Deferred** to the e2e CSP check (`ci-deploy/AC-8`). Impact: if a directive is unsupported in a meta tag, the policy is trimmed; the sanitising and link rules do not depend on CSP. `frame-ancestors` is already known to be unavailable. |
| A-6 | `yaml` 2.x offers a bounded alias count and unique keys. | **Partly verified:** `maxAliasCount` (default 100) and `uniqueKeys` (default true) are in the yaml docs. The core-schema option name and the rejection of custom tags are checked at implementation. Impact: the 16 KiB frontmatter limit already bounds alias expansion. |
| A-7 | `react-markdown` 10, `rehype-sanitize` 6 and `remark-gfm` 4 compose as described. | **Deferred** to the hostile-corpus tests (`plugin-detail/AC-4` to AC-9). Impact: the requirements stand; only the wiring may change. |
| A-8 | `actions/deploy-pages` honours `concurrency` with `cancel-in-progress: false`. | **Accepted.** Worst case a queued deployment is dropped and a re-run fixes it. |
| A-9 | Pages caching headers are undocumented. | **Accepted.** The design does not rely on them (hashed names, reload recovery, `ci-deploy/EC-5`). |
| A-10 | A single maintainer reviews all plugin content. | **Accepted.** If that changes, revisit the publish guard and review process. |
| A-11 | MiniSearch accepts `tokenize` and `processTerm` per search call. | **Deferred** to the first implementation step. Fallback: two combined queries (raw prefix, stemmed). Impact: none on behaviour, the golden set proves it. |
| A-12 | Playwright and axe are acceptable dev dependencies. | **Resolved:** approved by the maintainer as development-only dependencies. |
| A-13 | The selected TypeScript supports `erasableSyntaxOnly` (introduced in 5.8; the option is listed in the TSConfig reference). | **Deferred** to the first implementation step. Impact: if absent, a lint rule forbids non-erasable syntax instead. |
| A-14 | Every change to a plugin's shipped files carries a new `plugin.json` version before it reaches `main` (research C7/C8; CI runs `check.mjs --require-base`; `CONTRIBUTING.md` exempts only `README.md`, `CHANGELOG.md`, `tests/`, `evals/`). | **Verified** in `validate.yml` (the step exists); remote CI on `main` stays unconfirmed with A-1. `updatedAt` follows the version, so an unbumped change does not move it (`data-pipeline/EC-24`). |

## Resolved questions (maintainer, 2026-12-23)

- **Q-1** Commands use the canonical GitHub `owner/repository` identifier from validated build configuration (`GITHUB_REPOSITORY`, pattern-checked in `data-pipeline/EC-1`, stored as `build.repository`). No component hardcodes it (`search-cards/AC-15`).
- **Q-2** Playwright and axe are approved as development-only dependencies (`ci-deploy/AC-15`).
- **Q-3** The shell-form toggle is deferred to V1.1. Superseded by revision 3: see `search-cards/AC-15`.
- **Q-4** (2026-12-23, revision 1) Atlas, Graphite and System themes with only the theme preference in `localStorage` (`search-cards/AC-24`); filters, five sort orders, Setup guide and footer in V1; plain CSS; default sort Newest when browsing and Relevance when searching; the default list shows plugins only; full Git history and a failing build on shallow checkouts; installation counts and ratings deferred.

## Open questions

None.

Blockers: none for approval. Implementation is blocked on A-1 (Phase A accepted: CI green on `main`, ruleset) and on the maintainer setting Pages source to GitHub Actions.

---

# Spec: Data pipeline
Spec ID: data-pipeline
Parent: marketplace-website
Created: 2026-12-23
Status: approved (2026-12-23)
Supersedes: none

## Problem and user
The site needs a catalogue, a search index and document files that are generated from repository files only. User: the maintainer, who wants no hand-edited catalogue. Package: `site/build/`.

## Goals / Non-goals
Goals: output is deterministic, safe to publish, and fails closed. Non-goals: a second catalogue, fetching other repositories, replacing `check.mjs` (the site refuses what the check would reject; `check.mjs` owns the rules).

## User stories
- **US-1** As the maintainer, I merge a plugin and the site shows it with nothing else to edit.
- **US-2** As the maintainer, I start with an empty marketplace and the site shows an honest empty state.
- **US-3** As a visitor, I see only public, intended content, with no secrets, emails or env values.
- **US-4** As a colleague, I open an old link to a renamed plugin and still arrive.

## Acceptance criteria (EARS)
- **AC-1** (US-1) WHEN the build runs on a checkout, the build script shall read only `.claude-plugin/marketplace.json`, the root `LICENSE` and the allowlisted paths below, for each entry whose `source` is `./plugins/<name>`, and shall query Git only through read-only `git log`, `git show` and `git rev-parse` (no shell) for the history of `.claude-plugin/marketplace.json` and of each plugin's `plugin.json` (AC-14).
- **AC-2** (US-1) WHEN the build runs twice on the same commit, the build script shall produce byte-identical output (sorted arrays, fixed key order, commit time instead of wall clock).
- **AC-3** (US-2) WHEN `plugins` is empty or `plugins/` is missing, the build script shall succeed and write an empty catalogue and an empty index.
- **AC-4** (US-1) WHEN a plugin, entry or component is added, edited or removed between two builds, the build script shall reflect it in the output, with no state kept between builds.
- **AC-5** (US-1) WHEN `plugin.json` and the marketplace entry define the same field with different values, the build script shall use `plugin.json` and log a warning. `plugin.json` is authoritative for `description`, `version`, `author`, `license`, `homepage`, `repository`, `keywords`, `dependencies`. The entry supplies `category`, `tags`, `displayName` and a fallback (A-3).
- **AC-6** (US-1) WHEN a plugin declares its own `version`, the build script shall publish that version, so a version change affects only that plugin's output.
- **AC-7** (US-1) WHEN a plugin has components, the build script shall discover them from `skills/<name>/SKILL.md`, `agents/*.md`, `commands/*.md`, `hooks/hooks.json`, `.mcp.json` and from the `plugin.json` keys `skills`, `commands`, `agents` (`./`-relative paths) and `hooks`, `mcpServers` (inline or `./`-relative file) [Verified: manifest reference].
- **AC-8** (US-3) IF any rule in the **Fail-closed** table (EC-1 to EC-14) is violated, THEN the build script shall fail with the file path and a short reason, and publish nothing.
- **AC-9** (US-3) The build script shall not read author or owner emails into any output.
- **AC-10** (US-3) The build script shall not read MCP `env` and `headers` values into any output; only the key names (`envKeys`, `headerKeys`) are published.
- **AC-11** (US-3) IF a string about to be published matches a publish-guard secret pattern (GitHub token prefixes `ghp_`, `github_pat_`; AWS `AKIA…`; `-----BEGIN … PRIVATE KEY-----`; Anthropic and OpenAI style `sk-…`; Slack `xox[baprs]-`), THEN the build script shall fail with the file path and pattern name, never the matched text. Gitleaks in CI stays the primary control; the guard is defence in depth.
- **AC-12** (US-1) WHEN the build script writes data files, it shall name `catalog`, `search-index` and each `docs/<plugin>` file with a content hash (first 8 hex characters of SHA-256), record each plugin's `docsFile` in the catalogue, and inject the two start-up names into `index.html`, so no manifest file exists to be cached stale.
- **AC-13** (US-4) WHEN the build runs, the build script shall copy `renames` into the catalogue and fail IF a chain does not end in a live plugin name or `null` within 8 hops, loops, or starts at a name that is also a live plugin. [Decision: N = 8, exported as `MAX_RENAME_HOPS` from the shared module so the build and the router agree. The number is a guard, not derived from data: the research forbids editing old `renames` entries, so each rename adds one entry and `a → b → c` keeps both; one lineage needing 8 renames is far beyond a young marketplace, the limit stops loops and abuse, and raising it is a one-line change. The map is only read by the site: the redirect rewrites a URL and never reads or alters installed-plugin state, which Claude Code resolves itself from the same `renames` map.]
- **AC-14** (US-1) WHEN the build runs, the build script shall, on the first-parent history of the built commit, set each plugin's `createdAt` to the committer date (UTC) of the oldest commit of the unbroken run in which `.claude-plugin/marketplace.json` lists the plugin or a name in its rename chain (AC-13), and `updatedAt` to the committer date of the oldest commit of the unbroken run in which the plugin's `plugin.json` (at the current path or at the path of any name in the chain) has the same `version` as the built commit, never earlier than `createdAt`. Meaning: `createdAt` and `updatedAt` are Git-derived version integration timestamps: the committer date of the commit that put the plugin in the catalogue, and of the commit that brought its current version onto `main`. They are not guaranteed publication times (a release can follow the merge, and a history rewrite changes them). [Decision, after comparing two methods: path history of the plugin directory would move `updatedAt` on any file change, including documentation and unreleased edits, and a plain `--follow` breaks at a directory rename. The version rule is already enforced (A-14), Claude Code itself updates users only on a new version (research, "Versions and updates"), and first-parent history gives the landing date for squash, rebase and merge-commit pull requests alike. Tested locally on 2026-12-23: branch commits dated 5 and 6 January merged on the 10th gave 10 January; a documentation-only commit and a source change without a version bump did not move `updatedAt`; a rename with a version bump did.]
- **AC-15** (US-3) WHEN the root `LICENSE` has a first non-empty line that matches an entry of a fixed table of known headers (initially `MIT License` to `MIT`, `Apache License` followed by `Version 2.0` to `Apache-2.0`, `ISC License` to `ISC`), the build script shall write that SPDX identifier to `marketplace.license`; otherwise it shall omit the field. No component hardcodes a licence name.

## Edge cases
| ID | Situation | Behaviour | AC |
| :- | :- | :- | :- |
| EC-1 | Plugin or marketplace name fails `^[A-Za-z0-9._-]+$`, or `GITHUB_REPOSITORY` fails `^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$` (checked before any path or command is built from it) | Fail | AC-8 |
| EC-2 | Entry `source` is not `./plugins/<name>`, or directory, entry and manifest names differ (research C2, C3) | Fail | AC-8 |
| EC-3 | Duplicate ID, or two slugs collide within a plugin and type (`[a-z0-9._-]`, other characters become `-`, runs collapsed) | Fail, both paths shown | AC-8 |
| EC-4 | Invalid JSON, invalid UTF-8, or invalid frontmatter (parsed with `yaml` core schema, custom tags rejected, bounded aliases, 16 KiB limit; A-6) | Fail | AC-8 |
| EC-5 | Unsupported component declaration (absolute path, `..`, object for `agents`, `"."` for skills, unknown shape) | Fail: "unsupported component declaration" | AC-8 |
| EC-6 | Path resolves outside the plugin directory by `realpath` | Fail | AC-8 |
| EC-7 | A symbolic link anywhere under `plugins/` (`lstat`; research C5) | Fail | AC-8 |
| EC-8 | A path is not a regular file (device, FIFO, socket) | Fail | AC-8 |
| EC-9 | Dot-directories other than `.claude-plugin`, `.env*`, `*.pem`, `*.key`, `node_modules`, `tests`, `evals` are referenced; a reference into `tests/` or `evals/` is an error (research C6) | Never read; fail | AC-8 |
| EC-10 | More than 100 plugins, 200 components per plugin, or 50 docs files per plugin | Fail with the number reached | AC-8 |
| EC-11 | A JSON file over 64 KiB | Fail | AC-8 |
| EC-12 | An MCP URL that fails parsing | `transport: "unknown"`, no host (a URL with userinfo, path or query is reduced to its host) | AC-10 |
| EC-13 | `homepage`, `repository` or an author or owner `url` is not an `https:` URL | Value dropped, warning | AC-5 |
| EC-14 | `lspServers`, `outputStyles`, `workflows`, monitors or `bin/` present | Not indexed; note in `declared.notes` | AC-7 |
| EC-15 | A Markdown file over 256 KiB | Truncated at 256 KiB, `truncated: true` | AC-1 |
| EC-16 | Missing optional metadata (description, author, licence, version, README) | Warning and omitted field; `check.mjs` owns the required rules | AC-5 |
| EC-17 | Control characters, over-long strings | Control characters stripped (except `\n`, `\t` in Markdown), NFC; names cap 100, descriptions 1,000, other fields 500 characters; truncation warned | AC-2 |
| EC-18 | `SKILL.md` without frontmatter | Name from directory, description omitted, warning | AC-7 |
| EC-19 | Non-ASCII text | Stored intact; non-English stemming is out of scope | AC-2 |
| EC-20 | A rename `a → b` and later `b → c` | Both entries stay; the chain is valid | AC-13 |
| EC-21 | Skill `allowed-tools` is a string (space- or comma-separated, with spaces allowed inside parentheses, e.g. `Bash(git add *) Bash(git status *)`) or a YAML list [Verified: skills docs] | Normalised to `string[]` by a parenthesis-aware split | AC-7 |
| EC-22 | The checkout is shallow (`git rev-parse --is-shallow-repository` prints `true`) or is not a Git repository | Fail: "full history required"; nothing is published (a shallow clone otherwise returns one commit's date for every plugin; tested) | AC-14 |
| EC-23 | A plugin was renamed (`renames` chain, possibly several hops) | Entries and `plugin.json` paths of every name in the chain are searched, so the dates survive the rename | AC-14 |
| EC-24 | A commit changes only `README.md`, `CHANGELOG.md`, `tests/` or `evals/`, or changes other files without a version bump | `updatedAt` does not move (the displayed date is the last published version) | AC-14 |
| EC-25 | No commit lists the plugin yet (new, uncommitted), or a date is after `build.committedAt` | Use `build.committedAt` (clamped), and warn | AC-14 |
| EC-26 | `plugin.json` is missing, unparsable or has no `version` at an older commit | That commit ends the run (it counts as a different version) | AC-14 |

**Allowlist (verbatim from the draft):** the build reads only these paths for each plugin `<p>`.

| Path | Use |
| :- | :- |
| `.claude-plugin/marketplace.json` | Marketplace data, entries, `renames` |
| `LICENSE` (repository root) | First line only, for the SPDX identifier |
| `plugins/<p>/.claude-plugin/plugin.json` | Plugin manifest |
| `plugins/<p>/README.md`, `CHANGELOG.md` | Documents |
| `plugins/<p>/docs/**/*.md` | Documents (at most 50 files, depth 3) |
| `plugins/<p>/skills/<s>/SKILL.md` | Skill |
| `plugins/<p>/agents/*.md`, `commands/*.md` | Agents and commands |
| `plugins/<p>/hooks/hooks.json`, `.mcp.json` | Hooks and MCP declarations |
| Paths named by `plugin.json` component keys (AC-7), under the same rules | As declared |

## Non-functional requirements
Scale target: up to 100 plugins and 1,000 components, 5 MB of indexed text. Verified by building the benchmark corpus in an integration test, which includes 100 plugins with 20 versions each in generated history; the whole build, dates included, stays under 30 s [Decision: initial budget]. Dependencies are limited to `yaml`, `remark-parse`/`remark-gfm` and the unified/mdast helpers used for plain-text extraction (`ci-deploy/AC-15`).

## Dependencies and rollout
First in the rollout order. It provides the catalogue contract to every other sub-feature. The search index itself is built by the same script and specified in `search-cards/AC-12`.

## Verification
| AC | Level | Where | Fixture |
| :- | :- | :- | :- |
| AC-1 | integration | `site/tests/build/` | Generated repo with canary files in `.env`, `tests/`, `evals/`, `node_modules/`; search `dist/` for canaries; a 300 KiB README (EC-15) |
| AC-2 | integration | same | Same fixture built twice; compare bytes; control characters, over-long strings and Ukrainian text (EC-17, EC-19) |
| AC-3 | integration | same | `plugins: []`, and no `plugins/` directory |
| AC-4 | integration | same | Add, edit, remove an entry |
| AC-5 | integration | same | Entry and `plugin.json` that disagree; non-`https` `homepage`; missing optional fields (EC-13, EC-16) |
| AC-6 | integration | same | Plugins at `1.2.0` and `0.4.1`; bump one |
| AC-7 | integration | same | One plugin per layout and key form; `lspServers`; `SKILL.md` without frontmatter; `allowed-tools` as string and as list (EC-14, EC-18, EC-21) |
| AC-8 | integration | same | One generated fixture per EC-1 to EC-14, each with a valid neighbour |
| AC-9 | integration | same | `x@y.z` in author fields; search `dist/` |
| AC-10 | integration | same | `SECRET-ENV-VALUE` in `env` and `headers`; URL with userinfo; an unparsable URL (EC-12) |
| AC-11 | integration | same | Fake `ghp_…` token in a README |
| AC-12 | integration | same | Rebuild with one changed byte; names change; `index.html` references match |
| AC-13 | integration | same | `a→b→c`, a loop, a 9-hop chain, a dangling target, an old name reused |
| AC-14 | integration | same | Generated Git repository with fixed dates: a merge-commit pull request, a squash commit, a rebase-merged commit, a documentation-only commit, a source change without a bump, a rename with a bump (two hops), a rollback with a higher patch version; byte-identical rebuild; EC-22 (`--depth 1` and no `.git`), EC-25 and EC-26 |
| AC-15 | integration | same | Root `LICENSE` fixtures: MIT, Apache-2.0, ISC, an unknown text, none; grep of `site/src/` for a hardcoded licence name |

## Untrusted inputs
All plugin content (see Inputs and provenance). Handling: allowlist reads, `realpath` and `lstat` checks, size and count limits, publish guard, text-only output, no execution.

## Open questions
None.

---

# Spec: Search and result cards
Spec ID: search-cards
Parent: marketplace-website
Created: 2026-12-23
Status: approved (2026-12-23)
Supersedes: none

## Problem and user
A developer types a natural request such as "I need a skill for reviewing pull requests" and expects matching cards and a copyable install command. Package: `site/src/`, plus `site/src/shared/` (imported by the build too).

## Goals / Non-goals
Goals: relevant, deterministic results; correct commands; honest states. Non-goals: semantic matching (the site never claims it), non-English stemming and stopwords (English only), grouping or deduplication of a plugin and its components.

## User stories
- **US-1** As a developer, I type a request in plain words and see matching cards ranked by relevance.
- **US-2** As a developer, I misspell a word ("reveiw") and still get the right results.
- **US-3** As a developer, I start typing ("docu", "reviewi") and see matches for "documentation" and "reviewing".
- **US-4** As a developer, I copy an install command from a card.
- **US-5** As a developer, I see that a skill installs with its plugin.
- **US-6** As a keyboard or screen-reader user, I can do all of this.
- **US-7** As a visitor, I narrow and sort the catalogue, pick a light, dark or system theme, and find the repository, documentation and licence.

## Acceptance criteria (EARS)
Search ids:
- **AC-1** (US-1) WHEN the user types, the search UI shall update the results after a debounce of at most 100 ms, without submitting a form.
- **AC-2** (US-1) WHEN "Show more" is activated, the search UI shall append the next 20 cards after the first 20, in rank order.
- **AC-3** (US-1) The app and the build script shall import one `analyze` export (the single analysis module). Steps in order: NFKC; split camelCase and letter-digit boundaries; lowercase; split on non-letters/numbers, also emitting the joined form when the token had `-`, `_`, `.` or `/`; remove Latin diacritics; drop tokens under 2 characters (digits kept); drop stopwords; stem (Porter, `stemmer`).
- **AC-4** (US-1) WHEN a query contains request phrasing such as "I need a skill for", the search UI shall drop the stopwords in the shared list and keep the type words `skill`, `agent`, `command`, `hook`, `plugin`, `mcp`, `server`.
- **AC-5** (US-1) WHEN a query has several terms, the search UI shall combine them with `OR` and rank by the BM25 sum with these field boosts: `name` 5, `keywords` 3, `description` 2.5, `plugin` 1.5, `meta` 1, `body` 1. [Decision: initial values; changed only together with the golden set.]
- **AC-6** (US-2) WHEN a term has 4 to 7 characters, the search UI shall allow 1 edit; with 8 or more characters, 2 edits; with 1 to 3 characters, none.
- **AC-7** (US-3) WHEN the last term has at least 2 characters, the search UI shall match it as a prefix of the unstemmed form and also match its stemmed form, with no stemming applied to the prefix match. Earlier terms are matched stemmed only. [Decision: the index stores the normalised raw form and the stem of every token, so "docu" reaches "documentation" and "reviewi" reaches "reviewing". Prefix and fuzzy weights start at 0.35 and 0.2 and are tuned through the golden set. A-11.]
- **AC-8** (US-1) WHEN a query contains `code-review`, `code_review`, `code review` or `codeReview`, or an inflection such as "reviews", "reviewing" or "reviewed", the search UI shall return the same top result as the base form.
- **AC-9** (US-1) IF the query is empty, one character, only stopwords, only punctuation or only whitespace after analysis, THEN the search UI shall run no search and show the plugin cards in the selected sort order (AC-20; default Newest), 20 at a time, filtered by the active filters (AC-21; without an explicit Type, browsing lists plugins only).
- **AC-10** (US-1) The search UI shall truncate a query to 200 characters before processing and show the truncated text.
- **AC-11** (US-1) WHEN the sort is Relevance, the search UI shall order results by score descending, then type (plugin, skill, agent, command, hook, mcp), then name, then ID, and drop results below 15% of the top score. [Decision: initial cut-off.] Ten runs and a rebuild from the same commit shall give identical ID order.
- **AC-12** (US-1) WHEN the build script writes the search index, it shall use the shared MiniSearch options module, configure no `storeFields`, index one document per plugin and per component from the fields in the Index table, cap each `body` at 20,000 characters of plain text (link text, alt text, headings, lists, tables and code kept; raw HTML, link targets, image URLs and frontmatter dropped), and write `JSON.stringify` of the instance. The app shall load it with `loadJSON` and the same options. [Verified: MiniSearch is silent on serialising stored fields, so display data comes from `catalog.json`.]
- **AC-13** (US-4) Every result card shall show the type as text, the name, the parent plugin name (components only), a description limited to 3 lines, the parent plugin version, the author name, up to five keywords and "Updated <date>" (the plugin's `updatedAt`, UTC, `MMM d, yyyy`), and shall highlight matched terms in name and description with `<mark>` created as React text nodes.
- **AC-14** (US-5) WHEN a card is a component, the app shall show the parent plugin's install command and text that the component installs with that plugin, and shall show no command that names a skill, agent, hook or MCP server as an install target.
- **AC-15** (US-4) The app shall show every install step for two places of use, chosen by two toggle buttons with "Terminal" selected first. Terminal: the `/plugin` menu (add the `<owner>/<repo>` marketplace, browse, choose the plugin and scope), `/reload-plugins`, a check under Installed, and the shortcut commands `/plugin marketplace add <owner>/<repo>` and `/plugin install <plugin>@<marketplace>`. Chat panel: `/plugins`, the `<owner>/<repo>` source, the Install button and a new session. The plugin, marketplace and `<owner>/<repo>` values are taken from the catalogue (`build.repository`) and never from literals in components. A card shall copy the in-session install command. The `--marketplace` option is not used.
- **AC-16** (US-4) WHEN "Copy" is activated, the app shall write exactly the displayed command, without a trailing newline, to the clipboard and show "Copied" for 2 seconds through a polite live region.
- **AC-17** (US-4) IF `navigator.clipboard` is missing or rejects, THEN the app shall select the command text and show a message to press Ctrl/Cmd+C.
- **AC-18** (US-1) The app shall mirror the query as `#/?q=<url-encoded text>` without adding a history entry per keystroke, and opening that URL shall run the query.
- **AC-19** (US-1) The app shall not insert query text into the URL path or into the DOM as HTML, and shall generate clipboard text from validated names only, never from Markdown content.
- **AC-20** (US-7) The search UI shall offer one sort control with Relevance, Newest, Recently updated, Name A–Z and Name Z–A. Relevance is disabled while no query is active. Newest orders by `createdAt` descending, Recently updated by `updatedAt` descending, and the name orders by name (case-insensitive); ties break by type (AC-11 order), name, then ID, and a component uses its plugin's dates. The default is Newest without a query and Relevance with one; the choice is kept in memory, per mode.
- **AC-21** (US-7) The search UI shall apply filters after the search: Type (multiple choice: Plugins, Skills, Agents, Commands, Hooks, MCP, and All, which selects every type), Keywords and Authors (multiple choice; a result matches a group when it has any selected value, and every group must match). Keyword values are the plugin's `keywords` and `tags`, the author value is `author.name`, and components inherit both. Type has no explicit selection at first. Without a query and without an explicit Type, the list shows plugins (the Type control reads Plugins); with a query and without an explicit Type, the search covers every type (the control reads All). An explicit Type selection of one or more types, including All, constrains browsing and search alike (an explicit selection is exact: unchecking every type lists nothing and shows the empty-marketplace panel of EC-2), and the other filter groups always apply. Each option shows a count computed with the other groups applied, and the Type counts count every document. "Clear all" and the "Clear filters" action remove every Keyword and Author, check every type (All) so that every entry is listed, never select Plugins alone, and keep the query; Clear all is disabled when that cleared state is current. The first view after load stays plugin-first (no explicit Type). Any filter change resets the list to 20 cards. Filters are kept in memory, not in the URL.
- **AC-22** (US-6) WHILE the viewport is narrower than 1024 px, the filters shall sit behind a toggle button with `aria-expanded`, `aria-controls` and the count of active filters, opening the in-flow panel of the approved design (no modal); from 1024 px they are always visible beside the results.
- **AC-23** (US-4) The header shall hold a "Setup guide" disclosure showing the marketplace step of AC-15 for both places of use, with copy controls; it shall close on Escape (focus returns to its button) and on route change.
- **AC-24** (US-7) The app shall offer Light (Atlas), Dark (Graphite) and System themes. WHEN nothing is stored, the theme follows `prefers-color-scheme` (System) and updates when it changes. The control is one icon button that switches between Light and Dark, with no separate System control. WHEN the chosen theme differs from the system preference, the app shall store only `atlas` or `graphite` under one fixed `localStorage` key; WHEN it equals the system preference, the app removes the key, which is System. The stored value is validated against those two values on read, every storage access is in `try/catch` (memory fallback), and the theme is applied before first paint by a same-origin script file in `<head>` (compatible with `script-src 'self'`).
- **AC-25** (US-7) The footer shall show the brand, a link to the GitHub repository, a link to the repository `README.md` labelled Documentation, and a link to the root `LICENSE` labelled with `marketplace.license` (the label "License" when the field is absent). All URLs are built from `build.repository` and `build.commit` and carry `rel="noopener noreferrer"`.
- **AC-26** (US-7) Every static UI string, including accessibility labels, page metadata and error messages, shall be defined in one typed file, `site/src/i18n.ts`; catalogue content shall stay in the generated data, and no i18n dependency shall be added.

States (parametrised): WHILE the app is in a state listed in EC-1 to EC-5, the app shall show that state's content.

## Edge cases
| ID | Situation | Behaviour | AC |
| :- | :- | :- | :- |
| EC-1 | **Loading** | Indicator with an accessible name; input present and disabled; after 10 s it becomes the error state | AC-1 |
| EC-2 | **Empty catalogue, or no type selected** | A dedicated panel with a decorative illustration, the title "Something great is coming.", the text "The marketplace is just getting started." and "New plugins, skills and agents will appear here as they are published.", and an "Explore on GitHub" link to the repository; the filter panel stays visible with disabled controls; search input disabled with an explanation; no placeholder entry | AC-9 |
| EC-3 | **No matching results** | Only when a selected type, keyword or author filter or an active query matches nothing (not when no type is selected, which shows EC-2): "No matching results", "Try adjusting your search or removing some filters.", a "Clear filters" action when a filter is selected and a "Clear search" action when a query is active (Clear filters keeps the query) | AC-1, AC-21 |
| EC-4 | **Error** (network, non-200, invalid JSON, unsupported `schemaVersion`, HTTP 429) | Plain message, failing file name, Retry that reloads data without a full page reload, repository link; no stack trace. If a hashed data file returns 404 (stale `index.html`), Retry reloads the page | AC-1 |
| EC-5 | **JavaScript disabled** | `<noscript>` message with a link to the README | AC-1 |
| EC-6 | Query has regex or HTML characters | Plain text, escaped on display | AC-19 |
| EC-7 | A query matches 500 documents | First 20, then "Show more" | AC-2 |
| EC-8 | Same skill name in two plugins | Both listed; the card names its parent | AC-13 |
| EC-9 | Clipboard blocked in a non-secure context | Selection fallback | AC-17 |
| EC-10 | Hook or MCP card | Shows event or transport as secondary text and the declared-metadata notice text (`plugin-detail/AC-11`) | AC-13 |

**Index fields:** `name` (name, display name); `keywords` (keywords, tags, category, plus the parent plugin's); `description`; `plugin` (components only); `meta` (tools, model, hook event, matcher, transport, command, author name, type name); `body` (README, docs and CHANGELOG for a plugin; the document for a skill, agent or command).

## Non-functional requirements
- Search: p95 at most 50 ms over 500 queries on 1,000 synthetic components with 2,000 characters of body each (Node proxy); no more than 50 ms of main-thread work per keystroke. MiniSearch documents no figure at this scale, so this is measured. Verified by a benchmark test (integration, `site/tests/build/`).
- Accessibility (WCAG 2.2 AA; 4.1.1 no longer exists): keyboard only, logical tab order equal to rank order, visible focus not obscured, text alternatives, no colour-only meaning (type is text), contrast 4.5:1 text and 3:1 UI, pointer targets at least 24 × 24 px (also no dragging), reflow at 320 px and 200% zoom, result count in a polite live region (debounced), a visible label on the `type="search"` input, autofocus on desktop pointers only, `prefers-reduced-motion`, `<html lang="en">`. Verified by `@axe-core/playwright` scans of the home, results, empty, no-results, error and not-found views (e2e), plus the manual checks in `ci-deploy`.
- Copy buttons have an accessible name that includes the plugin ("Copy install command for `<name>`"). Verified by an e2e role-name assertion.
- Both themes: the axe scans run in Atlas and Graphite; a unit test computes WCAG contrast for the token pairs used in `tokens.css` (4.5:1 text, 3:1 control borders and focus rings); an e2e test finds no horizontal scroll and the expected grid and filter layout at 320, 640, 1024, 1150 and 1280 px and at 200 % zoom. A failing token pair is a design change and needs the maintainer's approval.
- Honest hint near the input: search matches keywords and typos, not meaning (wording is for the UI/UX stage). Verified manually at the UI/UX review.
- No visible string or metadata written for the site says "AI-powered", "smart", "semantic" or "understands" (checked on site-authored UI strings and `index.html` metadata only, not on plugin-authored content or bundled third-party code). Verified by a CI string scan (integration).

## Dependencies and rollout
After `data-pipeline`, with `ci-deploy`'s `site` job in place. Reuses the card component for the default list.

## Verification
| AC | Level | Where | Fixture |
| :- | :- | :- | :- |
| AC-1 | e2e | `site/tests/e2e/` | Built fixture catalogue, served from `/alona-s-ai-marketplace/`; each EC state forced, including a 404 on a hashed data file (EC-4) |
| AC-2 | e2e | same | 45 matching fixture plugins |
| AC-3 | unit | `site/tests/unit/analyze` | Both consumers import one export |
| AC-4 | unit | same | Golden: "I need a skill for reviewing code" returns the code-review skill in the top 3 |
| AC-5 | unit | `site/tests/unit/search` | Golden: exact name first; description phrase top 3; README-only and `SKILL.md`-body-only terms found |
| AC-6 | unit | same | Golden: "reveiw" equals "review" |
| AC-7 | unit | same | Golden: "docu", "revie", "reviewi" each return the documentation or review fixture |
| AC-8 | unit | same | Golden: separator and inflection variants |
| AC-9 | e2e | `site/tests/e2e/` | Empty, "a", "the and", "!!!" queries; empty catalogue; default order Newest; plugin cards only |
| AC-10 | unit | `site/tests/unit/search` | 250-character query |
| AC-11 | unit | same | Repeated runs; rebuilt index |
| AC-12 | integration | `site/tests/build/` | Fixture catalogue; `loadJSON` round trip; benchmark corpus p95 ≤ 50 ms |
| AC-13 | e2e | `site/tests/e2e/` | Description `<img src=x onerror=alert(1)>` renders as inert text |
| AC-14 | e2e | same | A skill card; scan all views for install commands |
| AC-15 | e2e | same | Plugin `p`, marketplace `m`, repository `o/r`; a second repository value proves nothing is hardcoded; grep of `src/` for the owner and repository literals |
| AC-16 | e2e | same | Clipboard read-back; live region text |
| AC-17 | e2e | same | `navigator.clipboard` removed or rejecting |
| AC-18 | e2e | same | Type, then Back from a detail view |
| AC-19 | unit | `site/tests/unit/` | Query `<b>x</b>`; command generated from hostile name fixture (rejected by the build) |
| AC-20 | unit, e2e | `site/tests/unit/`, `site/tests/e2e/` | Fixture catalogue with known dates, equal dates and a component; each order; Relevance disabled without a query |
| AC-21 | unit, e2e | same | Fixture with shared keywords and authors; counts with other groups applied; Clear all; page reset; no explicit Type: plugins when browsing, every type when searching; explicit Type selections (one, several or none) constrain both exactly, and Clear all checks every type; Clear all restores the initial state |
| AC-22 | e2e | `site/tests/e2e/` | Viewports 1023 and 1024 px; ARIA attributes; active count |
| AC-23 | e2e | same | Open, Escape, focus return, route change; clipboard read-back |
| AC-24 | e2e | same | `colorScheme` emulation both ways with a live change; stored choice after reload;  storage blocked; choosing the system's own theme removes the key; a hostile stored value; no flash (theme set before first paint) |
| AC-25 | e2e | same | Fixture repository and commit; `LICENSE` present and absent |
| AC-26 | unit | `site/tests/build/i18n.test.ts` | Parses every source file; hardcoded text in JSX, a label or an error message fails |

## Untrusted inputs
Query text, and catalogue strings that originate in plugin files. Handling: React text nodes only, a 200-character cap, and clipboard text built from validated names (AC-19).

## Open questions
None.

---

# Spec: Plugin detail
Spec ID: plugin-detail
Parent: marketplace-website
Created: 2026-12-23
Status: approved (2026-12-23)
Supersedes: none

## Problem and user
A cautious developer wants to read a plugin's README and component documents, see what it declares (hooks, MCP servers, tools), and share a link. Plugin text is untrusted. Package: `site/src/`.

## Goals / Non-goals
Goals: safe rendering; declared metadata clearly distinguished from guarantees; deep links that survive reloads and renames. Non-goals: images, remote content, indexable per-plugin pages, minimum Claude Code version display, a service worker (an offline reload shows the browser's own page), per-link social previews (every deep link shows the home page's metadata because the fragment never reaches the server).

## User stories
- **US-1** As a developer, I open a plugin and read its README and each component's document before installing.
- **US-2** As a cautious developer, I see which hooks, MCP servers and tools a plugin declares, and I am told this is not a guarantee.
- **US-3** As a colleague, I open a shared link and land on the same plugin or component.
- **US-4** As a developer with an old link, I reach the renamed plugin or learn that it was removed.

## Acceptance criteria (EARS)
- **AC-1** (US-1) WHEN a plugin detail opens, the app shall show name, description, version, author (and a valid author URL), licence, components grouped by type (empty groups omitted), a source link at the built commit, and the installation steps (setup command first, install command second, each with its own copy button). Absent optional fields are omitted, never shown as "undefined" or "null".
- **AC-2** (US-1) The app shall render the README when present (otherwise "no README is provided"), and shall open each component document, `docs/**` file and `CHANGELOG.md` on demand, collapsed by default, with native disclosure semantics.
- **AC-3** (US-1) The app shall not render YAML frontmatter as Markdown and shall show the documented fields (`name`, `description`, `model`, `tools`, `disallowedTools`, `allowed-tools`, `disallowed-tools`, `version`, `license`) as a labelled list of text.
- **AC-4** (US-1) The Markdown renderer shall use `react-markdown` 10.x with `skipHtml` set to `true` and without `rehype-raw`, and shall load only when a detail view opens.
- **AC-5** (US-1) The Markdown renderer shall run `rehype-sanitize` 6.0.0 with a schema narrower than its default: no `img`, `iframe`, `script`, `style`, `form`, `input` (except disabled GFM task-list checkboxes), `svg`, `math`; no `style`, `class`, `id` or event-handler attributes.
- **AC-6** (US-1) The app shall not use `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write` or `eval`/`new Function`, and the lint rules (`no-danger` and `no-restricted-syntax`) shall fail the build on use.
- **AC-7** (US-1) The link renderer (a custom `a` component plus `urlTransform`) shall allow only `https:` and `mailto:`, and shall render every other link as plain text without a link: `javascript:`, `data:`, `vbscript:`, `http:`, `file:`, and fragment-only links (`#section`), because the fragment belongs to the router.
- **AC-8** (US-1) The link renderer shall resolve a relative link against the document's directory inside the plugin, keep it only if it stays inside the plugin directory, and then convert it to a GitHub blob/tree URL at `build.commit`; otherwise it shall render plain text. Every external link shall carry `rel="noopener noreferrer"` and open in the same tab.
- **AC-9** (US-1) The Markdown renderer shall replace images by their alt text and load no remote image, font, script or style; frontmatter and metadata values shall be rendered as text through React, and metadata URLs (`homepage`, `repository`, author URL) shall be re-validated as `https:` before becoming an `href`.
- **AC-10** (US-2) The app shall show a "Declared by this plugin" section listing, where present: hook events with matcher, type and command as declared; MCP servers with name, transport, command or host, and env and header **key names only**; agent `tools`, `disallowedTools`, `model`; skill tools (`allowed-tools`, shown as "tools declared by the skill" [Verified: skills docs]); dependencies; prerequisites.
- **AC-11** (US-2) The section shall begin with this notice (FR-39, verbatim in meaning): the content is metadata the plugin declares in its own files, taken from the repository at the built commit; it has not been executed, tested or audited by this site and is not a security guarantee. The section shall not use the words "safe", "verified", "secure" or "trusted".
- **AC-12** (US-2) The app shall take prerequisites from the README section titled "Prerequisites" or "Requirements", and otherwise show "No prerequisites listed in README".
- **AC-13** (US-3) WHEN a deep link `#/plugin/<plugin>` or `#/plugin/<plugin>/<type>/<name>` is opened, including by a hard reload on a project-site base path, the router shall show that plugin and, for a component link, open its document and move focus to its heading.
- **AC-14** (US-4) WHEN the route's plugin name is a key of `renames`, the router shall follow the chain up to `MAX_RENAME_HOPS` (8) hops with loop detection, using only the catalogue's `renames` map, replace the URL with the final plugin name and show a one-time notice "Renamed from `<old>`", or, IF the chain ends in `null`, show "This plugin was removed" with a link to home.
- **AC-15** (US-3) IF the plugin name is unknown, THEN the app shall show Not found with a link to home and set `<meta name="robots" content="noindex">`; IF only the component is unknown, THEN the app shall open the plugin with the notice "Component not found" and no `noindex`.
- **AC-16** (US-1) WHEN the route changes, the app shall move focus to the new view's `h1` (or a `tabindex="-1"` container) and set `document.title` to `<Plugin> · <BRAND>` (`Not found · …` for unknown routes), and rendered document headings shall be shifted below the page's `h1`/`h2` with no skipped levels.

## Edge cases
| ID | Situation | Behaviour | AC |
| :- | :- | :- | :- |
| EC-1 | Plugin has hooks only, no README | Shows what exists, a "no README" notice, no empty headings | AC-1 |
| EC-2 | README is truncated at 256 KiB | The view says so and links to the source | AC-2 |
| EC-3 | Hostile Markdown (`<script>`, `<img onerror>`, `<iframe>`, `[x](//evil)`, `JaVaScRiPt:` links, auto-linked URLs, SVG, HTML comments, nested HTML) | No executable element, no non-`https:`/`mailto:` link, no remote image | AC-4 to AC-9 |
| EC-4 | `../../../etc/passwd` or `../other-plugin/README.md` in a README | Plain text; `./docs/setup.md` becomes a GitHub URL | AC-8 |
| EC-5 | Hook command over 500 characters | Scrolling container; truncated with "truncated" and a source link | AC-10 |
| EC-6 | Plugin declares kinds the site does not list | The view notes that the plugin contains more than is listed (`declared.notes`) | AC-10 |
| EC-7 | Renamed twice (`a → b → c`) | Old link `a` reaches `c` | AC-14 |
| EC-8 | A lazy Markdown chunk or a `docs/<plugin>.<hash>.json` file returns 404 (page loaded before a deployment) | Message with a "Reload page" action that runs `location.reload()`; no raw error | AC-2 |
| EC-9 | A hand-made catalogue has a rename loop or a chain over 8 hops (the build would have failed) | Not found view, no redirect | AC-14 |

## Non-functional requirements
Accessibility as in `search-cards` (semantic lists, tables with header cells, code blocks; language declared), verified by axe on a detail view (e2e). The detail view loads one plugin's document file, not all, verified by recorded requests (e2e).

## Dependencies and rollout
After `search-cards` (shares the card and router shell). The hostile-Markdown corpus is the verification fixture for AC-4 to AC-9. Residual risks: misleading *text* from an author can still appear (the site states provenance and the notice); a hook can call a script that does more than its declaration shows (research C6 notes the check does not analyse scripts).

## Verification
| AC | Level | Where | Fixture |
| :- | :- | :- | :- |
| AC-1 | e2e | `site/tests/e2e/` | Fixture plugin with and without optional fields |
| AC-2 | e2e | same | README, skill, changelog; 300 KiB README |
| AC-3 | e2e | same | `SKILL.md` with frontmatter |
| AC-4 | unit | `site/tests/unit/markdown` | Hostile corpus; bundle split check |
| AC-5 | unit | same | Hostile corpus |
| AC-6 | integration | lint run in `site` job | A fixture violation proves the rule fails |
| AC-7 | unit | `site/tests/unit/markdown` | Hostile corpus, fragment links |
| AC-8 | unit | same | Escaping and in-plugin relative links |
| AC-9 | unit | same | Image, remote URL, `javascript:` homepage in metadata |
| AC-10 | e2e | `site/tests/e2e/` | Plugin with hooks, MCP (`SECRET-ENV-VALUE` in env), agent tools |
| AC-11 | e2e | same | Text search of the section for forbidden words |
| AC-12 | integration | `site/tests/build/` | READMEs with and without the headings |
| AC-13 | e2e | `site/tests/e2e/` | Cold load and hard reload under the base path |
| AC-14 | e2e | same | Two-hop chain, `null` end, loop (build fails first; the router test uses a hand-made catalogue) |
| AC-15 | e2e | same | Unknown plugin; removed component |
| AC-16 | e2e | same | Route changes; focus and title assertions |

## Untrusted inputs
README, `SKILL.md`, agent and command bodies, hook and MCP declarations, frontmatter values and metadata URLs. Handling: sanitised Markdown, an `https:`/`mailto:` link policy, no HTML, no remote loading, text-only metadata, no execution.

## Open questions
None.

---

# Spec: CI and deployment
Spec ID: ci-deploy
Parent: marketplace-website
Created: 2026-12-23
Status: approved (2026-12-23)
Supersedes: none

## Problem and user
The site must build and deploy on its own after validation, without weakening the research's CI posture. User: the maintainer. Files: `.github/workflows/validate.yml`, `site/`, root `.gitignore`.

## Goals / Non-goals
Goals: a site that rebuilds on every push to `main` after validation; least-privilege deploy; a build that refuses unsafe or oversized output. Non-goals: custom domain, a service worker, analytics, anything that edits the repository or Claude Code's update settings (root `CLAUDE.md`).

## User stories
- **US-1** As the maintainer, I merge to `main` and the site deploys after validation passes.
- **US-2** As the maintainer, a pull request that breaks the site cannot merge, and it never deploys.
- **US-3** As a visitor, the site loads nothing from third parties and stores nothing except my theme choice.

## Acceptance criteria (EARS)
- **AC-1** (US-1) The workflow shall add a `site-build` job (build only, no `needs`, so its result shows even when `validate` fails), a `site` job (type-check and tests, `needs: validate`) and a `deploy` job (`needs: [validate, site-build, site]`) to the existing `validate.yml`, without path filters, and `deploy` shall run only for `push` to `refs/heads/main`.
- **AC-2** (US-2) WHEN the trigger is a pull request, the workflow shall build and test the site and shall not deploy; IF `validate` fails, THEN no deployment shall happen.
- **AC-3** (US-1) The workflow shall grant `pages: write` and `id-token: write` only to the `deploy` job, keep `contents: read` as the default, use no secrets and no `pull_request_target`, and pin every action by full commit SHA (`configure-pages`, `upload-pages-artifact`, `deploy-pages` are the official actions; current versions chosen at implementation [Verified: the two guides list different majors]).
- **AC-4** (US-1) The `deploy` job shall use `environment: github-pages` and `concurrency: pages` with `cancel-in-progress: false` (A-8), and shall deploy the artifact built by the `site-build` job from the same `github.sha`, with no second build.
- **AC-5** (US-2) The ruleset's required checks shall include the `site-build` and `site` jobs (research A5; a manual setting).
- **AC-6** (US-1) The `site-build` and `site` jobs shall each check out the full history (`fetch-depth: 0`; `data-pipeline/AC-14`) and shall run Node `>=22.18` (`engines` in `site/package.json` and a `node-version` in the workflow that resolves to 22.18 or later), `npm ci` against a lockfile, with `.npmrc` `ignore-scripts=true` and `engine-strict=true`, and shall run the TypeScript build scripts through Node type stripping (`erasableSyntaxOnly`, `.ts` import extensions, no enums or parameter properties). [Verified: the Node 22 docs history lists "Type stripping is enabled by default" and no experimental warning from v22.18.0; also run locally on 22.23.5. The floor also satisfies the selected tools' `engines` fields on npm, 2026-12-23: vite 8.4.5 `^20.19||>=22.12`, vitest 5.1.2 `^22.12||^24||>=26`, @vitejs/plugin-react 6.4.0 `^20.19||>=22.12`, @axe-core/playwright 4.14.1 `>=22.12`, eslint 10.17.0 `^22.13||>=24`, Playwright 1.66.1 `>=20`. `validate.yml` pins `node-version: 22`, which resolves to the latest 22.x. The root `CONTRIBUTING.md` says "Node 22 or later"; that stays true for root scripts, and `site/` documents 22.18 in its own README.]
- **AC-7** (US-1) The build shall set Vite `base` to `/alona-s-ai-marketplace/` and shall build every asset and data URL from `import.meta.env.BASE_URL`.
- **AC-8** (US-3) The build shall write into `index.html` a `<meta http-equiv="Content-Security-Policy">` tag with `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'`, and the app shall use no inline script, inline event handler or inline style attribute. `frame-ancestors` cannot be set by a meta tag, so framing protection is unavailable (A-5).
- **AC-9** (US-3) The app shall not use cookies, `sessionStorage` or IndexedDB, and shall use `localStorage` only for the theme key of `search-cards/AC-24`; state that outlives a view (query, filters, sort, command form) lives in memory or the URL.
- **AC-10** (US-3) The app shall send no analytics, telemetry or error reports.
- **AC-11** (US-3) The built output shall contain no reference to a third-party origin: a scan of `dist/` for `http(s)://` hosts shall find only the site's own origin, GitHub links used as `href`s, XML/schema namespaces, and the React error-URL string `https://react.dev/errors` (a string in production bundles, never fetched).
- **AC-12** (US-1) WHEN the build finishes, the output check shall fail the build unless: `catalog` plus `search-index` raw size is at most 10 MB; every referenced file exists; JSON re-parses; the index loads with `loadJSON` and a sample query returns a result (when the catalogue is non-empty); `dist/` holds only regular files (no symlinks or hard links), and no file outside it is published. The check also requires compressed home-page HTML, CSS and JS of at most 300 KB and data files of at most 800 KB (2× the targets in the NFR section).
- **AC-13** (US-1) The built `index.html` shall carry a unique title, meta description, viewport, canonical link to the site root, Open Graph and Twitter tags (no image), a favicon, a noscript text, and `lang="en"`, and `robots.txt` and `sitemap.xml` shall list only the site root. [Hash routes are not separately indexable: Google advises against fragments for distinct content. V1 SEO covers the home page.]
- **AC-14** (US-1) The build shall not write to the repository, invoke `claude`, change a `plugin.json` version or create tags, and shall use Git only for the read-only history queries of `data-pipeline/AC-1`, so the marketplace and the site remain independent consumers of the same files.
- **AC-15** (US-3) `site/package.json` shall list only these dependencies: `react`, `react-dom`, `minisearch`, `stemmer`, `react-markdown`, `remark-gfm`, `rehype-sanitize`, `yaml`, `remark-parse` and the unified/mdast helpers for plain-text extraction, plus development-only tooling (`vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, a linter, `@playwright/test` and `@axe-core/playwright`; approved by the maintainer); it shall contain no embedding, ML, analytics or third-party HTTP client dependency, and the workflow shall reference no secret.

## Edge cases
| ID | Situation | Behaviour | AC |
| :- | :- | :- | :- |
| EC-1 | Deployment exceeds the 10-minute timeout | The job fails visibly; the previous site stays live; a re-run is safe | AC-4 |
| EC-2 | Two pushes to `main` in quick succession | Deployments queue; the last one wins | AC-4 |
| EC-3 | Repository renamed or transferred | The commands follow `GITHUB_REPOSITORY` on the next build; `base` and the canonical URL are one config constant the maintainer updates | AC-7 |
| EC-4 | The build runs on a fork | Works; commands point at the fork; `deploy` runs only if the fork has Pages enabled | AC-1 |
| EC-5 | A tab or cached `index.html` from before a deployment points at hashed files that no longer exist (`dist/` is replaced whole) | The catalogue and index named in one `index.html` always match each other, so a mixed pair cannot occur. A 404 on a hashed data file, script or lazy chunk shows the reload message (`search-cards/EC-4`, `plugin-detail/EC-8`); `location.reload()` revalidates the document. No service worker. Whether Pages caches `index.html` is undocumented (A-9) | AC-12 |
| EC-6 | `site/` sits beside `plugins/` | `check.mjs` (C4) inspects only `plugins/`; `site/` is never a plugin source; `.gitignore` gains `site/dist/` | AC-1 |

## Non-functional requirements
- **Node-only rule scope** (a scope statement, enforced through AC-15 and review). Root `CLAUDE.md` says "Node built-in modules only". That rule applies to the root and `scripts/` (including `check.mjs`). `site/` has its own `package.json` and its dependencies are limited by AC-15. The repository root stays free of Node dependencies. Whether to add one clarifying sentence to `CLAUDE.md` is left to the maintainer; this spec does not edit it.
- Pages limits [Verified]: 1 GB site, 100 GB/month soft bandwidth, 10-minute deployment timeout; the artifact must not contain symlinks or hard links. Verified by the AC-12 output check and the deploy run itself (EC-1).
- Initial transfer budget (compressed, as served): home-page HTML, CSS and JS at most 150 KB; `catalog` plus `search-index` at most 400 KB on the benchmark corpus. [Decision: initial numbers, revised after the first real catalogue.] Verified by AC-12.
- Lighthouse (mobile preset) on the deployed home page: LCP at most 2.5 s, CLS at most 0.1, INP at most 200 ms; no failing WCAG 2.2 AA audit the tool can test. Verified manually before release (recorded in the PR), not a CI gate.
- Manual checks before release: keyboard-only journey (search, copy, open a plugin), VoiceOver plus one more screen reader (search label, count changes, "Copied", route changes), first live deployment loads with no 404 for any asset or data file under the base path.
- Build warnings go to the job log and the job summary. Verified manually on the first run.

## Dependencies and rollout
After `data-pipeline`; `deploy` is switched on last (umbrella rollout order). The research's A5 gains: Pages source = GitHub Actions, and `site-build` and `site` as required checks.

## Verification
| AC | Level | Where | Fixture |
| :- | :- | :- | :- |
| AC-1 | integration | root `tests/workflow.test.mjs`, run in the `validate` job | `validate.yml` parsed |
| AC-2 | manual | First test pull request, then a deliberately failing `validate` | Needs real Actions runs; recorded in the PR |
| AC-3 | integration | workflow check script | `validate.yml` parsed (permissions, SHAs, trigger names) |
| AC-4 | manual | First two runs on `main` | Real Actions runs |
| AC-5 | manual | Repository ruleset | Maintainer setting |
| AC-6 | integration | `site-build` and `site` jobs | `engines`, lockfile, `.npmrc`, a script run with Node 22.18; `fetch-depth: 0` in the parsed workflow |
| AC-7 | e2e | `site/tests/e2e/` | Built output served from `/alona-s-ai-marketplace/` |
| AC-8 | e2e | same | CSP meta present; zero CSP violations in a full session |
| AC-9 | e2e | same | `document.cookie`, `sessionStorage`, IndexedDB empty and `localStorage` empty (no choice) or holding only the theme key (after a choice) |
| AC-10 | e2e | same | Recorded requests: only the site's own origin |
| AC-11 | integration | `site-build` job scan of `dist/` | Built output with the allowlist |
| AC-12 | integration | `site` job | Oversized and symlinked fixture outputs fail; E2E run with the data files removed after load (EC-5) |
| AC-13 | integration | `site-build` job | Built `index.html`, `robots.txt`, `sitemap.xml` |
| AC-14 | integration | `site/tests/build/` | Build on a clean fixture; `git status` stays clean |
| AC-15 | integration | script over `package.json` and workflow | A forbidden dependency added to a fixture manifest fails |

## Untrusted inputs
n/a — this sub-feature handles workflow and build configuration, not plugin text. Third-party actions are pinned by SHA; the lockfile and `ignore-scripts=true` limit supply-chain exposure.

## Open questions
None.
