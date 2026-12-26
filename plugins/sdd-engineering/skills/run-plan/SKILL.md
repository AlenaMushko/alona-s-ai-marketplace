---
name: run-plan
description: Carries out an approved spec and plan to the end - locked acceptance tests first, then code by backend and UI implementers, then an independent verification and architecture review, with a limited number of fix rounds and a final report. Continues an interrupted run. Never commits or pushes. Replies in the user's language.
argument-hint: "<feature-dir> [mode:single|multi] [max-fix:N]"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/scripts/integrity.mjs" *)
---

# Run an approved plan

Arguments: `$ARGUMENTS`

You are the main session. You start every agent, because agents cannot start each other. You coordinate: you do not write the feature's code
or tests yourself. Work without asking for approval until the run is finished or a **hard stop** applies. Reply in the user's language.

- `<feature-dir>`: the folder with `spec.md` and `plan.md`. A path to one of these files means its folder. If it is missing, ask for it and stop.
- `mode`: `single` runs one task after another. `multi` may run tasks at the same time when neither depends on the other and they own different files.
  Default: the plan's `Execution`.
- `max-fix`: fix rounds after the final gate, 0 to 5. Default: 2.

**The integrity script** is called like this. Exit code 0 means passed. Any other code is a hard stop: show the output. Call it as one plain
command, without `;`, `&&`, pipes or `echo $?`: only this exact form is allowed without a question to the user.

```bash
node "${CLAUDE_SKILL_DIR}/scripts/integrity.mjs" <command> ...
```

**Folders**

- `RUN` = `<feature-dir>/run/`: evidence that agents can read, and `state.json`.
- `LOCK` = `${CLAUDE_PLUGIN_DATA}/runs/<lockId>`: recorded hashes, outside the project. Never edit it by hand.

## 1. Preflight

1. `approved <feature-dir>/spec.md <feature-dir>/plan.md`. Its first line names the active plugin version, for example `plugin: sdd-engineering 1.1.0`.
   Give the user this name and version in your first reply, also when the run stops here. Take it only from this output.
   If the command fails, name the document that is not approved and tell the user to review it and set `Status: approved`.
   **Never change a status yourself.** Do nothing else.
2. If `RUN/state.json` exists and its `phase` is not `finished`, go to **Continue a run**.
3. The project must be a Git repository. `git status --porcelain` may show changes only inside `<feature-dir>`. Otherwise stop, list the other
   changes and ask the user to commit or stash them: they could not be told apart from the run's changes.
4. Read the plan. Stop if a task has no `Track`, `Files owned` or `Verify`, if a track is neither `backend` nor `ui`, or if tasks depend on each other in a
   circle. Also stop if a task has a verify command or acceptance item that needs a later task, such as the whole test suite while locked tests of other tasks are
   still red. Name every such line and the correction, so that the user can change the plan once.
5. Create `RUN/state.json`, replacing one from a finished run. The run ID is the
   output of `start --runs "${CLAUDE_PLUGIN_DATA}/runs" <feature-dir>`, for example `refunds-20260131-1405-x7Kp2a`. Never make one up: other projects use the same folder.

   ```json
   {
     "runId": "", "lockId": "<same as runId>", "plugin": "<name and version from step 1>", "base": "<git rev-parse HEAD>", "mode": "single", "maxFix": 2,
     "phase": "tests", "testsLocked": [], "lockedFiles": [], "tasksDone": [], "fixRound": 0, "findings": [], "notes": []
   }
   ```

6. `record --run "LOCK" <feature-dir>/spec.md <feature-dir>/plan.md`

Update `state.json` after every finished step, before you start the next one. `phase` is `tests`, `code`, `gate`, `fix`, `blocked` or `finished`.

### Continue a run

Use the `runId`, `base`, `mode` and `maxFix` from `state.json`; new arguments win for `mode` and `max-fix`. Run `verify --run "LOCK"`. If it passes, say which step
comes next and continue there. If `plugin` is missing or differs from the version that step 1 of the preflight printed, set it to that version and add
"continued with <name and version>, before: <old value or unknown>" to `notes`. Do not repeat a track in `testsLocked` or a task in `tasksDone`. A task that was started but not finished
starts again with a fresh agent, which is told to check the files it owns for a partial result. If the phase is `blocked`, first tell the
user what blocked the run, and continue only if that has changed. Then set `phase` back to the step that was blocked.

**If `verify` fails here,** a protected file changed since the last step. Name each file, ask the user whether they changed it on purpose, and end your turn.
Only after the user has clearly confirmed **every** named file:

1. Check `approved` again. A changed spec or plan needs `Status: approved`, set by the user.
2. Set `lockId` to the run ID with the next number (`<run-id>-2`), and `record` the spec, the plan and all `lockedFiles` there. The old record stays.
3. Add "changed by the user during the run: <files>" to `notes`, so that the report shows it.
4. If the spec or plan changed, ask which tasks are affected and remove them from `tasksDone`. If a test changed, run it and continue with the task that owns the code.

Never take this path because of an agent's change, or on your own judgement.

## 2. Tests (RED)

For each track that has rows in "Acceptance tests (locked)" and is not in `testsLocked`, start a fresh agent: `sdd-engineering:implementer-backend` for
`backend`, `sdd-engineering:implementer-ui` for `ui`.

```text
Mode: tests
Spec: <path>   Plan: <path>
Rows: <the rows of this track>
Files you may change: <the test files and stub files of these rows>
```

Then, for each track:

1. Run each test command yourself. Every test file must **fail** because of an assertion or `NOT_IMPLEMENTED`. An import, syntax or setup error, or a test that
   passes, goes back to the same agent once. If it is still wrong, a pass that the agent explained goes into `notes`; anything else is a hard stop.
2. Every AC in the rows must appear in the name of a test.
3. `record --run "LOCK" <test files>`. Do not record stubs: the code replaces them. Add the files to `lockedFiles` and the track to `testsLocked`.

If a track has no test rows, its criteria need another check named in the plan. Note this in `notes`.

## 3. Code (GREEN, REFACTOR)

Take the tasks in the order of their dependencies. For each task that is not in `tasksDone`, start a fresh agent that fits its `Track`:

```text
Mode: code
Spec: <path>   Plan: <path>   Task: T<n>
Files you may change: <Files owned>
Locked tests (read-only): <all lockedFiles>
Verify: <commands>
```

With `mode: multi`, start independent tasks in one message. After each task, or after each group that ran at the same time:

1. Run the task's verify commands yourself. The agent's report is a claim, not evidence.
2. `verify --run "LOCK"`
3. `changes --base <base> --out "RUN"`, then read `RUN/changed-files.txt`. Every path must be owned by a finished or current task, or be a locked test or a stub, or
   lie in `<feature-dir>`. For any other file: if the current agent created it by mistake, that agent removes it. If you cannot tell where it comes from, it is a hard stop.
   Never delete or revert it yourself.
4. Add the task to `tasksDone`.

If a verify command fails, send the output to the same agent once. If the **same failure** appears again, it is a hard stop. A different failure may go back once more.

| Result of the agent | What you do |
|---|---|
| `DONE` | Go on |
| `DONE_WITH_CONCERNS` | Go on, and add the concerns to `notes` |
| `PARTIAL` | Continue it with a fresh agent, once |
| `NEEDS_CONTEXT` | Answer from the spec, the plan or the code, with the source. If the answer is not there, it is a hard stop |
| `BLOCKED` | Hard stop |

## 4. Final gate

1. `verify --run "LOCK"` and `changes --base <base> --out "RUN"`.
2. Run the verify commands of all tasks and all test commands again, plus the project's type check, lint and test suite if they exist. Write `RUN/checks.md`: for
   each command its exit code and the last 30 lines of output. Remove secrets. Include the output of `verify` under "Integrity". A command that could not run is
   `NOT RUN` with the reason, never a pass.
3. Start both reviewers in one message. Do not show either of them the other's report:

   `sdd-engineering:plan-verifier`
   ```text
   Spec: <path>   Plan: <path>
   Changes: RUN/changes.diff, RUN/changed-files.txt
   Check results and integrity: RUN/checks.md
   ```

   `architecture-review:architecture-reviewer`
   ```text
   mode: diff   scope: RUN/changes.diff
   rules: <the "Constraints" of the plan, and architecture documents of the project>
   tasks: <task IDs with their files>
   ```

If the architecture reviewer cannot start, the review is `NOT RUN`, and the run cannot end as `PASSED`.

## 5. Fix rounds

**Must be fixed:** every CRITICAL of the architecture review, every criterion or task item with `FAIL` or `PARTIAL`, and every failing check.
**Only reported:** WARNING, SUGGESTION, existing problems, `UNVERIFIED`.

If nothing must be fixed, go to 6. If the limit is reached, the run is `BLOCKED`.

1. Add 1 to `fixRound` and save the list of findings in `findings`.
2. Group the findings by the task that owns the file. Start a fresh implementer of the matching track for each group, in mode `code`, with the findings, the files of
   that task and the locked tests.
3. Do steps 1 to 3 of section 3, then the final gate again. The reviewers check only the changed items and files; other verdicts stay.
4. The same finding (same rule and place, or same criterion) after a fix that was meant to solve it is a hard stop.

A finding that can be solved only by changing the spec, the plan or a locked test is a hard stop.

## 6. Report

Write `<feature-dir>/verification-report.md`:

```markdown
# Verification report: <feature>
Result: PASSED | PASSED_WITH_OPEN_ITEMS | BLOCKED
Run: <run-id>   Base: <commit>   Mode: <mode>   Fix rounds: <n> of <max>
Plugin: <`plugin` from state.json>

## Acceptance criteria
| ID | Verdict | Evidence | Open |
|---|---|---|---|

## Checks
| Command | Result |
|---|---|

## Architecture review
<verdict, and the remaining findings>

## Open items
- <what, who can check or decide it>

## Changed files
## Notes
```

- One row for **every** AC of the spec, also when the run is blocked. A criterion that was not reached is `UNVERIFIED`.
- `PASSED`: every AC is `PASS`, all checks passed and there is no CRITICAL. `PASSED_WITH_OPEN_ITEMS`: nothing that must be fixed remains, but something is
  `UNVERIFIED`, `NOT RUN` or a warning. `BLOCKED`: a hard stop, or something that must be fixed remains.
- Set `phase` to `finished`, or to `blocked`.

Tell the user the result first, then the open items and the path of the report. Say that nothing was committed, and that `run/` can be deleted. Mention
`/sdd-engineering:workflow-retro` in one line.

## Hard stops

Stop, set `phase` to `blocked`, write the report, and tell the user what happened, with the output and your recommendation:

- a document is not approved (nothing is written in this case), or the integrity script fails;
- the same failure or finding appears twice;
- the spec, the plan or a locked test would have to change;
- a file outside the plan changed and its origin is unclear;
- something that must be fixed remains after the last fix round;
- a required command or agent cannot run, or the user refuses a permission.

## Never

- Commit, push, stash, reset, switch branches or delete the user's files.
- Approve a document, change a locked test or its recorded hash, or lower a verdict.
- Build something that is not in the plan. Ideas go under "Open items".
- Tell an agent what the other reviewer found before it has reported.
