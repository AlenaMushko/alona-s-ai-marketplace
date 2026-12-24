# alona-s-ai-marketplace

A public marketplace of Claude Code plugins.

## Plugins

| Plugin | What it does | Depends on |
| :- | :- | :- |
| [`sdd-engineering`](plugins/sdd-engineering/README.md) | Spec Driven Development: spec, plan, test-first implementation and verification | the three below |
| [`architecture-review`](plugins/architecture-review/README.md) | Read-only architecture review of diffs, paths and plans | `engineering-paved-path` |
| [`research-tools`](plugins/research-tools/README.md) | Read-only research in your codebase and on the web | none |
| [`engineering-paved-path`](plugins/engineering-paved-path/README.md) | Twelve engineering skills: architecture, React, Fastify, PostgreSQL, testing, security and more | none |

Dependencies are installed automatically.

## Install

```bash
claude plugin marketplace add AlenaMushko/alona-s-ai-marketplace
claude plugin install <plugin>@alona-s-ai-marketplace
```

Run these in your shell. In the VS Code or Cursor panel they do not run: type `/plugins`, add `AlenaMushko/alona-s-ai-marketplace` under **Marketplaces**, then install the plugin under **Plugins**.

Plugins run with your user permissions. Read a plugin's README, hooks and MCP configuration before installing it.

## Updates

Auto-update is off by default for third-party marketplaces, and this repository does not change your settings.

**Turn on auto-update (optional):** run `/plugin`, open the **Marketplaces** tab, select `alona-s-ai-marketplace` and enable auto-update.

**Update manually:**

- One plugin: `claude plugin update <plugin>@alona-s-ai-marketplace`, or **Update now** on the **Installed** tab of `/plugin`.
- All installed plugins from this marketplace: **Marketplaces** tab, **Update marketplace**.

`claude plugin marketplace update alona-s-ai-marketplace` refreshes the catalogue only; it does not update installed plugins.

After an update, run `/reload-plugins` or start a new session.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE). The root licence covers this repository unless a directory has its own. Each plugin ships its own `LICENSE`, because installation copies only the plugin directory.
