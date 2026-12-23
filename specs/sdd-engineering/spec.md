# Spec: Spec Driven Development plugins
Spec ID: sdd-engineering
Parent: none
Created: 2026-12-23
Status: approved (2026-12-23, revision 2)
Supersedes: none

## Problem and user

The spec → plan → implement → verify workflow exists only inside [`dev-digest`](https://github.com/AlenaMushko/dev-digest). Its agents and skills are tied to that project's paths, scripts and hooks, so no other project can use them. This spec moves the reusable part into four plugins in this marketplace.

Users: developers who want the whole workflow in their own project, and developers who want only one part, such as the researcher.

Source: `dev-digest` at commit `c53fa16`. Labels: **[Verified]** was checked on 2026-12-23 against that commit, the official docs or a local test. **[Decision]** is a choice made here.

## Goals / Non-goals

Goals:
1. Installing `sdd-engineering` also installs everything it needs.
2. Each of the three dependencies is useful when installed alone.
3. The plugins work in a project that has nothing in common with DevDigest.

Non-goals: product specs, secrets, caches and DevDigest-specific instructions; the `/sdd` orchestrator; `test-writer`, `doc-writer`, `engineering-insights` and `pr-self-review`; hooks and MCP servers.

## The four plugins

| Plugin | Contains | Depends on |
| :- | :- | :- |
| `engineering-paved-path` | 12 skills: React, Fastify, architecture, testing, security, Zod, PostgreSQL, Drizzle, TypeScript, Mermaid | none |
| `research-tools` | agent `researcher` (read-only) | none |
| `architecture-review` | agent `architecture-reviewer` (read-only) | `engineering-paved-path` `^1.0.0` |
| `sdd-engineering` | agents `spec-creator`, `implementation-planner`, `implementer-backend`, `implementer-ui`, `plan-verifier`; skills `run-plan`, `workflow-retro` | the other three, each `^1.0.0` |

```text
plugins/
├── engineering-paved-path/
│   └── skills/<12 skills>/SKILL.md
├── research-tools/
│   └── agents/researcher.md
├── architecture-review/
│   ├── agents/architecture-reviewer.md
│   └── evals/
└── sdd-engineering/
    ├── agents/{spec-creator,implementation-planner,implementer-backend,implementer-ui,plan-verifier}.md
    ├── skills/run-plan/{SKILL.md,scripts/}
    ├── skills/workflow-retro/{SKILL.md,scripts/}
    ├── docs/DEPENDENCY-GRAPH.md
    └── evals/
```

Every plugin also has `.claude-plugin/plugin.json`, `README.md`, `CHANGELOG.md` (the version and release history) and `LICENSE`.

### Dependency graph

```mermaid
flowchart TB
  SDD["sdd-engineering<br/>5 agents, 2 skills"]
  EPP["engineering-paved-path<br/>12 skills"]
  AR["architecture-review<br/>architecture-reviewer"]
  RT["research-tools<br/>researcher"]
  SDD -->|"^1.0.0: skills for the agents"| EPP
  SDD -->|"^1.0.0: final gate"| AR
  SDD -->|"^1.0.0: facts for spec and plan"| RT
  AR -->|"^1.0.0: architecture skills"| EPP
```

## How it works together

```mermaid
flowchart LR
  I[Feature idea] --> SC[spec-creator]
  SC --> S[spec.md]
  S -->|user approves| P[implementation-planner]
  P --> PL[plan.md]
  PL -->|user approves| RP["/sdd-engineering:run-plan"]
  RP -->|Track: backend| IB[implementer-backend]
  RP -->|Track: ui| IU[implementer-ui]
  IB & IU --> G{Final gate}
  G --> PV[plan-verifier]
  G --> AR[architecture-reviewer]
  PV & AR -->|findings, max 2 fix rounds| RP
  PV & AR -->|pass| D[Report]
  D -.->|optional| WR["/sdd-engineering:workflow-retro"]
  R[researcher] -.->|facts| SC & P
```

The main session starts every agent; agents do not start each other. The user runs `spec-creator` and `implementation-planner` and approves each result by changing `Status: draft` to `Status: approved`. `run-plan` then runs without approval stops until it finishes or hits a hard stop. Each task follows RED (locked tests fail), GREEN (minimal code) and REFACTOR (one cleanup pass inside the owned files, then the same checks again).

## Which skills go where

All shared skills live once, in `engineering-paved-path`. Agents call them by full name, for example `engineering-paved-path:react-best-practices`. An agent in one plugin can load a skill from another this way [Verified: local test with two plugins].

| Skill | spec-creator | planner | implementer-backend | implementer-ui | architecture-reviewer | Project-specific lines to clean |
| :- | :-: | :-: | :-: | :-: | :-: | -: |
| `onion-architecture` | ✓ | ✓ | ✓ | | ✓ | 47 |
| `frontend-architecture` | ✓ | ✓ | | ✓ | ✓ | 24 |
| `security` | ✓ | ✓ | ✓ | ✓ | | 1 |
| `zod` | ✓ | ✓ | ✓ | | | 0 |
| `postgresql-table-design` | ✓ | ✓ | ✓ | | | 1 |
| `mermaid-diagram` | ✓ | | | ✓ | | 0 |
| `fastify-best-practices` | | | ✓ | | | 0 |
| `drizzle-orm-patterns` | | | ✓ | | | 0 |
| `typescript-expert` | | | ✓ | | | 0 |
| `react-best-practices` | | | | ✓ | | 0 |
| `react-testing-library` | | | | ✓ | | 0 |
| `unit-testing` | | | ✓ | ✓ | | 3 |

The table follows the source agents, except `unit-testing`: no source agent names it, and both implementers get it because they now write the acceptance tests (D-2). An implementer loads only the skills its task needs.

`researcher` and `plan-verifier` load no skills, as in the source. `run-plan` and `workflow-retro` stay in `sdd-engineering`, because they make sense only with its agents.

`next-best-practices` is not included (D-6). References to it in other skills and agents are removed. `typescript-expert/scripts/ts_diagnostic.py` is not copied: nothing refers to it.

## What changes compared with dev-digest

| Source | Change |
| :- | :- |
| `implementer-backend` and `implementer-ui` | Both kept, without DevDigest paths; their common rules move to the shared block (D-1, D-7) |
| Paths such as `server/`, `client/`, `reviewer-core/` | Replaced by explicit inputs: feature directory, files owned, verify commands, architecture rules |
| `.claude/agents/CONTEXT.md` | Reusable rules become a shared block inside each of the five `sdd-engineering` agents (D-7). `researcher` and `architecture-reviewer` carry their own rules, because they must work alone |
| `scripts/agent/*.py` (15 scripts, about 3,000 lines) | Only two needs remain: detecting changes to approved or locked files, and the retro report (D-3) |
| Write-guard hook | Not moved. Plugin agents ignore `hooks` in frontmatter [Verified: docs], so limits come from each agent's tool list, its prompt and the checks in `run-plan` |
| `researcher` tool list | `Bash` removed. The hook made it read-only; without it, only the tool list can. Cost: no `git log` or `git blame` |
| `run-plan` | Steps that used non-goal agents and skills are removed or replaced (D-2) |
| Replies fixed to Ukrainian | Replies follow the user's language |

## Decisions

- **D-1 Two implementers.** The plan gives every task a `Track` (`backend` or `ui`), and `run-plan` starts the matching agent. The two run in parallel only when they own separate files. The slides show a single `implementer`; the maintainer chose two on 2026-12-23.
- **D-2 Tests stay independent without `test-writer`.** For each track, `run-plan` starts a fresh implementer that writes only the acceptance tests and the empty stubs they import, confirms that they fail, and records their hashes. A different instance writes the code and may not edit those tests. Documentation becomes an ordinary plan task.
- **D-3 Scripts are rewritten in Node with built-in modules only,** as this repository requires. They are found through `${CLAUDE_SKILL_DIR}`. `run-plan` gets a hash check for the spec, plan and locked tests; `workflow-retro` gets the session report (588 lines of Python in the source).
- **D-4 `architecture-reviewer` takes rules as input and falls back to the shared skills.** It uses the rules named in the prompt, then the project's own docs, then the architecture skills of `engineering-paved-path`, which is a required dependency (revision 2). It works without `sdd-engineering`.
- **D-5 Metadata follows this repository.** The slide lists `name`, `version`, `owner` and `source` per plugin. Here `version` belongs only in `plugin.json` (rule C7), and the owner is `author` in `plugin.json`, because `owner` in a plugin entry causes a validator warning and fails rule C1 [Verified].
- **D-6 No `next-best-practices` in 1.0.0.** No licence was found at its source (`vercel-labs/next-skills`), and it has been retired upstream: Next.js 16.3 and later supplies this knowledge through its bundled docs and generated `AGENTS.md`. `frontend-architecture` already covers routing layout, the server/client boundary, metadata and images. Not covered: async request APIs, route handlers, runtime selection, bundling and self-hosting. `implementer-ui` reads the project's Next.js docs for these. A skill of our own can be added later in a minor version.
- **D-7 Shared rules are embedded, not read from a file.** An agent's `Read` of a plugin file outside the project was denied when no permission had been granted, and allowed with a `Read(...)` permission rule for the plugin folder [Verified: non-interactive test with `--plugin-dir`]. The five agents therefore carry an identical block of common rules, and a test keeps the copies equal. For the same reason, evidence that agents must read is stored inside the feature directory, and each `SKILL.md` must be usable without its reference files. The READMEs name the permission rule; the plugins never set it.
- **D-8 The project's stack decides, not the skills.** An agent loads a technology skill only if the project already uses that technology, or the approved plan introduces it. A NestJS or Prisma project does not get Fastify or Drizzle advice; the agent follows the project's own code and docs instead.
- **D-9 An interrupted run can continue.** `run-plan` records each finished step in `<feature-dir>/run/`. Started again, it checks the recorded hashes and continues from the first unfinished step.

## Platform behaviour

Checked on 2026-12-23 with Claude Code 2.1.311, using mock plugins in an isolated configuration.

| Question | Result |
| :- | :- |
| Are dependencies installed automatically? | Yes. Installing `sdd-engineering` added all three |
| Is `^1.0.0` enforced? | Yes, at load time. With `research-tools` 2.0.0 the install succeeded, but `sdd-engineering` failed to load and the error named both versions |
| Can a dependency be installed alone? | Yes |
| What if a dependency is removed? | Disabling it is refused. Uninstalling it only warns; `sdd-engineering` then fails to load, and the error gives the install command |
| Are dependency cycles detected? | **No.** They install without a warning, so our tests must find them (AC-14) |
| Can agents use skills from another plugin? | Yes, by full name |
| Which version introduced dependencies? | Not stated in the docs. The READMEs name 2.1.311 as the oldest tested version |

Not checked: the same read for a plugin *installed* from a marketplace, because an isolated configuration has no login. The clean install before the release checks it.

## Acceptance criteria

- **AC-1** The catalogue shall list the four plugins, and `node scripts/check.mjs` shall pass.
- **AC-2** WHEN a user installs `sdd-engineering` in a clean configuration, Claude Code shall also install and enable the three dependencies.
- **AC-3** WHEN one of the three dependencies is installed without `sdd-engineering`, each of its agents or skills shall complete a sample task; `architecture-review` shall bring `engineering-paved-path` with it.
- **AC-4** The files in `plugins/`, except licence notices and changelogs, shall contain no DevDigest name, repository reference, hardcoded path, script or project assumption. This includes examples and documentation.
- **AC-5** The plugins shall reference each other's skills and agents only by full name, and their own files only through `${CLAUDE_PLUGIN_ROOT}` or `${CLAUDE_SKILL_DIR}`, never `.claude/skills/`.
- **AC-6** `researcher`, `architecture-reviewer` and `plan-verifier` shall have no tool that can edit files or run shell commands.
- **AC-7** IF the spec or plan is not approved, THEN `run-plan` shall stop before any code is written and name the missing approval.
- **AC-8** IF an approved document or a locked test changes during a run, THEN `run-plan` shall stop and name the file.
- **AC-9** `run-plan` shall end with a report that gives a verdict for every acceptance criterion in the spec, and shall never commit or push.
- **AC-10** IF a critical finding remains after the allowed fix rounds (2 by default), THEN `run-plan` shall report the run as blocked.
- **AC-11** WHEN `workflow-retro` runs on a finished session, it shall report agents, launch order and tokens per role, and propose changes without applying them.
- **AC-12** Every plugin README shall cover installation, capabilities, usage, examples, dependencies, configuration, permissions, compatibility and limitations. The `sdd-engineering` README shall also link to `docs/DEPENDENCY-GRAPH.md` and cover how the four plugins work together, the workflow diagram, each agent's inputs and outputs, the approval steps and a complete example.
- **AC-13** Each plugin shall have a `CHANGELOG.md` with a `1.0.0` entry, and a `LICENSE` with the notices of everything copied into it.
- **AC-14** The repository tests shall fail when one of the four plugins is missing from the catalogue, and on a missing reference, a dependency cycle, an unsatisfied version range or a skill that exists in two plugins. They shall not limit the number of other plugins.
- **AC-15** WHERE a project does not use a technology and the approved plan does not introduce it, the agents shall not load the skill for it or recommend it.
- **AC-16** WHEN `run-plan` is started again after an interruption, it shall continue from the first unfinished step without repeating finished tasks.
- **AC-17** `run-plan` shall complete plans with only backend tasks, only UI tasks, and both.
- **AC-18** WHEN the website is built from a repository that contains the four plugins, its catalogue shall list all of them with every skill, agent and dependency from the manifests, search and filters shall find them, and the output shall contain no fixture data.

## Verification

| Criteria | How |
| :- | :- |
| AC-1 | CI: `scripts/check.mjs` |
| AC-4, AC-5, AC-6, AC-13, AC-14 | New `node:test` tests in `tests/` |
| AC-7, AC-8 | `node:test` for the hash script, plus an eval of `run-plan` |
| AC-9, AC-10, AC-11, AC-16, AC-17 | Runs on a small sample project: backend only, UI only, both, one interrupted, one with an unfixable finding |
| AC-15 | Eval with a NestJS and Prisma project |
| AC-2, AC-3 | Install from GitHub with a clean `CLAUDE_CONFIG_DIR` |
| AC-12 | Required sections: `node:test`. Content: review |
| AC-18 | Website build and browser check in a temporary worktree that merges both branches |

Evals use `claude plugin eval`. The source has evals only for `architecture-reviewer` and `unit-testing`, written for its own harness and partly about DevDigest rules. The reusable cases are converted, and new ones are written for the `sdd-engineering` agents.

## Licences

`dev-digest` is MIT with the notice "Copyright (c) 2026 Ivan Lapa", which must stay in every plugin that contains copied material.

- `fastify-best-practices`: from `mcollina/skills`, MIT. Its notice is added.
- `zod` (`pproenca/dot-skills`), `postgresql-table-design` (`wshobson/agents`), `drizzle-orm-patterns` (`giuseppe-trisciuoglio/developer-kit`), `typescript-expert` (`sickn33/antigravity-awesome-skills`): all MIT. Their notices are added.
- `security`, `react-best-practices`, `react-testing-library`, `mermaid-diagram`: no separate upstream is recorded; covered by the `dev-digest` licence.

## Rollout

1. `engineering-paved-path`, `research-tools`, then `architecture-review`, which depends on the first.
2. `sdd-engineering`, then the sample run.
3. After merging to `main`, tag the three dependencies first and `sdd-engineering` last. Version ranges are matched against `<name>--v<version>` tags; without a tag, the current copy is installed [Verified: docs].

Removing an input or renaming an agent in a dependency is a major version, because `sdd-engineering` relies on both.

## Open questions

None. The maintainer settled the implementers (D-1), the extra skills, `next-best-practices` (D-6), and in revision 2 the dependency of `architecture-review` (D-4).
