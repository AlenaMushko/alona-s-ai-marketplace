# Alona's AI Marketplace

A public [Claude Code](https://code.claude.com/docs/en/overview) plugin marketplace for spec-driven development, architecture review, research and TypeScript engineering.

[![validate](https://github.com/AlenaMushko/alona-s-ai-marketplace/actions/workflows/validate.yml/badge.svg)](https://github.com/AlenaMushko/alona-s-ai-marketplace/actions/workflows/validate.yml)
[![licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

**[Browse the catalogue →](https://alenamushko.github.io/alona-s-ai-marketplace/)**

[![The marketplace website: search, filters and plugin cards](docs/images/website-home.png)](https://alenamushko.github.io/alona-s-ai-marketplace/)

- [Quick start](#quick-start)
- [Plugins](#plugins)
- [Using the plugins](#using-the-plugins)
- [Using the website](#using-the-website)
- [Updating and removing](#updating-and-removing)
- [Stable channel](#stable-channel)
- [Repository structure](#repository-structure)
- [Development](#development)
- [Security](#security)

## Quick start

You need Claude Code (tested with 2.1.311). In a Claude Code session:

```text
/plugin marketplace add AlenaMushko/alona-s-ai-marketplace
/plugin install engineering-paved-path@alona-s-ai-marketplace
/reload-plugins
```

The same from your terminal:

```bash
claude plugin marketplace add AlenaMushko/alona-s-ai-marketplace
claude plugin install engineering-paved-path@alona-s-ai-marketplace
```

Run these in your shell. In the VS Code or Cursor panel they do not run: type `/plugins`, add `AlenaMushko/alona-s-ai-marketplace` under **Marketplaces**, then install the plugin under **Plugins**.

Plugins run with your user permissions. Read a plugin's README, hooks and MCP configuration before installing it.

## Plugins

| Plugin | What you get | Use it when | Also installs |
| :- | :- | :- | :- |
| [`engineering-paved-path`](plugins/engineering-paved-path/README.md) | 12 skills | You write or review TypeScript code | nothing |
| [`research-tools`](plugins/research-tools/README.md) | 1 agent: `researcher` | You need an answer with evidence, from your code or the web | nothing |
| [`architecture-review`](plugins/architecture-review/README.md) | 1 agent: `architecture-reviewer` | You want boundaries checked in a diff, folders or a plan | `engineering-paved-path` |
| [`sdd-engineering`](plugins/sdd-engineering/README.md) | 5 agents, 2 skills | You build a feature from an approved spec and plan, tests first | the three above |

```mermaid
flowchart LR
  SDD[sdd-engineering] --> AR[architecture-review]
  SDD --> RT[research-tools]
  SDD --> EPP[engineering-paved-path]
  AR --> EPP
```

### Skills in `engineering-paved-path`

| Area | Skills |
| :- | :- |
| Backend | `onion-architecture`, `fastify-best-practices`, `drizzle-orm-patterns`, `postgresql-table-design` |
| Frontend | `frontend-architecture`, `react-best-practices`, `react-testing-library` |
| Shared | `typescript-expert`, `zod`, `unit-testing`, `security`, `mermaid-diagram` |

## Using the plugins

A **skill** is guidance that Claude follows. An **agent** is a separate worker with its own instructions and a limited set of tools. You can ask in plain words or name one exactly.

```text
/engineering-paved-path:security Is this upload handler safe?
```

```text
@agent-research-tools:researcher Which places read the ORDER_LIMIT setting?
```

```text
Save the diff against main to /tmp/change.diff and have the architecture-reviewer check it.
```

### Spec-driven development

`sdd-engineering` asks for your approval twice: of the spec and of the plan.

| Step | What you do | Result |
| :- | :- | :- |
| 1. Specify | `Use the spec-creator for this feature: <goal>. Feature directory: specs/<name>` | `spec.md` |
| 2. Approve | Read it and change `Status: draft` to `Status: approved` | |
| 3. Plan | `Use the implementation-planner for specs/<name>.` | `plan.md` |
| 4. Approve | Set the plan's status to `approved` | |
| 5. Run | `/sdd-engineering:run-plan specs/<name>` | Locked tests, code, `verification-report.md` |

The run needs a Git repository with a clean working tree, apart from the feature directory, and Node.js. It does not commit or push. See the [plugin guide](plugins/sdd-engineering/README.md) for options and a full example.

## Using the website

The [website](https://alenamushko.github.io/alona-s-ai-marketplace/) lists every plugin, skill and agent. It is built from the files in this repository, so it needs no separate editing.

- **Search** covers names, keywords, descriptions and the text of each component's documentation. A result can match on text that its card does not show.
- **Filters** narrow the list by type, keyword and author.
- **Copy install** copies the command for the plugin. A skill or agent is installed with its plugin, not on its own.
- **View details** opens the documentation and what the plugin declares it can run.
- **Setup guide** shows the command that adds the marketplace.
- **Stable** next to a version means that the newest release is also the stable one. **Latest · Stable** appears when a newer release is out: the plugin's page then lists the commands that return to the [stable](#stable-channel) one.

![A plugin page: documentation and installation commands](docs/images/website-plugin.png)

## Updating and removing

Auto-update is off by default for third-party marketplaces, and this repository does not change your settings.

| Task | How |
| :- | :- |
| Update one plugin | `claude plugin update <plugin>@alona-s-ai-marketplace`, or **Update now** on the **Installed** tab of `/plugin` |
| Update everything from this marketplace | `/plugin` → **Marketplaces** → **Update marketplace** |
| Turn on auto-update | `/plugin` → **Marketplaces** → `alona-s-ai-marketplace` → enable auto-update |
| Refresh the catalogue only | `claude plugin marketplace update alona-s-ai-marketplace` |
| Remove a plugin | `claude plugin uninstall <plugin>@alona-s-ai-marketplace` |
| Remove unused dependencies | `claude plugin prune` |

After an update, run `/reload-plugins` or start a new session.

**How a change reaches you:** the maintainer raises the plugin's `version` and adds a `CHANGELOG.md` entry, CI checks the pull request, and the merge to `main` publishes it. You receive it when you update. The website is rebuilt by the same merge.

## Stable channel

There are two channels. Each is a marketplace of its own, so choose one per plugin.

| Channel | Marketplace | Content |
| :- | :- | :- |
| Latest | `alona-s-ai-marketplace` | The newest release |
| Stable | `alona-s-ai-marketplace-stable` | The last release that was verified in a real project, pinned to its tag in [`channels/stable.json`](channels/stable.json). Now `sdd-engineering` 1.0.0 |

If a new release causes trouble, return to the stable one:

```bash
claude plugin uninstall sdd-engineering@alona-s-ai-marketplace
claude plugin prune    # removes the dependencies that came with it
claude plugin marketplace add https://raw.githubusercontent.com/AlenaMushko/alona-s-ai-marketplace/main/channels/stable.json
claude plugin install sdd-engineering@alona-s-ai-marketplace-stable
claude plugin list     # shows the active version
```

Then start a new session. To go back to the latest release, uninstall the stable copy and install `sdd-engineering@alona-s-ai-marketplace`. Each channel has its own plugin data, so finish a `run-plan` before you switch.

## Repository structure

```text
.claude-plugin/marketplace.json   the catalogue Claude Code reads
channels/stable.json              the catalogue of the stable channel
plugins/<name>/
├── .claude-plugin/plugin.json    name, version, dependencies
├── agents/  skills/              components, only those the plugin has
├── README.md  CHANGELOG.md  LICENSE
scripts/                          repository check, release, rollback
tests/                            tests of the scripts and plugins
site/                             the website (React, TypeScript, Vite)
specs/                            specifications and plans
docs/images/                      screenshots for this README
.github/workflows/validate.yml    checks, website build and deployment
```

## Development

Requires Node 22 or later, git and Claude Code.

```bash
node --test tests/*.test.mjs                  # tests
node scripts/check.mjs --base origin/main     # repository, version and rename rules
claude --plugin-dir ./plugins/<name>          # try a plugin from your copy
```

The website needs Node 22.18 or later:

```bash
cd site
npm ci
npm run dev        # http://127.0.0.1:5173/alona-s-ai-marketplace/
npm test
```

Every push to `main` runs the checks and, if they pass, deploys the website to GitHub Pages.

| Document | Content |
| :- | :- |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Adding a plugin, CI rules, versions, releasing, rolling back |
| [site/README.md](site/README.md) | Website commands and design limits |
| [MARKETPLACE-RESEARCH.md](MARKETPLACE-RESEARCH.md) | Design decisions and evidence |

## Security

Plugins run with your user permissions. Read a plugin's README, and any hooks or MCP configuration, before you install it. Report a vulnerability as described in [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE). The root licence covers this repository unless a directory has its own. Each plugin ships its own `LICENSE`, because installation copies only the plugin directory. Third-party notices are kept there.
