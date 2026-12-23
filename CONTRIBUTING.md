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

1. Raise `version` and update `CHANGELOG.md` in the pull request.
2. Merge after CI passes. Users with auto-update can receive it from this point.
3. Tag it: `claude plugin tag plugins/<name> --push` creates `<name>--v<version>`.

**Before a first release,** also verify from GitHub in a clean `CLAUDE_CONFIG_DIR`: discovery, install, manual update, auto-update, data kept across an update, and a rollback. A local-path install loads files in place and hides cache problems.

**Rollback:** revert the change and release it with a new, higher patch version. Never move or delete a tag.
