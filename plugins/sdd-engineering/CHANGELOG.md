# Changelog

This plugin follows [Semantic Versioning](https://semver.org). These are major changes: renaming an agent or a skill, removing an input or option, and changing the plan format in a way that breaks approved plans.

## 1.1.1 - 2026-12-26

- Roll back to 1.0.0. Rollback rehearsal: return to the verified stable version.

## 1.1.0 - 2026-12-26

- `run-plan` names the active plugin version in its first reply, records it in `state.json` and writes it into the verification report. A run continued with another version says so in the notes.

## 1.0.1 - 2026-12-24

- The description of the `run-plan` skill says that it replies in the user's language.

## 1.0.0

First release, adapted from [`dev-digest`](https://github.com/AlenaMushko/dev-digest) at commit `c53fa16`:

- Agents `spec-creator`, `implementation-planner`, `implementer-backend`, `implementer-ui` and `plan-verifier`, without project-specific paths, commands or versions.
- Skill `run-plan`: locked acceptance tests, code by track, an independent final gate, limited fix rounds, and continuing after an interruption.
- Skill `workflow-retro`: agents, order and tokens of a session, with proposals.
- The Python scripts are replaced by two small Node.js scripts without packages.
- Requires `engineering-paved-path`, `research-tools` and `architecture-review` `^1.0.0`.
