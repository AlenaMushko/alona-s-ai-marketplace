# Security

## Reporting a vulnerability

Use **Report a vulnerability** on the repository's Security tab. If that button is not available, open an issue asking for a private contact, without any details of the problem.

Fixes apply to the latest version on `main`.

## What installing a plugin means

Hooks, MCP servers, LSP servers and monitors run with your user permissions, outside Claude Code's sandbox. Skills and agents become instructions to Claude. With auto-update on, files you reviewed can change later.

## Rules for plugins

- **Hooks and scripts:** readable source in the plugin; no downloading and executing code; quote variables in shell form.
- **MCP servers:** `https` or `wss` for remote servers; list every host in the plugin README; pin package versions.
- **Secrets:** never commit them. Use `userConfig` with `"sensitive": true`, or environment variables.
- **Dependencies:** registry packages with a committed lockfile.
- **Data:** say what is read, stored and sent.

CI scans git history with gitleaks and checks referenced paths. Neither finds everything, so review is the main control.

**A leaked secret must be revoked.** Removing it from the repository is not enough.
