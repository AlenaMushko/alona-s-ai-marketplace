# sdd-engineering

Spec Driven Development for Claude Code. You agree on **what** to build in a specification, then on **how** in a plan. After that, agents write the tests, write the code and check the result against the specification.

- You approve twice: the spec and the plan. In between and afterwards the agents work alone.
- Acceptance tests are written before the code, by a different agent, and are then locked.
- Every acceptance criterion ends with a verdict and evidence.
- Nothing is committed or pushed.

## Installation

```bash
claude plugin marketplace add AlenaMushko/alona-s-ai-marketplace
claude plugin install sdd-engineering@alona-s-ai-marketplace
```

Run these in your shell. In the VS Code or Cursor panel they do not run: type `/plugins`, add `AlenaMushko/alona-s-ai-marketplace` under **Marketplaces**, then install `sdd-engineering` under **Plugins**.

This also installs the three plugins it depends on. Then run `/reload-plugins` or start a new session.

## Capabilities

**Agents**

| Agent | Input | Output | Can change files |
| :- | :- | :- | :- |
| `spec-creator` | The goal, a feature directory, and designs or research if you have them | `spec.md` with testable criteria, or questions | Told to write only the spec |
| `implementation-planner` | A feature directory with an approved spec | `plan.md` with tasks, owned files, acceptance tests and commands | Told to write only the plan |
| `implementer-backend` | One `backend` task, or the test rows of that track | Code or acceptance tests, and a short report | Files owned by the task |
| `implementer-ui` | One `ui` task, or the test rows of that track | Code or acceptance tests, and a short report | Files owned by the task |
| `plan-verifier` | Spec, plan, diff and saved check results | `PASS`, `PARTIAL`, `FAIL` or `UNVERIFIED` for each criterion, with evidence | No, it has no tools for it |

**Skills** (you start them; Claude does not start them on its own)

| Skill | What it does |
| :- | :- |
| `/sdd-engineering:run-plan` | Carries out an approved plan and writes a verification report |
| `/sdd-engineering:workflow-retro` | Shows which agents ran and how many tokens they used, and proposes improvements |

### How the four plugins work together

```mermaid
flowchart LR
  I[Idea] --> SC[spec-creator]
  SC --> S[spec.md]
  S -->|you approve| P[implementation-planner]
  P --> PL[plan.md]
  PL -->|you approve| T[Tests, locked]
  subgraph run-plan
    T --> C[Code, task by task]
    C --> G{Final gate}
    G --> PV[plan-verifier]
    G --> AR["architecture-reviewer<br/>(architecture-review)"]
    PV & AR -->|"must be fixed, max 2 rounds"| C
  end
  PV & AR --> D[verification-report.md]
  R["researcher<br/>(research-tools)"] -.->|facts| SC & P
  K["12 skills<br/>(engineering-paved-path)"] -.-> SC & P & C & AR
```

The full picture, with every skill and agent, is in [docs/DEPENDENCY-GRAPH.md](docs/DEPENDENCY-GRAPH.md).

## Usage

### 1. Write the spec

```text
Use the spec-creator for this feature: customers can cancel an order within 30 minutes.
Feature directory: specs/order-cancellation
```

If something important is open, the agent returns questions with options. Answer them, and Claude passes the answers on. For facts from the code or the web, ask for the `researcher` first and mention its report.

### 2. Approve the spec

Read `specs/order-cancellation/spec.md`. When you agree, change one line yourself:

```diff
-Status: draft
+Status: approved
```

### 3. Plan it and approve the plan

```text
Use the implementation-planner for specs/order-cancellation.
```

Check the tasks, the files and the acceptance tests in `plan.md`, then set its status to `approved` in the same way. If the plan recommends an architecture review, ask for one first: "Have the architecture-reviewer check the plan in specs/order-cancellation/plan.md."

### 4. Run it

```text
/sdd-engineering:run-plan specs/order-cancellation
```

| Option | Meaning | Default |
| :- | :- | :- |
| `mode:single` | One task after another | What the plan says |
| `mode:multi` | Independent tasks at the same time. Faster, and uses more tokens | |
| `max-fix:N` | Fix rounds after the final gate, 0 to 5 | 2 |

The working tree must be clean, except for the feature directory, so that the run's changes can be told apart from yours.

### 5. Read the report

`specs/order-cancellation/verification-report.md` starts with one of three results:

| Result | Meaning |
| :- | :- |
| `PASSED` | Every criterion has a test that passed, all checks passed and there is no critical finding |
| `PASSED_WITH_OPEN_ITEMS` | Nothing must be fixed, but something needs a person, for example a manual check |
| `BLOCKED` | A problem remains that the run may not solve alone. The report says what and why |

Then review the diff and commit it yourself.

### Continue an interrupted run

Start the same command again. The run checks that the approved documents and locked tests have not changed, then continues with the first unfinished step.

### When a run stops

| Reason | What to do |
| :- | :- |
| The spec or plan is not approved | Review it and set its status |
| An approved document or a locked test changed | If you did not change it, undo the change. Then start the command again |
| The same failure appears twice | Read the output in the report. Often the task or the test needs a decision |
| The spec, plan or a locked test is wrong | Correct it yourself and start the command again. The run names the changed files and asks you to confirm them. The report mentions the change |

## Examples

### From the idea to the result

**You:** "Use the spec-creator: customers can cancel an order within 30 minutes. Feature directory: specs/order-cancellation"

**spec-creator** asks: is the limit counted from placing or from paying? What happens to a shipped order? You answer both.

**`spec.md`** (extract):

```markdown
- **AC-1** (US-1) WHEN a customer cancels an order less than 30 minutes after placing it, the orders API shall set its status to `cancelled`.
- **AC-2** (US-1) IF 30 minutes or more have passed, THEN the orders API shall respond with 409 and leave the order unchanged.
- **AC-3** (US-1) WHILE an order can be cancelled, the order page shall show the button "Cancel order".
```

**`plan.md`** (extract), after you approved the spec:

```markdown
## Acceptance tests (locked)
| Test file | Track | Covers | Command | Stubs |
|---|---|---|---|---|
| `test/orders/cancel.test.ts` | backend | AC-1, AC-2 | `npx vitest run test/orders/cancel.test.ts` | `cancelOrder` in `src/orders/cancel.ts` |
| `test/ui/CancelButton.test.tsx` | ui | AC-3 | `npx vitest run test/ui/CancelButton.test.tsx` | `CancelButton` |

### T1: Cancel endpoint
- **Track:** backend
- **Files owned:** create `src/orders/cancel.ts`; modify `src/orders/routes.ts`
- **Verify:** `npm run typecheck`; `npx vitest run test/orders/cancel.test.ts`
```

**`/sdd-engineering:run-plan specs/order-cancellation`**

1. `implementer-backend` and `implementer-ui` write the tests. The tests fail, as they should, and are locked.
2. A fresh `implementer-backend` writes the endpoint. A fresh `implementer-ui` writes the button.
3. `plan-verifier` finds that no test covers exactly 30 minutes and gives AC-2 `PARTIAL`. `architecture-reviewer` finds nothing.
4. The missing test would mean changing a locked test, so the run stops as `BLOCKED` and tells you which case is missing. You add it to the test, start the command again and confirm that the change is yours.

**`verification-report.md`** after that:

```markdown
Result: PASSED
| ID | Verdict | Evidence | Open |
|---|---|---|---|
| AC-1 | PASS | `src/orders/cancel.ts:14`, test "AC-1 cancels after 29:59" | |
```

### Only one agent

Every agent also works without `run-plan`:

```text
@agent-sdd-engineering:plan-verifier
Spec: specs/order-cancellation/spec.md  Plan: specs/order-cancellation/plan.md
Changes: /tmp/change.diff, /tmp/files.txt  Check results: /tmp/checks.md
```

### Look back

```text
/sdd-engineering:workflow-retro
```

## Dependencies

| Plugin | Version | Used for |
| :- | :- | :- |
| [`engineering-paved-path`](https://github.com/AlenaMushko/alona-s-ai-marketplace/tree/main/plugins/engineering-paved-path) | `^1.0.0` | Skills for architecture, frameworks, tests and security |
| [`research-tools`](https://github.com/AlenaMushko/alona-s-ai-marketplace/tree/main/plugins/research-tools) | `^1.0.0` | Facts for the spec and the plan |
| [`architecture-review`](https://github.com/AlenaMushko/alona-s-ai-marketplace/tree/main/plugins/architecture-review) | `^1.0.0` | The architecture review in the final gate |

Claude Code installs them automatically. If one is removed or has another major version, `sdd-engineering` does not load, and the error says which one and how to install it. `run-plan` also needs Git, and Node.js for its script (tested with version 22).

## Configuration

There is no settings file. What you can control:

| What | How |
| :- | :- |
| Location of specs | Name the feature directory. Without one, the agents follow your project's convention or use `specs/<name>/` |
| Commands for tests and checks | The planner takes them from your project. Correct them in the plan before you approve it |
| Architecture and code rules | Write them in `CLAUDE.md`, `AGENTS.md` or your architecture docs. They win over the skills |
| Parallel work and fix rounds | `mode:` and `max-fix:` |
| Models | `spec-creator` and `implementation-planner` use `opus`, the others `sonnet` |

**Files that a run creates**

| Path | Content |
| :- | :- |
| `<feature-dir>/run/` | State, diff and check results. Do not commit it; you can delete it after the run |
| `<feature-dir>/verification-report.md` | The result |
| `~/.claude/plugins/data/` | Hashes of the approved documents and locked tests, and retro reports |

## Permissions

The plugin has no hooks and no MCP servers, and never changes your settings. It pre-approves one thing for each skill: running its own script.

| Component | Tools |
| :- | :- |
| `spec-creator`, `implementation-planner` | Read, search, write files, load skills. No shell |
| `implementer-backend`, `implementer-ui` | The same, and a shell for your project's checks |
| `plan-verifier` | Read and search only |

During `run-plan`, Claude Code asks before it edits files or runs your test commands, as usual. For a run without interruptions, allow your own check commands and accept edits for the session, for example:

```json
{ "permissions": { "allow": ["Bash(npm run typecheck)", "Bash(npx vitest run *)"] } }
```

Skills also have reference files outside your project. The agents work without them. To allow reading them, add `"Read(~/.claude/plugins/**)"`.

## Compatibility

- Oldest tested version of Claude Code: 2.1.311.
- Any language, framework and test runner that works from the command line. A technology skill is used only if your project already uses that technology.
- The two tracks are roles, not technologies. A command-line tool or a library uses only `backend`.
- macOS and Linux. Windows was not tested.

## Limitations

- **Limits on writing are instructions plus detection, not a sandbox.** An implementer has a shell, so it could technically change any file. `run-plan` finds changes to locked files and to files outside the plan afterwards, and stops.
- Verdicts come from a model that reads code and tests. They make a review easier but do not replace it.
- Checks that need a browser, a running service or a person end as `UNVERIFIED`.
- A run uses many tokens, because every task gets a fresh agent. For a change in one or two files, working directly with Claude is cheaper.
- `run-plan` needs a Git repository and a clean working tree.
- `workflow-retro` reads Claude Code's session files. Their format is not a documented interface. If it changes, the report stops with a message.
- There is no agent that writes documentation. Plan it as an ordinary task.

## Licence

[MIT](LICENSE).
