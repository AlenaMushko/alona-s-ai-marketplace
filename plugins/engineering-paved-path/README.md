# engineering-paved-path

Twelve engineering skills for TypeScript projects. Claude loads a skill when a task matches it, so the same rules apply whether you are writing a repository, reviewing a component or designing a table.

The plugin works on its own. It is also the shared skill library for [`architecture-review`](https://github.com/AlenaMushko/alona-s-ai-marketplace/tree/main/plugins/architecture-review) and [`sdd-engineering`](https://github.com/AlenaMushko/alona-s-ai-marketplace/tree/main/plugins/sdd-engineering).

## Installation

```bash
claude plugin marketplace add AlenaMushko/alona-s-ai-marketplace
claude plugin install engineering-paved-path@alona-s-ai-marketplace
```

Run these in your shell. In the VS Code or Cursor panel they do not run: type `/plugins`, add `AlenaMushko/alona-s-ai-marketplace` under **Marketplaces**, then install `engineering-paved-path` under **Plugins**.

Then run `/reload-plugins` or start a new session.

## Capabilities

| Skill | Area | What it covers |
| :- | :- | :- |
| `onion-architecture` | Backend | Layers, import rules, ports and adapters, transactions, dependency injection, tests per layer |
| `fastify-best-practices` | Backend | Routes, plugins, schema validation, errors, hooks, authentication, deployment |
| `drizzle-orm-patterns` | Backend | Schemas, queries, relations, transactions, migrations |
| `postgresql-table-design` | Backend | Data types, constraints, indexes, partitioning, PostgreSQL features |
| `frontend-architecture` | Frontend | Where files live, logic and UI separation, server/client boundary, state and effects, caching, SEO |
| `react-best-practices` | Frontend | Catalogue of React rules and anti-patterns, each with a severity |
| `react-testing-library` | Frontend | User-flow tests for components and hooks with Vitest |
| `zod` | Shared | 43 rules for schemas, parsing, type inference and errors |
| `typescript-expert` | Shared | Type-level programming, compiler performance, tooling, migrations |
| `unit-testing` | Shared | Plain unit tests: behaviour from the spec, isolation, time, mocks, integrity |
| `security` | Shared | OWASP Top 10:2025, authentication, input handling, uploads, secrets |
| `mermaid-diagram` | Shared | Flowcharts, sequence, class, ER and state diagrams in Markdown |

The two architecture skills cover structure and file placement. The framework skills cover APIs. They refer to each other instead of repeating rules.

## Usage

**Automatically.** Describe the task. Claude picks a skill by its description:

```text
Add an endpoint that lists a customer's orders.
```

**By name**, when you want a specific one:

```text
/engineering-paved-path:onion-architecture Where should the retry logic for the payment API go?
```

**From your own agents**, by full name:

```yaml
---
name: my-reviewer
description: Reviews pull requests
tools: Read, Grep, Glob, Skill
---
Load `engineering-paved-path:security` before reviewing authentication code.
```

## Examples

| You ask | Skill | What you get |
| :- | :- | :- |
| "This route queries the database directly. Refactor it." | `onion-architecture` | A thin route, a service that uses a port, and a repository |
| "Where should this hook live?" | `frontend-architecture` | A location based on who uses the hook, in your project's existing layout |
| "Design tables for subscriptions and invoices" | `postgresql-table-design` | Types, keys, constraints, and indexes for the queries you name |
| "Write tests for `applyDiscount` from this spec" | `unit-testing` | Tests with literal expected values, including each boundary |
| "Is this upload handler safe?" | `security` | Findings backed by a traced data flow |

## Dependencies

None. No package, service or API key is needed. Commands in the examples, such as `drizzle-kit`, belong to the tools they describe.

## Configuration

There are no settings. To change a rule for your project, write your own convention in `CLAUDE.md`, `AGENTS.md` or your architecture docs. The two architecture skills say explicitly that project documents win.

To stop Claude from using one skill, add a permission rule to your settings:

```json
{ "permissions": { "deny": ["Skill(engineering-paved-path:mermaid-diagram)"] } }
```

## Permissions

The plugin contains only Markdown and small example files: no hooks, no MCP servers, no scripts that run. It does not pre-approve any tools.

Several skills have extra reference files. In a non-interactive session or in a subagent, Claude Code may refuse to read files outside your project. Each `SKILL.md` is usable without them. To allow the reference files, add this to your settings:

```json
{ "permissions": { "allow": ["Read(~/.claude/plugins/**)"] } }
```

The rule covers every installed plugin. The plugin never changes your settings itself.

## Compatibility

- Oldest tested version of Claude Code: 2.1.311.
- Any operating system that runs Claude Code.
- The skills are written for TypeScript and JavaScript. `onion-architecture` and `postgresql-table-design` are also useful with other languages.
- `security` uses React, Express, MongoDB and JWT in its examples. `onion-architecture` uses Fastify, Zod and Drizzle. The rules themselves are not tied to these tools.

## Limitations

- Skills are guidance, not enforcement. Use a linter, tests and review for rules that must never be broken.
- Libraries change. Check the version installed in your project before using an API from an example.
- There is no Next.js API skill. `frontend-architecture` covers its structure, metadata and server/client boundary; for the rest, use the documentation of your Next.js version.
- The skills are in English. Claude still answers in your language.

## Licence

[MIT](LICENSE). Five skills come from other open-source projects; their notices are in the same file.
