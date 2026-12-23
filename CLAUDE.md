# Repository notes

Claude Code plugin marketplace. Plugins live in `plugins/<name>/`; the catalogue is `.claude-plugin/marketplace.json`.

- Before committing: `node --test tests/*.test.mjs` and `node scripts/check.mjs`.
- Rules, versioning and releases: `CONTRIBUTING.md`. Design and evidence: `MARKETPLACE-RESEARCH.md`.
- Change `scripts/check.mjs` test-first. It must not re-implement what `claude plugin validate` does.
- Node built-in modules only.
- Do not add settings that change a user's auto-update or marketplace configuration.
