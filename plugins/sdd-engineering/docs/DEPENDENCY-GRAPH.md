# Dependency graph

## Plugins

```mermaid
flowchart TB
  SDD["sdd-engineering<br/>5 agents, 2 skills"]
  AR["architecture-review<br/>architecture-reviewer"]
  RT["research-tools<br/>researcher"]
  EPP["engineering-paved-path<br/>12 skills"]
  SDD -->|"^1.0.0"| AR
  SDD -->|"^1.0.0"| RT
  SDD -->|"^1.0.0"| EPP
  AR -->|"^1.0.0"| EPP
```

| Plugin | Needs | Why |
| :- | :- | :- |
| `sdd-engineering` | `engineering-paved-path` `^1.0.0` | Skills that the agents load |
| | `architecture-review` `^1.0.0` | `run-plan` starts its reviewer in the final gate |
| | `research-tools` `^1.0.0` | Facts for the spec and the plan |
| `architecture-review` | `engineering-paved-path` `^1.0.0` | Architecture rules when the project has none of its own |
| `research-tools` | none | |
| `engineering-paved-path` | none | |

There are no cycles. Claude Code does not detect them, so a test in the marketplace repository does.

`^1.0.0` accepts every 1.x version. A dependency with a new major version makes `sdd-engineering` fail to load until it supports that version, and the error names both.

## Who starts whom

```mermaid
flowchart LR
  U([You]) --> M[Main session]
  M --> SC[spec-creator]
  M --> IP[implementation-planner]
  M --> R["research-tools:researcher"]
  U --> RP["/sdd-engineering:run-plan"]
  RP --> IB[implementer-backend]
  RP --> IU[implementer-ui]
  RP --> PV[plan-verifier]
  RP --> AR["architecture-review:architecture-reviewer"]
  U --> WR["/sdd-engineering:workflow-retro"]
```

Agents never start other agents. `run-plan` works in the main session for that reason.

## Which agent can load which skill

All skills are in `engineering-paved-path`. An agent loads a skill only when its task needs it **and** your project uses that technology, or the approved plan introduces it.

| Skill | spec-creator | planner | backend | UI | architecture-reviewer |
| :- | :-: | :-: | :-: | :-: | :-: |
| `onion-architecture` | ✓ | ✓ | ✓ | | ✓ |
| `frontend-architecture` | ✓ | ✓ | | ✓ | ✓ |
| `security` | ✓ | ✓ | ✓ | ✓ | |
| `zod` | ✓ | ✓ | ✓ | | |
| `postgresql-table-design` | ✓ | ✓ | ✓ | | |
| `mermaid-diagram` | ✓ | | | ✓ | |
| `fastify-best-practices` | | | ✓ | | |
| `drizzle-orm-patterns` | | | ✓ | | |
| `typescript-expert` | | | ✓ | | |
| `react-best-practices` | | | | ✓ | |
| `react-testing-library` | | | | ✓ | |
| `unit-testing` | | | ✓ | ✓ | |

`plan-verifier` and `researcher` load no skills, so that they report facts and not general advice.
