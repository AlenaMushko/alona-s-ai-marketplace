---
name: workflow-retro
description: Looks back at one finished session that launched several agents - which agents ran, in which order, how many tokens each role used, repeated work and warning signs - and proposes three to five improvements. Changes nothing.
argument-hint: "[session-id] [feature-dir]"
disable-model-invocation: true
context: fork
agent: general-purpose
model: sonnet
allowed-tools: Bash(node "${CLAUDE_SKILL_DIR}/scripts/session-report.mjs" *)
---

# Workflow retro

Arguments: `$ARGUMENTS` (both optional, in any order). Current session: `${CLAUDE_SESSION_ID}`.

You evaluate **how the work was done**, not what was built. The numbers come from a script. You interpret them. You change no agent, skill, plan or code.

## 1. Get the numbers

Use the session ID from the arguments, otherwise the current session. An argument that is a folder with a `spec.md` is the feature directory.

```bash
node "${CLAUDE_SKILL_DIR}/scripts/session-report.mjs" report --out "${CLAUDE_PLUGIN_DATA}/retros" --session <id> [--feature-dir <dir>]
```

`list` instead of `report` shows the recent sessions of this project.

- The script stops with an error: show the message and end. Never estimate the numbers yourself.
- `ALREADY ANALYSED`: give the path and end.
- No flags and at most one verifier run: give the summary, the table of tokens by role and at most one improvement. Skip step 2.

## 2. Interpret

The script printed the tables. `retro.json` next to the report also has, for each agent, the start of its prompt, the end of its result, and its errors. Read a
transcript only to confirm a specific suspicion.

1. **Difficult:** repeated launches, many errors, agents close to their turn limit, much work for a small result.
2. **Easy:** agents that finished quickly, and what helped them.
3. **Repeated work:** files that several agents read. What could have been passed on once?
4. **Missed:** a result that does not match its task; findings that nobody followed up.
5. **Cost:** the two roles with the largest share. Was it justified? Compare with the previous run if there is one.
6. **Flags:** for each one, a real problem or a false alarm, and why.

Every statement names an agent number, a file, a flag or a number from the report. Skip a point that has nothing to say. There are no prices: report tokens only.

## 3. Propose

Give three to five changes, most useful first. For each: what to change (a plan rule, a prompt, the size of a task, a project document), why, with the
evidence, and the effect you expect. Propose fewer if the evidence supports fewer. **Do not apply any of them.**

Reply with the conclusion, the launch order, the tokens by role, the interpretation and the proposals, in the user's language. Then add the interpretation and the proposals to the
end of `retro.md`, starting with the line `## Interpretation`. If writing is refused, leave it and say that they are only in this reply.
