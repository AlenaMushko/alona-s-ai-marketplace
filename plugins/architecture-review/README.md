# architecture-review

A read-only agent that checks architectural boundaries in a diff, a set of files or an implementation plan. It reports findings with quoted code and a clear verdict, and never edits anything.

It works on its own. [`sdd-engineering`](https://github.com/AlenaMushko/alona-s-ai-marketplace/tree/main/plugins/sdd-engineering) also uses it in its final gate.

## Installation

```bash
claude plugin marketplace add AlenaMushko/alona-s-ai-marketplace
claude plugin install architecture-review@alona-s-ai-marketplace
```

Run these in your shell. In the VS Code or Cursor panel they do not run: type `/plugins`, add `AlenaMushko/alona-s-ai-marketplace` under **Marketplaces**, then install `architecture-review` under **Plugins**.

This also installs `engineering-paved-path`. Then run `/reload-plugins` or start a new session.

## Capabilities

| Agent | Mode | What it reviews |
| :- | :- | :- |
| `architecture-reviewer` | `diff` | Only the changed lines. Older problems are listed separately and do not affect the verdict |
| | `paths` | Files or folders as they are now |
| | `plan` | A plan before any code exists: file placement, interfaces, contract changes |

It checks dependency direction, thin handlers and pages, where data access lives, ports and wiring, module and feature boundaries, shared contracts, the server/client boundary and file placement. It does not comment on style, naming, tests or general security.

**Which rules it uses**, in this order:

1. rules that you name in the request;
2. your project's own documents, such as `CLAUDE.md`, `AGENTS.md` and architecture docs;
3. the skills `onion-architecture` and `frontend-architecture` from `engineering-paved-path`, for what is still open.

Your project's rules always win over the skills.

**Verdicts**

| Verdict | Meaning |
| :- | :- |
| `BLOCK` | At least one `CRITICAL` finding, confirmed by reading the code again |
| `PASS_WITH_WARNINGS` | Only `WARNING` or `SUGGESTION` findings |
| `PASS` | No findings |

## Usage

The agent has no shell, so it needs the diff as text or as a file. In a normal session, Claude prepares it for you:

```text
Save the diff against main to /tmp/change.diff and have the architecture-reviewer check it.
```

Exact name, with explicit inputs:

```text
@agent-architecture-review:architecture-reviewer
mode: paths
scope: src/orders, src/payments
rules: docs/architecture.md
```

## Examples

A change adds `private repo = new PgOrderRepository()` to a service:

```markdown
# Architecture review: change.diff — BLOCK

**Scope:** mode diff, 2 files
**Rules used:** engineering-paved-path:onion-architecture

## Findings
| # | Severity | Verified | Rule | Location | Evidence | Fix |
|---|---|---|---|---|---|---|
| 1 | CRITICAL | yes | onion-architecture §10: implementations are constructed only in the composition root | `src/orders/service.ts:4` | `private repo = new PgOrderRepository();` | Accept an `OrderStore` through the constructor and create the repository in the module wiring |
```

More requests:

```text
Have the architecture-reviewer check the plan in specs/refunds/plan.md before we start.
Have the architecture-reviewer audit src/features/billing. Only report boundary problems.
```

## Dependencies

| Plugin | Version | Why |
| :- | :- | :- |
| [`engineering-paved-path`](https://github.com/AlenaMushko/alona-s-ai-marketplace/tree/main/plugins/engineering-paved-path) | `^1.0.0` | Supplies the architecture skills used when your project has no rule of its own |

Claude Code installs it automatically. If you remove it, `architecture-review` stops loading and the error shows the command to install it again.

## Configuration

There are no settings. The best way to tune the review is to write your architecture rules in a document in your repository, for example `docs/architecture.md`, and mention it in `CLAUDE.md`. The agent uses the `sonnet` model.

## Permissions

The agent has `Read`, `Grep`, `Glob` and `Skill`. It cannot edit files or run commands, and it does not use the network. The plugin has no hooks, MCP servers or scripts.

## Compatibility

- Oldest tested version of Claude Code: 2.1.311.
- Any language with your own rules. The fallback skills are written for TypeScript and JavaScript; the agent maps them to the stack you use.

## Limitations

- Without a shell, the agent cannot create a diff, run a dependency checker or read Git history. Give it the results if you have them.
- It judges by reading code. For rules that must never be broken, add an automated check, for example with `dependency-cruiser` or `eslint-plugin-boundaries`.
- Very large diffs are reviewed less thoroughly. Split them by module.
- Two runs can word findings differently, or differ on borderline severities.

## Licence

[MIT](LICENSE).
