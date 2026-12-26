# Marketplace research and architecture plan

Date: 2026-12-23. Revision 2, after architecture review ("approve with changes"). Revision 3 adds the update and release lifecycle (section 6). Status: **approved; Phase A is implemented and verified locally. Nothing is pushed; verification on GitHub is pending (section 7).**

How claims are labelled:

- **[Required]**: Claude Code rejects or cannot install the plugin without it.
- **[Recommended]**: an engineering practice chosen for this repository.
- **[Tested]**: observed with Claude Code 2.1.311 using throwaway fixtures and an isolated config directory, on macOS unless the text says Ubuntu. Appendix A reproduces the validator results.

## 1. Research findings

### 1.1 Marketplace manifest

- **[Required]** `.claude-plugin/marketplace.json` with `name`, `owner.name`, `plugins`; each entry needs `name` and `source`. ([reference](https://code.claude.com/docs/en/plugins/marketplace-reference))
- **[Required]** A relative `source` starts with `./`, resolves from the repository root (not from `.claude-plugin/`), and contains no `..`. ([create](https://code.claude.com/docs/en/plugins/create-marketplace))
- **[Required]** Names use letters, digits, `.`, `_`, `-`. Some marketplace names are reserved; `alona-s-ai-marketplace` is not one of them. ([reserved names](https://code.claude.com/docs/en/plugins/marketplace-reference#reserved-names))
- Source types: relative path, `github`, `url`, `git-subdir`, `npm`, `archive`, `command`.
- Unknown keys are ignored at load time, so typos fail silently. `validate` reports them as warnings.
- `strict` (default `true`) only matters when an entry declares components and the plugin also has `plugin.json`. Declaring components in one place avoids it.
- `$schema` is ignored at load time. The community [SchemaStore schema](https://json.schemastore.org/claude-code-marketplace.json) does not list some documented fields, such as `renames`. The URL used by the official repository (`anthropic.com/claude-code/marketplace.schema.json`) returned 404. **[Recommended]** Do not gate CI on a JSON Schema.

### 1.2 Plugin manifest, discovery and paths

- `plugin.json` is optional; if present, only `name` is **[Required]**. ([manifest reference](https://code.claude.com/docs/en/plugins/manifest-reference))
- Default discovery from the plugin root: `skills/`, `agents/`, `commands/`, `hooks/hooks.json`, `.mcp.json`, `.lsp.json`, `bin/` and others. Only `plugin.json` belongs in `.claude-plugin/`.
- Component paths start with `./` and stay inside the plugin. `skills` adds to the default folder; `agents` and `commands` replace it.
- A `CLAUDE.md` at a plugin root is not loaded. Use a skill.
- Plugin names starting with `claude-`, `anthropic-`, `anthropics-` or `cc-plugin-` are a validation error. ([name rules](https://code.claude.com/docs/en/plugins/manifest-reference#name))
- Keep the entry `name` equal to the manifest `name`, otherwise install by manifest name fails.

### 1.3 Isolation, portability, dependencies

- Installed plugins are copied into a cache. `../shared` is not found. Symlinks to elsewhere in the same marketplace are copied in; links outside it are skipped. ([loading](https://code.claude.com/docs/en/plugins/loading#in-place-and-copied-plugins))
- A marketplace added from a local path loads plugins **in place**, so a local test does not reveal cache-related breakage.
- Use `${CLAUDE_PLUGIN_ROOT}` for bundled files (quoted in shell form) and `${CLAUDE_PLUGIN_DATA}` for data that survives updates.
- Node dependencies install only with `package.json` plus a supported lockfile, from registry packages, with no lifecycle scripts and a 60 second limit. ([details](https://code.claude.com/docs/en/plugins/loading#node-js-package-dependencies))
- Plugin dependencies go in `dependencies`; version ranges resolve against `{name}--v{version}` git tags. ([dependencies](https://code.claude.com/docs/en/plugins/dependencies))
- Git LFS files arrive as pointer files. claude.ai rejects plugins with a top-level `bin/`. ([hosting](https://code.claude.com/docs/en/plugins/host-marketplace))
- `engines` requires Claude Code v2.1.323, newer than the version tested here. **[Recommended]** Omit it until needed.

### 1.4 Versioning, releases, rollback

- Users get a new copy only when the computed version changes: `plugin.json` `version`, else entry `version`, else a source-derived value. ([versions](https://code.claude.com/docs/en/plugins/loading#versions-and-updates))
- Set `version` in one place only.
- **[Tested]** With no `version`, a marketplace added by git URL, and two relative-path plugins: a commit touching only plugin `a` updated **both** `a` and `b`. Both versions were the repository commit SHA. A GitHub `owner/repo` source was not tested.
- **[Tested]** With no `version`, `claude plugin validate --strict` fails, and `claude plugin tag` refuses to tag.
- Auto-update is off by default for third-party marketplaces.
- Renames: add a top-level `renames` map and never edit old entries. `displayName` changes the label safely. ([rename](https://code.claude.com/docs/en/plugins/host-marketplace#rename-or-remove-a-plugin))
- Release channels need two marketplaces with different names.

**[Recommended]** Explicit semver in each `plugin.json`, none in marketplace entries. It gives independent plugin releases, works with `--strict` and `plugin tag`. The cost is that a forgotten bump ships nothing, so CI must check it.

**Rollback [Recommended]:** revert the bad change and release it under a new, higher patch version. Do not move or reuse tags. Users without auto-update receive it only when they update.

### 1.5 Validation: official CLI and its limits

`claude plugin validate <path> [--strict]` ([CLI reference](https://code.claude.com/docs/en/plugins/cli-reference#plugin-validate)).

| Problem | Result |
| :- | :- |
| Duplicate plugin names, `..` or missing `./`, missing component path | Error **[Tested]** |
| Unknown field, missing `version` | Warning; fails with `--strict` **[Tested]** |
| Empty `plugins` array | Warning; fails with `--strict` **[Tested]** |
| Relative `source` directory does not exist | **Passes** **[Tested]** |
| Entry name differs from manifest name | **Passes** **[Tested]** |
| Invalid skill or agent YAML, run on the marketplace root | **Not opened** (documented) |
| Invalid YAML, run on the plugin directory | Error **[Tested]** |
| Hook command points to a missing script | **Not reported** **[Tested]** |
| Literal credential in an MCP header | Warning **[Tested]**; this is not a secret scanner |
| Symlink inside a plugin pointing outside the repository | **Passes `--strict`** **[Tested, Ubuntu]** |
| Exec-form hook whose `${CLAUDE_PLUGIN_ROOT}` script is missing | **Passes `--strict`** **[Tested, Ubuntu]** |
| Plugin `source` directory is itself a symlink | Warning; fails with `--strict` **[Tested]** |
| `version` is `banana` or `1.0` | **Passes `--strict`** **[Tested]** |
| `renames` pointing to a missing name | Error **[Tested, Ubuntu]** |

So CI must validate the root **and** every plugin directory, and a small custom script covers only what the CLI does not.

### 1.6 Tests and evals

- `claude plugin eval` runs cases from a plugin's `evals/` directory (v2.1.269+). It calls the model with your credentials, costs money or usage quota, and runs the plugin's hooks on your machine. ([evals](https://code.claude.com/docs/en/plugin-evals))
- **[Recommended]** Add `evals/` per plugin when a skill's behaviour matters. Run locally before a release. Keep it out of pull request CI, where forks have no secrets and should not get them.
- `claude --plugin-dir <dir>` and `claude plugin details <name>` cover manual smoke tests.

### 1.7 Security

- Hooks, monitors, MCP and LSP servers run with the user's permissions, outside the sandbox. ([security](https://code.claude.com/docs/en/plugins/security))
- With auto-update on, reviewed files can change later.
- External sources can be pinned by full `sha`. **[Recommended]** Require it.
- GitHub guidance: least-privilege `GITHUB_TOKEN`, pin actions to a full commit SHA, avoid `pull_request_target` with untrusted code. ([secure use](https://docs.github.com/en/actions/reference/security/secure-use))
- Enable repository [push protection](https://docs.github.com/en/code-security/concepts/secret-security/push-protection) for secrets.

### 1.8 Repository governance

- `CODEOWNERS` owners need write access; the last matching pattern wins. ([code owners](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners))
- Pull request authors [cannot approve their own pull requests](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews). With one maintainer, a required code owner approval blocks that maintainer's own work.
- [Rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets) can require pull requests and status checks.

### 1.9 Reference repositories

| Repository | Take | Leave |
| :- | :- | :- |
| [claude-plugins-official](https://github.com/anthropics/claude-plugins-official) (Apache-2.0) | Validate each plugin folder and frontmatter; SHA-pin external sources; required checks without path filters | Bump bots and policy scanning, built for hundreds of entries |
| [claude-code](https://github.com/anthropics/claude-code) (all rights reserved; do not copy) | `SECURITY.md`; workflow hardening | Its marketplace now mostly points at the official repository |
| [claude-code-plugin-template](https://github.com/ivan-magda/claude-code-plugin-template) (MIT) | Validate root and each plugin with `--strict`; Dependabot for actions | Docs mirror and weekly sync; installer via `curl \| bash`; actions pinned by tag |

The official repository's README says third-party entries in its `marketplace.json` are being phased out in favour of [directory submission](https://claude.ai/directory/manage). It is not a model for a personal catalogue's intake process.

Additional validator behaviour:

- **[Tested, Ubuntu]** `validate` runs with no credentials and a fresh `HOME`.
- **[Tested, Ubuntu]** Exit code `0` for pass or warnings, `1` for errors, `--strict` warnings, invalid JSON and a nonexistent path. Code `2` (validator failure) is documented but was not reproduced.
- **[Tested, Ubuntu]** An empty catalogue yields exactly one warning: `path: "plugins"`, `message: "Marketplace has no plugins defined"`, `code: null`. `--json` reports it in `manifest.warnings`. There is no option to suppress a single warning.
- **[Tested]** `claude plugin marketplace add` accepts an empty catalogue.
- The npm package `@anthropic-ai/claude-code@2.1.311` declares `engines.node >= 22.0.0` (`npm view @anthropic-ai/claude-code@2.1.311 engines`). The latest version on the research date was 2.1.357, which was not tested.

### 1.10 Additional reference repositories

Inspected by shallow clone on 2026-12-23.

| Repository (commit) | Current structure | Relevant practice | Not adopted |
| :- | :- | :- | :- |
| [wshobson/agents](https://github.com/wshobson/agents) (`1f81e6c`, MIT) | 93 entries (91 relative, 2 `git-subdir`); manifests for several agent tools | Checkout pinned by SHA; CI checks that each source exists; SHA checked only on `git-subdir` entries; name collision check | `version` in every entry; own JSON checks, with no `claude plugin validate` in `validate.yml` |
| [obra/superpowers](https://github.com/obra/superpowers) (`522986d`, MIT) | One plugin at the root (`"source": "./"`); root `tests/`; no workflows | Version changes driven by an explicit file list (`.version-bump.json`); Windows-aware hook wrapper | Single-plugin layout; manifests for many tools |
| [EveryInc/compound-engineering-plugin](https://github.com/EveryInc/compound-engineering-plugin) (`624c2b9`, MIT) | One plugin; root `src/`, `tests/`, `SECURITY.md` | Claude Code version pinned in CI; `validate --strict`; full history for change-aware tests | release-please, Bun build, converters |
| [anthropics/skills](https://github.com/anthropics/skills) (`719bc4d`) | 5 entries selecting `skills/` subsets with `strict: false`; `spec/`, `template/` | `skills/<name>/SKILL.md` layout | Entry-defined components; no CI. No root `LICENSE`, so do not copy files without checking their terms |

### 1.11 Secret scanning

- [GitHub secret scanning](https://docs.github.com/en/code-security/concepts/secret-security/secret-scanning) runs automatically and free on public repositories; push protection can block pushes.
- **[Tested, Ubuntu arm64]** `gitleaks` 8.30.1, downloaded from its release and verified against the release checksum file: `gitleaks git --redact .` exited `0` on a clean history and `1` after a random `ghp_`-style token was committed and then deleted in a later commit.
- [gitleaks](https://github.com/gitleaks/gitleaks) (MIT) states it is feature complete and will receive security patches only; its author points to [Betterleaks](https://github.com/betterleaks/betterleaks), which was not evaluated.
- No scanner finds every secret. A leaked credential must be revoked, not only deleted.

## 2. Gap analysis

State on the research date, before Phase A.

The repository has a GitHub remote (publicly reachable), no commits, and no files other than this one. Everything is missing: manifest, plugins, licence, README, CI, governance files and branch protection.

Review of the previously sketched structure:

| Item | Verdict |
| :- | :- |
| `plugins/.gitkeep` | Drop. An empty catalogue is supported without it; the one expected warning is handled by the check (C1). |
| `docs/PLUGIN-GUIDELINES.md`, `TESTING.md`, `RELEASES.md` | Merge into `CONTRIBUTING.md`. Split later if it grows. |
| `docs/SECURITY.md` | Move to root `SECURITY.md`. |
| `scripts/validate-marketplace.mjs` | Keep, limited to CLI gaps. Do not re-implement schema checks. |
| `tests/` for the validator | Keep, using `node:test` with no dependencies. |
| `CLAUDE.md` at repository root | Keep short: commands and rules for contributors. It is not shipped as plugin context. |
| Plugin skeleton with `agents/`, `hooks/`, `scripts/`, `tests/`, `.mcp.json` | Create each only when the plugin uses it. |
| Plugin `evals/` | Official location; add with the first behaviour worth testing. |

## 3. Recommended tree

```text
.
├── .claude-plugin/
│   └── marketplace.json
├── plugins/                    # absent until the first plugin
│   └── <plugin>/
│       ├── .claude-plugin/plugin.json
│       ├── skills/<skill>/SKILL.md
│       ├── CHANGELOG.md
│       └── README.md
├── scripts/check.mjs
├── tests/
│   ├── check.test.mjs
│   ├── helpers.mjs
│   └── smoke.test.mjs
├── .github/
│   ├── workflows/validate.yml
│   ├── CODEOWNERS
│   ├── dependabot.yml
│   └── pull_request_template.md
├── .gitignore
├── CLAUDE.md
├── CONTRIBUTING.md
├── LICENSE
├── MARKETPLACE-RESEARCH.md
├── README.md
└── SECURITY.md
```

| Path | Why |
| :- | :- |
| `marketplace.json` | The only file Claude Code requires for the catalogue |
| `plugins/<name>/` | One self-contained directory per plugin (a convention) |
| Plugin `README.md`, `CHANGELOG.md` | Tells users what runs and what changed; supports rollback |
| `scripts/`, `tests/` | Covers CLI gaps and proves the checks work |
| `.github/` | CI gate, ownership, review checklist, action updates |
| `CONTRIBUTING.md` | Adding a plugin, versioning, testing, releasing, rollback |
| `SECURITY.md` | Reporting channel and rules for hooks, MCP, scripts, secrets, dependencies |

## 4. Implementation plan and acceptance criteria

Two separate deliveries: **Phase A** builds and accepts the repository with an empty catalogue. **Phase B** adds and releases the first plugin, whenever it is chosen. Phase A does not depend on that choice.

### 4.1 Scope decisions

- **Sources:** local only. Each entry `source` is the string `./plugins/<name>`, and `<name>` equals the directory, entry and manifest names. Object sources and `metadata.pluginRoot` are rejected. There is no `sha` rule, because a relative source has no `sha`. Allowing external sources later needs per-type rules (`sha` for `github`, `url`, `git-subdir`; `sha256` for `archive`).
- **No symlinks under `plugins/`.** Stricter than Claude Code, which copies in links that stay inside a marketplace. One rule closes escaping links and keeps change detection and Windows checkouts simple.
- **Components live in `plugin.json` or default folders**, never in marketplace entries.
- **Portability:** hooks and MCP servers use exec form (`command` plus `args`) with cross-platform programs, no bash-only scripts. A plugin README lists any runtime it needs, such as Node.

### 4.2 Research gate (before writing the check)

| Item | Status |
| :- | :- |
| `validate` without credentials on Ubuntu | Verified: Ubuntu 24.04 arm64 container |
| Exit codes | `0` and `1` verified; `2` documented only |
| Node requirement | Verified in package metadata: 22 or later |
| Empty catalogue warning and `marketplace add` | Verified (add on macOS) |
| Same results on a GitHub `ubuntu-latest` x64 runner | **Open.** First CI run of Phase A |
| Plugin install from a local fixture without credentials on Ubuntu | **Open.** Verified on macOS only. First CI run of Phase A |

If an open item fails, stop and revise the plan. If the pinned CLI version changes, rerun Appendix A.

### 4.3 What the check does

`scripts/check.mjs`: Node 22, built-in modules only. It calls the CLI for everything the CLI already covers.

| ID | Rule | Why the CLI is not enough |
| :- | :- | :- |
| C1 | Run `claude plugin validate --json` on the root and each plugin. Fail on a nonzero exit, unreadable JSON, any error or any warning. Sole exception: the empty-catalogue warning, matched by path and message, and only when `plugins` is `[]` | `--strict` cannot allow one warning |
| C2 | Source is `./plugins/<name>`; directory and `plugin.json` exist | Missing directory passes |
| C3 | Directory, entry and manifest names match | Mismatch passes |
| C4 | Every directory in `plugins/` is listed; no directory, no entry | Not checked |
| C5 | No symlinks under `plugins/` | Escaping link passes |
| C6 | Every literal `${CLAUDE_PLUGIN_ROOT}/...` path in hook and MCP config exists and stays inside the plugin. A script run directly has the executable bit in git. No runtime or component path points into `tests/` or `evals/` | Missing script passes |
| C7 | `plugin.json` has a SemVer `MAJOR.MINOR.PATCH` version without prerelease or build suffix; the entry has no `version` | `banana` passes |
| C8 | Version and rename rules (4.4) | Not checked |

C6 is limited by design: it covers `hooks/hooks.json`, `.mcp.json` and inline or referenced config in `plugin.json`. A path built from other variables, globs or code is reported as "not verified", not as passing. It does not analyse what scripts do.

### 4.4 Version and rename rules (C8)

A change is **release-affecting** if it touches any file in `plugins/<name>/` except `README.md`, `CHANGELOG.md`, `tests/**` and `evals/**`. A manifest or config path that points into `tests/` or `evals/` is an error, so the exemption cannot hide runtime code. Changes to `scripts/`, root `tests/`, `.github/`, root documents and catalogue descriptions need no bump.

| Case | Requirement |
| :- | :- |
| Changed, release-affecting | Version higher than on the base, by SemVer precedence |
| Changed, exempt files only | No bump |
| New plugin | Valid version |
| Removed plugin | `renames["old"]: null` (or a replacement name) |
| Renamed plugin | `renames["old"]: "new"`; new version higher than the old one |
| Existing `renames` entries | Never removed or changed; an old name is never reused |
| Prerelease (`1.1.0-rc.1`) | Rejected: every user of the latest channel would receive it. The stable channel is `channels/stable.json` ([CONTRIBUTING](CONTRIBUTING.md#channels)) |
| Revert or rollback | New higher patch version |

**Base ref**

| Situation | Behaviour |
| :- | :- |
| Pull request | `pull_request.base.sha`; compare versions with that commit, changed files from the merge base |
| Push to `main` | `event.before` |
| All-zero `before` (first push) | Every plugin is new |
| Base has no `marketplace.json` | Every plugin is new |
| Base set but not available (shallow clone, force push) | **Fail** with an instruction; never skip |
| Local run without a base | Run C1 to C7, print that C8 was skipped. CI passes `--require-base`, which makes this a failure |

### 4.5 RED / GREEN stages

Fixtures are generated in a temporary directory by the tests. No sample plugin is committed.

1. **RED:** write `tests/check.test.mjs` with, for each rule, a violating fixture that expects that rule ID and a valid neighbour. Run against an empty `check.mjs`. Every violating test must fail, for the expected reason. Record the output in the pull request.
2. **GREEN:** implement one rule at a time until its tests pass.
3. **Prove the tests bite:** disable each rule once and confirm that its test fails.

Required edge cases:

| Area | Cases |
| :- | :- |
| Bootstrap | Empty list and no `plugins/`; empty list plus an unknown key (fail); empty list while `plugins/x` exists (fail) |
| CLI | Missing binary, nonzero exit, non-JSON output, a changed warning message (all fail closed) |
| Paths | File link and directory link leaving the plugin; link inside the plugin; broken link; `${CLAUDE_PLUGIN_ROOT}/../x` |
| Hooks and MCP | Exec form, quoted shell form, missing script, dynamic path, missing executable bit |
| Sources | Object source, `../`, missing directory, `metadata.pluginRoot` |
| Versions | Equal, lower, `1.0.9` to `1.0.10`, `banana`, `1.0`, prerelease, `tests/`-only change |
| Lifecycle | New, removed with and without `renames`, renamed, edited `renames` history |
| Base ref | Each row of the base table |

### 4.6 Phase A: repository infrastructure

| Step | Deliverables |
| :- | :- |
| A1 | `marketplace.json` with `"plugins": []`, `README.md`, `LICENSE`, `.gitignore` |
| A2 | `check.mjs` and tests, through 4.5 |
| A3 | `validate.yml` |
| A4 | `CONTRIBUTING.md`, `SECURITY.md`, `CODEOWNERS`, PR template, `dependabot.yml`, `CLAUDE.md` |
| A5 | GitHub settings (manual, by the maintainer) |

CI (`validate.yml`): `pull_request` and pushes to `main`; `permissions: contents: read`; no secrets; no path filters; no `pull_request_target`; `actions/checkout` pinned by SHA with `persist-credentials: false` and `fetch-depth: 0`; Node 22; a pinned Claude Code version; `node --test`; the check with `--require-base`; a smoke test that installs a temporary fixture plugin in an isolated `CLAUDE_CONFIG_DIR` and checks `claude plugin details`; `gitleaks` at a pinned version, checksum verified, over full history.

GitHub settings: ruleset on `main` requiring a pull request and the `validate` check (and the `site-build` and `site` checks once the website jobs exist), branch up to date, 0 approvals; Pages source set to "GitHub Actions" before the website deploys (`specs/marketplace-website`); secret scanning with push protection; private vulnerability reporting.

**Phase A is accepted when:**

1. CI is green on `main` with an empty catalogue.
2. Every rule has passing and failing tests, and RED evidence is recorded.
3. A test pull request with a deliberate violation fails CI.
4. Both open research gate items pass on the runner.
5. Adding `AlenaMushko/alona-s-ai-marketplace` from GitHub works in a clean config directory.
6. A direct push to `main` is rejected, and the GitHub settings are confirmed.

A ruleset is enabled after the first push, which creates `main` and the check.

PR checklist (the template in A4): what hooks, MCP servers and scripts run; network hosts; no secrets (`userConfig` with `sensitive: true` or environment variables); dependencies locked; version and changelog updated; installed and smoke-tested.

### 4.7 Phase B: first plugin release

Deliverables: `plugins/<name>/` with `plugin.json`, the components it needs, `README.md` (what runs, network hosts, prerequisites, install), `CHANGELOG.md`, and `evals/` if its behaviour is worth measuring.

**The release is accepted when:**

1. CI is green; `validate --strict` passes on the root and the plugin with no exception.
2. It installs from GitHub into a clean config directory; `plugin details` shows the expected components.
3. Each skill, hook and MCP server has been exercised in a real session.
4. Hooks, scripts, MCP servers and dependencies have been reviewed against `SECURITY.md`.
5. If `evals/` exists, it passes its threshold in a local run.
6. `claude plugin tag plugins/<name> --push` created `<name>--v<version>`.
7. An installed copy received a test update and then a rollback release.

Items 6 and 7 can use a second patch release; tags are never moved.

## 5. Risks, assumptions, decisions

### Maintainer answers

| Topic | Answer |
| :- | :- |
| First plugin | Decide later |
| Audience | Public, reusable by other developers |
| Anthropic directory | Not now; keep it possible (per-plugin README and licence, valid names) |
| Windows | Not required for the first version; avoid OS-specific dependencies |
| Licence and language | MIT (copyright holder Alona Myshko) and English, confirmed |
| Reviewers | One maintainer |

### Risks

- The empty-catalogue exception depends on CLI message text. It fails closed, so a CLI upgrade can break CI but not hide a problem.
- A pinned CLI goes stale; users may run a newer one. Review it monthly.
- C6 and secret scanning are partial. Review remains the main control, and with one maintainer it is self-review.
- Public plugins run with other people's permissions.
- Local-path testing loads in place and hides cache problems; test from GitHub before release.
- Portability is intended, not tested, on Windows.
- Open user reports about stale caches ([#17361](https://github.com/anthropics/claude-code/issues/17361), [#45542](https://github.com/anthropics/claude-code/issues/45542)); current status not checked.

### Not verified

- GitHub-hosted x64 runner behaviour (research gate).
- Windows; a GitHub `owner/repo` marketplace source.
- Which ruleset features the account's GitHub plan includes.
- Features newer than 2.1.311.

### Approved decisions (2026-12-23)

1. MIT licence, copyright holder Alona Myshko. Scope in section 6.7.
2. No symlinks under `plugins/`.
3. No prerelease versions on `main`.
4. `gitleaks` in CI.
5. Phase A first, with an empty catalogue.

## 6. Update and release lifecycle

Sources: [install and manage](https://code.claude.com/docs/en/plugins/install), [loading and versions](https://code.claude.com/docs/en/plugins/loading), [command reference](https://code.claude.com/docs/en/plugins/cli-reference), [hosting](https://code.claude.com/docs/en/plugins/host-marketplace).

### 6.1 Native behaviour

| Topic | Documented | Observed (2.1.311, macOS, git URL source) |
| :- | :- | :- |
| Refresh catalogue | `claude plugin marketplace update <name>` refreshes the listing only | Installed versions stayed the same **[Tested]** |
| Update one plugin | `claude plugin update <plugin>@<marketplace>` | Run 45 seconds after a push, with no manual refresh, it found the new version. Run immediately after another refresh, it did not see a newer push **[Tested]** |
| Auto-update | Off by default for third-party marketplaces. Runs in interactive sessions, after the first message, with a random delay of up to 10 minutes | **Not tested** |
| Cache | One directory per version: `cache/<marketplace>/<plugin>/<version>/`. An old one is removed 14 days after being orphaned | `1.0.0`, `1.0.1`, `1.0.2` coexisted **[Tested]** |
| What triggers an update | A computed version that differs from the installed one | Same version with new content: no update. A **lower** version: applied **[Tested]** |
| Reload | `/reload-plugins`, or the next session. Monitors need a restart | Not tested |
| MCP and LSP changes | A reload that changes MCP tools may require `/reload-plugins --force` | Not tested |

No custom update mechanism is needed.

### 6.2 What users do

The repository documents these steps and never changes user settings: it ships no `.claude/settings.json`, no `autoUpdate` and no `extraKnownMarketplaces`.

- **Auto-update (opt in):** `/plugin`, **Marketplaces** tab, select `alona-s-ai-marketplace`, enable auto-update. After an update, run `/reload-plugins`.
- **Manual, one plugin:** `claude plugin update <plugin>@alona-s-ai-marketplace`, or **Update now** on the **Installed** tab.
- **Manual, all plugins of this marketplace:** **Marketplaces** tab, **Update marketplace**.
- `claude plugin marketplace update` alone does not update installed plugins.
- `DISABLE_AUTOUPDATER`, `DISABLE_UPDATES` or `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` turn auto-update off.

### 6.3 Independent versioning

**[Tested]** With explicit versions and two relative-path plugins in one repository, raising only `a` updated `a`; `b` reported `already at the latest version (1.0.0)`. This is why every plugin has its own `version` (contrast with 1.4, where omitting it updated both).

### 6.4 Persistent user data

- `${CLAUDE_PLUGIN_DATA}` (`~/.claude/plugins/data/<id>/`) is documented to survive updates; `${CLAUDE_PLUGIN_ROOT}` changes with each version.
- **[Tested]** A file placed in the data directory survived an update and a rollback. Uninstalling the only installation removed it; `--keep-data` preserves it (documented).
- A plugin that stores data must read older formats, including after a rollback to an earlier code version.

### 6.5 Release tooling (evaluated, none adopted now)

| Tool | Fit with Claude Code manifests | Tag format | Verdict |
| :- | :- | :- | :- |
| [Changesets](https://github.com/changesets/changesets) (`808bb6e`) | Versions `package.json` only ([beyond npm](https://github.com/changesets/changesets/blob/main/docs/guide/beyond-npm.md)). Needs a `package.json` per plugin and a script to copy the version into `plugin.json` | `name@version`, not `name--v1.0.0` | Not suited |
| [Release Please](https://github.com/googleapis/release-please) (`709df69`) | Manifest mode, one component per path; `extra-files` with a JSON path can update `plugin.json`. Writes changelogs | Component, `tag-separator`, `v`, version. Separator `--` gives `name--v1.0.0` (read in `src/util/tag-name.ts`; **not run**) | Best candidate later |
| [Semantic Release](https://github.com/semantic-release/semantic-release) (`01b51b8`) | No per-package support in the core; the `semantic-release-monorepo` add-on was last published in February 2024 | `tagFormat` is configurable per run | Not suited |

Release Please would need Conventional Commits and write permissions for release pull requests. Pull requests opened with `GITHUB_TOKEN` do not trigger workflows, which conflicts with a required check. Revisit when there are several plugins or releases become frequent.

Instead, two small local scripts wrap the native commands: `scripts/release.mjs` (bump and changelog, then guarded `claude plugin tag`) and `scripts/rollback.mjs` (restore a tagged version under a higher number). The documentation describes releasing by `version` and tags ([dependencies](https://code.claude.com/docs/en/plugins/dependencies), [hosting](https://code.claude.com/docs/en/plugins/host-marketplace)); no rollback command or procedure was found there. C8 still enforces the bump. See `CONTRIBUTING.md`.

### 6.6 Lifecycle acceptance criteria (Phase B)

Phase A provides only the infrastructure: version rules (C7, C8), documentation for users and maintainers, and CI. These need a real plugin and a pushed repository:

| ID | Criterion | How |
| :- | :- | :- |
| U1 | A new plugin appears in the catalogue after a refresh, without installing itself | `marketplace update`, then `plugin list --available` |
| U2 | Manual update installs the new version; `/reload-plugins` loads it | Command and session |
| U3 | With auto-update enabled by the tester, an update arrives without a command | Interactive session, wait at least 10 minutes |
| U4 | Releasing one plugin leaves every other installed version unchanged | `plugin list` before and after |
| U5 | Data in `${CLAUDE_PLUGIN_DATA}` survives update and rollback | Written by the plugin itself |
| U6 | A release-affecting change without a bump fails CI | Test pull request |
| U7 | Rollback ships as a higher patch version and reaches an installed copy | Release, then update |
| U8 | Release tags cannot be moved or deleted | GitHub tag ruleset for `*--v*` (manual), then an attempted forced push is rejected |

U5 applies only to a plugin that stores data.

### 6.7 Licensing scope

- The root `LICENSE` (MIT) covers every file in this repository unless a directory carries its own licence.
- An installed plugin is copied **without** the repository root, so each plugin must contain its own `LICENSE` and set `license` (SPDX) in `plugin.json`.
- A future plugin may use a different licence. State it in both places and in its README; that licence then governs the plugin directory.
- Third-party content keeps its own licence and notices, and is accepted only if redistribution is allowed.
- This is enforced by the pull request checklist, not by the check.

## 7. Phase A verification record (2026-12-23)

Environment: macOS arm64, Node 22.23.5, Claude Code 2.1.311, isolated `CLAUDE_CONFIG_DIR`.

| Check | Result |
| :- | :- |
| RED, stub check | 68 tests: 16 passed (valid fixtures, smoke), 52 failed because no violation was reported |
| GREEN | 68 of 68 passed. The rules were written in one pass, not one at a time |
| Two gaps found in review (command-map paths, tracked link in `node_modules`) | 2 tests failed first, then 70 of 70 passed |
| Each rule disabled in a copy of the check | C1 to C8 each made at least 2 tests fail |
| Fresh clone | 70 of 70; check passed; `marketplace add` succeeded |
| Name mismatch added to the clone | Check failed with C3, exit 1 |
| Workflow | `actionlint` 1.7.7 passed (without `shellcheck`, which was not installed) |
| History scan | `gitleaks` 8.30.1: no leaks |

| Phase A acceptance (4.6) | State |
| :- | :- |
| 1. CI green on `main` | Pending push |
| 2. Passing and failing tests, RED evidence | Done: this table and the RED commit |
| 3. A violating pull request fails CI | Pending |
| 4. Open research gate items on an x64 runner (including fixture install without credentials) | Pending |
| 5. Add the marketplace from GitHub | Pending |
| 6. Direct push rejected; settings confirmed | Pending, manual |

## Appendix A. Reproduce the validator results

Run in an empty temporary directory with Claude Code 2.1.311. For Ubuntu, run it in `ubuntu:24.04` with Node 22 and `npm install -g @anthropic-ai/claude-code@2.1.311`.

```bash
export CLAUDE_CONFIG_DIR="$PWD/cfg"
H='"name":"fx","owner":{"name":"A"},"description":"d"'
mk() { mkdir -p "$1/.claude-plugin"; echo "{$H,\"plugins\":$2}" > "$1/.claude-plugin/marketplace.json"; }
run() { claude plugin validate "$@"; echo "exit=$?"; }
mk empty '[]'
mk ok '[{"name":"a","source":"./plugins/a"}]'
mkdir -p ok/plugins/a/.claude-plugin ok/plugins/a/skills/hi
echo '{"name":"a","version":"1.0.0","description":"d","author":{"name":"A"}}' > ok/plugins/a/.claude-plugin/plugin.json
printf -- '---\ndescription: Says hi\n---\nSay hi.\n' > ok/plugins/a/skills/hi/SKILL.md
cp -R ok link; ln -s /etc link/plugins/a/assets
cp -R ok hook; mkdir hook/plugins/a/hooks
echo '{"hooks":{"PostToolUse":[{"matcher":"Write","hooks":[{"type":"command","command":"node","args":["${CLAUDE_PLUGIN_ROOT}/scripts/absent.mjs"]}]}]}}' > hook/plugins/a/hooks/hooks.json

run empty --json               # exit 0, one warning
run empty --strict             # exit 1
run ok --strict                # exit 0
run link/plugins/a --strict    # exit 0: escaping symlink not reported
run hook/plugins/a --strict    # exit 0: missing script not reported
run nonexistent                # exit 1
```
