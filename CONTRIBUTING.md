# Contributing

## Local checks

Requires Node 22 or later, git and Claude Code. CI pins the CLI version in `.github/workflows/validate.yml`.

```bash
node --test tests/*.test.mjs                  # tests of the check, and a fixture install
node scripts/check.mjs                        # repository rules, without version comparison
node scripts/check.mjs --base origin/main     # including version and rename rules
```

## Rules enforced by CI

| ID | Rule |
| :- | :- |
| C1 | `claude plugin validate` reports no errors or warnings. Only the empty-catalogue warning is allowed, while `plugins` is `[]` |
| C2 | Each entry's `source` is `./plugins/<name>` and contains `.claude-plugin/plugin.json`. Local plugins only |
| C3 | Directory, entry and manifest names are the same |
| C4 | Every directory in `plugins/` is listed |
| C5 | No symbolic links under `plugins/` |
| C6 | `${CLAUDE_PLUGIN_ROOT}` paths in hook and MCP configuration exist, stay inside the plugin and are executable when run directly. Runtime paths cannot point into `tests/` or `evals/` |
| C7 | `plugin.json` has a `MAJOR.MINOR.PATCH` version; the marketplace entry has none. No prereleases |
| C8 | Version and rename rules below |

C6 reads literal paths only. Paths it reports as "not verified", and anything a script does, need review.

## Adding a plugin

```text
plugins/<name>/
├── .claude-plugin/plugin.json
├── skills/<skill>/SKILL.md     # add agents/, hooks/, .mcp.json only if used
├── CHANGELOG.md
├── LICENSE
└── README.md
```

1. Choose a permanent kebab-case name. It cannot start with `claude-`, `anthropic-`, `anthropics-` or `cc-plugin-`.
2. Set `name`, `version`, `description`, `author` and `license` in `plugin.json`.
3. Add `{ "name": "<name>", "source": "./plugins/<name>", "description": "..." }` to `.claude-plugin/marketplace.json`.
4. In the README, list what runs, network hosts, stored data, prerequisites and install steps.
5. Test with `claude --plugin-dir ./plugins/<name>` and exercise each component.

**Portability:** hooks and MCP servers use exec form (`command` plus `args`) with cross-platform programs, not bash-only scripts.

**Data:** keep state in `${CLAUDE_PLUGIN_DATA}`, which survives updates. A newer and a rolled-back version must both be able to read it.

**Licensing:** installation copies only the plugin directory, so every plugin needs its own `LICENSE` and a matching SPDX `license` field. The default is MIT. A different licence must be stated in the plugin's `LICENSE`, `plugin.json` and README. Third-party content keeps its licence and notices.

## Versions

Change the version whenever a file in the plugin changes, except `README.md`, `CHANGELOG.md`, `tests/` and `evals/`.

- Removing a plugin: add `"renames": { "<old>": null }`.
- Renaming: add `"renames": { "<old>": "<new>" }` and raise the version.
- Never edit or delete a `renames` entry, and never reuse an old name.

## Releasing

1. In a branch: `node scripts/release.mjs prepare <name> <patch|minor|major> --note "What changed"`. It raises `version` and adds the `CHANGELOG.md` entry.
2. Open a pull request and merge after CI passes. Users with auto-update can receive the version from this point.
3. On an up-to-date `main`: `node scripts/release.mjs tag <name> --dry-run`, then the same command with `--push`.

`tag` refuses unless the tree is clean, `HEAD` equals `origin/main`, the version is higher than every `<name>--v*` tag, the changelog has an entry for it and `scripts/check.mjs` passes. It then runs `claude plugin tag`, never with `--force`. It does not query GitHub, so confirm yourself that CI passed on `main`.

**Before a first release,** also verify from GitHub in a clean `CLAUDE_CONFIG_DIR`: discovery, install, manual update, auto-update, data kept across an update, and a rollback. A local-path install loads files in place and hides cache problems.

## Channels

`.claude-plugin/marketplace.json` is the latest channel. `channels/stable.json` is the stable channel: a second catalogue with its own name, whose plugins are pinned to release tags.

A release may become stable when:

1. It is tagged and CI passed on `main`.
2. Its evals pass.
3. A complete workflow with it succeeded in a real project.

To promote it, change the plugin's `ref` in `channels/stable.json` to `<name>--v<version>` in a pull request. `tests/channels.test.mjs` checks that the tag exists. The merge publishes the change. Run the smoke eval on the files of the tag first:

```bash
git worktree add ../stable-check <name>--v<version>
cd ../stable-check
claude plugin eval plugins --case run-plan-unapproved --scaffold --allow-tools Bash Write --ablation none
```

Dependency ranges such as `^1.0.0` are resolved from the release tags, so a dependency can be newer than its `ref`. Release a risky change to a dependency as a new major version.

**If a release is bad,** users can return to stable at once ([README](README.md#stable-channel)). Then fix the latest channel with a rollback release, as below.

## Rolling back

On an up-to-date `main`:

```bash
node scripts/rollback.mjs <name> --push --note "Why"                     # to the stable version
node scripts/rollback.mjs <name> --to <good-version> --push --note "Why" # to another version
```

It restores the plugin's files from the release tag, keeps the changelog, sets the next patch version, commits to a new branch and pushes it. Without `--push` it only changes and stages the files. Then:

1. Open the pull request with the link it prints, and merge after CI passes.
2. Straight after the merge: `git switch main && git pull && node scripts/release.mjs tag <name> --push`.

- The new release has the files of the good version under a new number: 1.1.0 rolled back to 1.0.0 becomes 1.1.1.
- If the good version is the stable one, the stable channel moves to the new number in the same pull request. The website then shows only "Stable 1.1.1", until a newer release is out. Between the merge and the tag, the stable version cannot be installed.
- Keep tests of a plugin's own behaviour in `plugins/<name>/tests/`: they are rolled back with it. Those in the root `tests/` are not.
- Never move or delete a tag, and never lower a version.
- Check that the older code can read data the newer version wrote.
- It does not restore anything outside `plugins/<name>/`, such as the marketplace entry. It does not undo a rename or removal.
- Users with auto-update receive the fix automatically; others when they update.
