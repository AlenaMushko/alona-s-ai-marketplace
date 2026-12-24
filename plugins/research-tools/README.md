# research-tools

A read-only research agent for Claude Code. It answers questions about your codebase and about the outside world, and shows the evidence for every conclusion.

It works on its own. [`sdd-engineering`](https://github.com/AlenaMushko/alona-s-ai-marketplace/tree/main/plugins/sdd-engineering) also uses it to collect facts for specifications and plans.

## Installation

```bash
claude plugin marketplace add AlenaMushko/alona-s-ai-marketplace
claude plugin install research-tools@alona-s-ai-marketplace
```

Run these in your shell. In the VS Code or Cursor panel they do not run: type `/plugins`, add `AlenaMushko/alona-s-ai-marketplace` under **Marketplaces**, then install `research-tools` under **Plugins**.

Then run `/reload-plugins` or start a new session.

## Capabilities

| Agent | What it does |
| :- | :- |
| `researcher` | Repository research: where and how something is implemented, and which tests, contracts and docs cover it |
| | External research: library docs, APIs, changelogs, standards |
| | Mixed questions: "do we use this the way the docs recommend?" |

Every report has:

- a short answer first;
- conclusions with a confidence level and their evidence (`file:line`, or a page that was opened);
- a list of what was **not** found or could not be verified, with the searches that were tried.

If the request is only a topic, or can mean several different things, the agent returns questions with a suggested default instead of guessing.

## Usage

Ask for it in plain words:

```text
Use the researcher to find out how sessions are refreshed.
```

or name it exactly:

```text
@agent-research-tools:researcher Which places read the ORDER_LIMIT setting?
```

A good request has a question, a scope and the kind of answer you want. The agent reads the version of a library from your project, so you do not have to state it.

## Examples

**Repository question**

```text
Use the researcher: where is an order's total calculated, and which tests cover rounding?
```

```markdown
# Repository research: where is an order's total calculated?

## Answer
The total is calculated in `calculateTotal`. Rounding happens once, after discounts. One test covers it.

## Conclusions
1. Rounding happens after discounts (confidence: high)
   Evidence: [src/orders/total.ts:31](src/orders/total.ts#L31)

## Not found / unverified
- A test for negative totals: searched `calculateTotal`, `total` in `test/`; result: nothing
```

**External question**

```text
Use the researcher: does our version of Fastify support async plugins without a callback? Quick answer.
```

**Vague request**

```text
Use the researcher: caching
```

The agent returns questions such as "HTTP caching, or the query cache in the client?" and the default it would use.

## Dependencies

None.

## Configuration

There are no settings. The agent uses the `sonnet` model. To use another one for a single run, say so in the request.

## Permissions

| Tool | Why |
| :- | :- |
| `Read`, `Grep`, `Glob` | Read the repository |
| `WebSearch`, `WebFetch` | External research. Claude Code asks for permission as usual |

The agent has no tools for editing files and no shell. The plugin has no hooks, MCP servers or scripts.

Search terms and page addresses leave your computer. The agent is told never to include names, emails, private repository names or private code in them. This is an instruction, not a technical barrier: to rule it out, deny `WebSearch` and `WebFetch`.

## Compatibility

- Oldest tested version of Claude Code: 2.1.311.
- Any language and framework. External research needs web access.

## Limitations

- No shell means no Git history, no test runs and no builds. When only history can answer, the report names the command to run.
- Pages behind a login cannot be read.
- The agent cannot save the report. Ask Claude to save it if you need a file.
- Confidence levels are the agent's own judgement. Check the evidence before an important decision.

## Licence

[MIT](LICENSE).
