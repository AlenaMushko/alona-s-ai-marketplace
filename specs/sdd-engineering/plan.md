# Plan: Spec Driven Development plugins
Spec ID: sdd-engineering
Spec: [`spec.md`](spec.md) (revision 2, approved 2026-12-23)
Status: approved (2026-12-23)

The plan adds no requirements. Requirement text stays in `spec.md`; this file orders the work and maps it to IDs. Results are in section 6.

## 1. Approach

- Work on a new branch `sdd-plugins` from `main`. The plugins do not need the website, and `main` already has the check, release and rollback scripts.
- Source files come from `dev-digest` at commit `c53fa16`, never from its current `main`.
- All four plugins go into one pull request with version `1.0.0`. After a merge, rule C8 requires a version increase for every change, so problems found in the sample run must be fixed before it.
- `scripts/check.mjs` does not change. New content rules live in `tests/plugins.test.mjs`, which CI already runs through `tests/*.test.mjs`.

## 2. Tasks

| # | Task | Depends on | Covers |
| :- | :- | :- | :- |
| T0 | Branch, and one check of file access for an installed plugin | none | D-7 |
| T1 | Content tests, failing | T0 | AC-4, AC-5, AC-6, AC-12, AC-13, AC-14 |
| T2 | `engineering-paved-path` | T1 | AC-1, AC-3 |
| T3 | `research-tools` | T1 | AC-1, AC-3, AC-6 |
| T4 | `architecture-review` and its evals | T2 | AC-1, AC-3, AC-6 |
| T5 | `integrity.mjs` | T1 | AC-7, AC-8 |
| T6 | `session-report.mjs` | T1 | AC-11 |
| T7 | Five `sdd-engineering` agents | T2, T3, T4 | AC-4, AC-5, AC-6, AC-15 |
| T8 | Skill `run-plan` | T5, T7 | AC-7 to AC-10, AC-16, AC-17 |
| T9 | Skill `workflow-retro` | T6, T7 | AC-11 |
| T10 | `sdd-engineering` manifest, README, dependency graph, changelog, licence | T8, T9 | AC-1, AC-12, AC-13 |
| T11 | Evals for `sdd-engineering` | T10 | AC-7, AC-8, AC-15 |
| T12 | Sample project runs | T10 | AC-9, AC-10, AC-11, AC-16, AC-17 |
| T13 | Full checks, website integration gate, local acceptance | T11, T12 | AC-1, AC-18 |
| T14 | Clean install and release tags | T13 merged | AC-2, AC-3 |

T2, T3, T5 and T6 are independent and can be done in any order. Only `marketplace.json` is shared: each plugin task adds its own entry, one at a time, because rule C4 rejects an unlisted plugin directory.

## 3. Task details

### T0. Branch and access check
- Create the branch and move `specs/sdd-engineering/` onto it.
- Install a two-plugin fixture from a local marketplace. Check whether an agent can read a skill's reference file in interactive and non-interactive mode. The test behind D-7 used `--plugin-dir`, not an installed plugin.
- **Done when:** the result is written into D-7. If reading needs permission, the READMEs say which permission to grant. The plugins never change user settings.

### T1. Content tests
- Create `tests/plugins.test.mjs`. It checks:
  - the catalogue contains the four plugins (others are allowed), `sdd-engineering` declares three dependencies at `^1.0.0`, and `architecture-review` declares `engineering-paved-path` at `^1.0.0`;
  - no DevDigest name, package or path (`devdigest`, `dev-digest`, `reviewer-core`, `vendor/shared`, `scripts/agent`, `INSIGHTS.md`, `server/clones`), except in `LICENSE` and `CHANGELOG.md`;
  - no `.claude/skills/` or `.claude/agents/`, and no reference to an excluded skill or agent;
  - every `<plugin>:<name>` reference points to an existing skill or agent, and every relative link in a skill resolves;
  - the three read-only agents have none of `Write`, `Edit`, `MultiEdit`, `NotebookEdit`, `Bash`;
  - there are no dependency cycles, every range matches the version in the repository, and no skill exists in two plugins;
  - the shared rules block is identical in the five agents;
  - every plugin has a changelog entry for its version, the required licence notices and the README sections of AC-12.
- Generic folder names such as `server/` and `client/` can be valid examples, so they are reviewed by hand, not banned.
- **Done when:** the tests fail because the plugins are missing. Each rule is also shown to fail on a small bad fixture.

### T2. `engineering-paved-path`
- Copy the 12 skills. Leave out `ts_diagnostic.py`, `tile.json` and `next-best-practices`.
- Generalise `onion-architecture` (47 lines) and `frontend-architecture` (24 lines): remove the DevDigest sections and legacy tables, keep the layer and placement rules, use neutral examples. Clean the few lines in `unit-testing`, `security` and `postgresql-table-design`.
- Change skill references to full names. Replace "this repo uses Zod 3" with "check the installed version".
- Convert the useful `unit-testing` eval cases to `claude plugin eval`.
- `LICENSE` contains the `dev-digest` notice and the five upstream notices.
- **Done when:** the T1 tests and `check.mjs` pass for this plugin, and `onion-architecture` and `frontend-architecture` have been read through in full.

### T3. `research-tools`
- Port `researcher` without `Bash`. Keep the interview step, evidence rules, privacy rule and report formats. Remove the DevDigest reading order and library versions.
- **Done when:** the tests pass, and one repository question and one external question return reports with sources.

### T4. `architecture-review`
- Port `architecture-reviewer` with the modes `diff`, `paths` and `plan`. Inputs: scope, a diff or file list, and optional rules.
- Replace checks A to D, which are DevDigest rules, with the rule order from D-4. Put the severity definitions in the agent itself.
- Convert the reusable eval cases: the checkout diff with two violations, and the harmless refactor that must give no findings. Drop the `reviewer-core` case.
- Declare `engineering-paved-path` `^1.0.0` in the manifest.
- **Done when:** the tests and evals pass.

### T5. `integrity.mjs`
Location: `skills/run-plan/scripts/`. Tests first, in `tests/integrity.test.mjs`.

| Command | Result |
| :- | :- |
| `approved <spec> <plan>` | Fails and names each document whose `Status:` is not `approved` |
| `start --runs <dir> <feature-dir>` | Creates the folder of a new run with a unique name and prints the run ID |
| `record --run <dir> <file>...` | Saves SHA-256 hashes; refuses to replace a hash already recorded |
| `verify --run <dir>` | Fails and names each changed or deleted file; also fails if nothing was recorded |

- Hashes are stored in `${CLAUDE_PLUGIN_DATA}/runs/<run-id>/`. The script creates the run ID, so that runs of different projects never share a record.
- **Done when:** the tests cover changed, deleted, missing and re-recorded files, and paths with spaces.

### T6. `session-report.mjs`
Location: `skills/workflow-retro/scripts/`. Tests first, in `tests/session-report.test.mjs`, with small invented transcripts.
- Port from `session_report.py` and `metrics.py`: launch order, tokens by role, duplicated reads, anomaly flags, comparison with the previous run. Leave out cost estimates, which had no price data in the source.
- Support agent names with a plugin prefix, such as `sdd-engineering:implementer-ui`.
- The transcript format is not a documented interface. IF it is not recognised, the script says so and stops instead of printing zeros.
- **Done when:** the tests pass, and the numbers match the Python version on one real session. That session is not committed.

### T7. Agents of `sdd-engineering`
- Write the shared block first: result format, evidence rules, scope, reading economy, no commits, no secrets, no starting other agents.
- Port `spec-creator`, `implementation-planner`, `implementer-backend`, `implementer-ui` and `plan-verifier`, with the skill sets from the spec table.
- The planner's `Track` values, task fields and verify commands are a contract with `run-plan` and `plan-verifier`: change all three together.
- `spec-creator` and `implementation-planner` always write `Status: draft`.
- Agents check the project's dependencies before loading a technology skill (D-8).
- Both implementers get two modes: `tests` (acceptance tests only) and `code` (locked tests are read-only).
- **Done when:** the T1 tests pass, and each agent completes one small task when started by its full name.

### T8. `run-plan`
Usage: `/sdd-engineering:run-plan <feature-dir> [mode:single|multi] [max-fix:N]`

1. **Preflight:** `approved`, then a clean Git tree and `record` for the spec and plan. If `<feature-dir>/run/` holds an unfinished run, `verify` its hashes and continue from the first unfinished step instead.
2. **Tests:** for each track, a fresh implementer in `tests` mode. Confirm that the tests fail for the expected reason, then `record` them.
3. **Code:** tasks in plan order, or in parallel when they own separate files. After each task: one refactor pass, its verify commands, `verify`, then record the task as finished.
4. **Final gate:** save the diff and command results in `<feature-dir>/run/`, then start `plan-verifier` and `architecture-review:architecture-reviewer` independently.
5. **Fixes:** at most `max-fix` rounds, 2 by default. A critical finding that remains ends the run as blocked.
6. **Report:** `<feature-dir>/verification-report.md` with a verdict for every criterion.

- Hard stops: missing approval, changed document or locked test, the same failure twice, or a needed change to the spec or plan.
- **Done when:** each hard stop has been triggered once, in T11 or T12.

### T9. `workflow-retro`
- Port the skill so that it runs `session-report.mjs`, interprets the numbers and proposes three to five changes. It applies none of them.
- **Done when:** it produces a report for a finished session.

### T10. Package `sdd-engineering`
- Manifest with the three dependencies, catalogue entry, changelog and licence.
- `docs/DEPENDENCY-GRAPH.md` holds the graph and the skill table; the README links to it.
- README: how the four plugins work together, installation, configuration, compatibility, workflow diagram, inputs and outputs of each agent, approval steps, a complete example, permissions and known limits. One limit must be stated plainly: agents' write limits are instructions plus detection, not a sandbox.
- **Done when:** the tests and `check.mjs` pass.

### T11. Evals
- `run-plan`: unapproved plan. A locked test changed during the run is checked in T12 (run E), because the eval sandbox on macOS blocks Git.
- `plan-verifier`: one criterion that has no test must not pass.
- Implementer and planner in a NestJS and Prisma project: no Fastify or Drizzle advice.
- `spec-creator`: a vague request must lead to questions, not invented requirements.
- Run with `--no-publish`, because reports are otherwise published to claude.ai by default. Ignore `evals/results/` in Git. Evals use model quota, so they are run by hand, not in CI.

### T12. Sample project
- A small project outside this repository, with one backend and one UI task.
- Run A: the whole workflow from idea to report, then `workflow-retro`.
- Run B: a plan with a finding that cannot be fixed must end as blocked after two rounds.
- Runs C and D: a backend-only plan, interrupted once and continued, and a UI-only plan.
- Run E: a locked test is changed from outside during the run; the run must stop and name it, and continue only after the user confirms the change.
- **Done when:** the spec criteria AC-9 to AC-11, AC-16 and AC-17 are confirmed, and there are no commits or pushes from `run-plan`.

### T13. Checks and pull request
- `node --test tests/*.test.mjs`, `node scripts/check.mjs --base origin/main`, and the gitleaks scan in CI.
- Website integration gate (AC-18): merge both branches in a temporary worktree with a detached `HEAD`, build the site from the four real plugins, and check the catalogue, dependencies, search, filters and the absence of fixture data in a browser. Remove the worktree; neither branch changes.
- Stop for local acceptance. The push and the pull request need a separate approval.

### T14. Install and release
1. After the merge, install from GitHub with a clean `CLAUDE_CONFIG_DIR`: `sdd-engineering` with its dependencies, then each dependency alone (`architecture-review` must bring `engineering-paved-path`). Check that an agent can read a skill's reference file with and without the permission rule.
2. Tag with `release.mjs tag`, in this order: `engineering-paved-path`, `research-tools`, `architecture-review`, `sdd-engineering`. Use `--dry-run` first.
3. Install again, now that the version ranges resolve against tags.

## 4. Risks

| Risk | Response |
| :- | :- |
| Users must allow agents to read skill reference files | T0 measures it; each `SKILL.md` works without them; the README names the permission |
| Generalising the two architecture skills removes useful rules | Read both in full and compare with the source |
| The transcript format changes | The report stops with a clear message |
| Without the hook, an agent writes outside its files | `run-plan` compares changed files with the files owned after each task |
| One large pull request is hard to review | One commit per task, with unmodified copies committed before edits |

## 5. Needs the maintainer

- Approval to push the branch, open the pull request, merge, and push the release tags. Each is asked for separately.

## 6. Results

| Task | Result |
| :- | :- |
| T0 | Done. A `Read(...)` rule for the plugin folder lets agents read reference files; the installed case moves to T14 (D-7) |
| T1 | Done. 29 content tests, 18 of them on bad fixtures. More plugins than the four are allowed |
| T2 | Done. 12 skills; 3 evals at 1.00 |
| T3 | Done. A repository, an external and a vague question all returned correct reports |
| T4 | Done. 3 evals at 1.00. One model-judged grader was unreliable and is now an exact check |
| T5 | Done. 27 tests. T12 found that runs of different projects could share a record, so the script now creates a unique run ID (`start`) |
| T6 | Done. 23 tests. Same numbers as the Python version on a real session with 39 agents. T12 found two defects, both fixed: a repeated agent result was rejected, and runs of different projects were compared |
| T7 | Done. T12 found that the planner let early tasks verify with the whole suite, which cannot pass while later tests are red. Fixed in the planner |
| T8 | Done, except that the hard stop "same failure twice" never occurred and was not tested. The preflight now rejects the plan error from T7 before any code is written |
| T9 | Done, on runs A and D. The report is one reply; the skill writes only the tables |
| T10 | Done |
| T11 | Done. 6 cases, all at 1.00 in their last run. `implementer-other-stack` needed an exact grader instead of a model judge |
| T12 | Run A (backend and UI): 12 of 12 criteria passed. Run B: stopped in preflight, because the plan broke a critical project rule. Run B3 (`max-fix:0`): blocked at the limit; a run that uses up two fix rounds was not produced. Run C (backend): continued after an interruption without repeating T1. Run D (UI): passed. Run E: stopped, named the test, and continued after confirmation. No run made a commit |
| T13 | Website gate passed: 4 plugins, 21 components, dependencies equal to the manifests, 11 browser checks, no fixture plugins. gitleaks was not run locally. Push and pull request wait for approval |
| T14 | Not started; needs approval |
