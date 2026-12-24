# Cost baseline: sdd-engineering

What one successful run of the spec-driven workflow costs, before and after one optimization.

**Status:** the baseline is measured. The optimized run has not been done yet.

## Task

| | |
|---|---|
| Project | [CookBook_fool](https://github.com/AlenaMushko/CookBook_fool), plugin installed in [PR #27](https://github.com/AlenaMushko/CookBook_fool/pull/27) |
| Feature | Sign in with Google (NestJS backend, React frontend), 22 acceptance criteria, 10 plan tasks |
| Plugin | `sdd-engineering` 1.0.0, confirmed by the plugin path recorded in the session transcript |
| Start of the measured `run-plan` | commit `123c912` (approved spec and plan), mode `single`, at most 2 fix rounds |
| Date | 2026-12-24 |

## How cost is measured

Token counts come from the Claude Code session transcripts, main session and subagents, one session per stage. Cost is calculated
from list prices in USD per million tokens:

| Model | Input | Output | Cache write, 5 min | Cache write, 1 h | Cache read |
|---|---|---|---|---|---|
| Claude Opus 5.6 | 4.00 | 20.00 | 5.00 | 8.00 | 0.20 |
| Claude Sonnet 5.6 | 2.00 | 10.00 | 2.50 | 4.00 | 0.10 |

These are estimates, not an invoice. Calls that the transcript does not record, such as context compaction, are not counted.
"New tokens" are uncached input, output and cache writes.

Work done after the verification report (starting the app, looking into a local setup problem) is not counted.

## Baseline

| Stage | Who | New tokens | Cache reads | Cost, USD |
|---|---|---:|---:|---:|
| Specification | main session (Sonnet) | 54,670 | 573,491 | 0.31 |
| | spec-creator (Opus) | 311,059 | 773,073 | 2.14 |
| Plan | main session (Sonnet) | 77,508 | 573,014 | 0.40 |
| | implementation-planner (Opus) | 303,480 | 1,129,908 | 2.68 |
| `run-plan` | main session (Sonnet) | 154,870 | 5,259,069 | 1.30 |
| | implementer-backend, 9 runs (Sonnet) | 645,619 | 2,761,238 | 2.57 |
| | implementer-ui, 3 runs (Sonnet) | 207,997 | 898,084 | 0.77 |
| | architecture-reviewer (Sonnet) | 164,043 | 423,649 | 0.52 |
| | plan-verifier (Sonnet) | 168,897 | 974,051 | 0.68 |
| **Total** | | **2,088,143** | **13,365,577** | **11.37** |

By stage: specification 2.45, plan 3.08, `run-plan` 5.85.

**Cost per successful workflow: 11.37 USD** (one run, one success).

## Quality gate

A run counts as successful only if all of these hold:

1. Type check, lint, tests and build pass for backend and frontend.
2. The plan-verifier reports no `FAIL` and no `PARTIAL`.
3. The architecture review has no `CRITICAL` finding.
4. The locked tests, the spec and the plan are unchanged.

| Check | Baseline |
|---|---|
| Backend tests | 150 of 150 pass |
| Frontend tests | 50 Vitest and 5 Node tests pass |
| Type check, lint, build | pass (43 lint warnings, 0 errors) |
| Plan verification | 69 `PASS`, 0 `PARTIAL`, 0 `FAIL`, 7 `UNVERIFIED` |
| Acceptance criteria | 20 `PASS`, 2 `UNVERIFIED` (need a manual browser check) |
| Architecture review | `PASS_WITH_WARNINGS`, 4 warnings, 0 `CRITICAL` |
| Integrity of locked files | pass |
| Result | `PASSED_WITH_OPEN_ITEMS`, 0 fix rounds: **gate passed** |

Not verified: sign-in against real Google, because no Google credentials were configured.

## Optimization

**Change:** run the main session of `run-plan`, which only coordinates, on Claude Haiku instead of Claude Sonnet. The subagents
keep the models set in their definitions.

**Why:** the coordinator cost 1.30 of the 5.85 USD of `run-plan`, most of it by reading its own growing context again.

**Risk:** a weaker coordinator may miss a failed step or need more fix rounds. The quality gate decides.

**Repeat conditions:** a new branch from `123c912`, the same spec and plan, the same mode, the same two pauses for commits.
Specification and plan are not repeated; their cost is the same on both sides.

## Result

| | Before | After |
|---|---:|---:|
| `run-plan`, USD | 5.85 | not measured yet |
| Cost per successful workflow, USD | 11.37 | not measured yet |
| Fix rounds | 0 | not measured yet |
| Quality gate | passed | not measured yet |

One run on each side is a single observation, not an average: the same task can differ in cost between runs.
