import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { env, REPO, tempDir, write } from './helpers.mjs';

const SCRIPT = join(REPO, 'plugins/sdd-engineering/skills/workflow-retro/scripts/session-report.mjs');
const jsonl = (lines) => `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`;
const time = (minute) => new Date(Date.UTC(2026, 0, 1, 10, minute)).toISOString();

/** One assistant message; its lines repeat when it is streamed, so tests can pass the same id twice. */
const says = (id, minute, tokens, content, model = 'claude-sonnet-5-6') => ({
  type: 'assistant',
  timestamp: time(minute),
  message: {
    id, model, content,
    usage: {
      input_tokens: tokens[0], output_tokens: tokens[1],
      cache_creation_input_tokens: tokens[2], cache_read_input_tokens: tokens[3],
    },
  },
});
const text = (value) => ({ type: 'text', text: value });
const use = (id, name, input = {}) => ({ type: 'tool_use', id, name, input });
const result = (id, extra = {}, block = {}) => ({
  type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'ok', ...block }] }, ...extra,
});
const launch = (id, type, description) => use(id, 'Agent', { subagent_type: type, description, prompt: 'p' });

/** A session with a backend implementer, a UI implementer and a verifier. */
function session({ main, agents = {}, name = 'session-1', dir = tempDir() } = {}) {
  write(dir, `${name}.jsonl`, jsonl(main ?? [
    { type: 'user', message: { content: 'go' } },
    says('m1', 0, [10, 20, 30, 40], [launch('t1', 'sdd-engineering:implementer-backend', 'T1 code')]),
    result('t1', { toolUseResult: { agentId: 'a1', status: 'completed' } }),
    says('m2', 5, [1, 2, 3, 4], [launch('t2', 'sdd-engineering:implementer-ui', 'T2 code')]),
    result('t2', { toolUseResult: { agentId: 'a2', status: 'completed' } }),
    says('m3', 9, [1, 1, 1, 1], [launch('t3', 'sdd-engineering:plan-verifier', 'Final gate')]),
    result('t3', { toolUseResult: { agentId: 'a3', status: 'completed' } }),
  ]));
  const defaults = {
    a1: [
      { type: 'user', message: { content: 'Do T1' } },
      says('b1', 1, [100, 10, 1000, 5], [use('r1', 'Read', { file_path: '/p/spec.md' })]),
      says('b1', 1, [100, 50, 1000, 5], [use('r1', 'Read', { file_path: '/p/spec.md' })]),
      result('r1', {}, { is_error: true, content: 'boom' }),
      says('b2', 4, [100, 50, 0, 2000], [use('e1', 'Edit', { file_path: '/p/a.ts' }), text('Done T1')]),
    ],
    a2: [says('c1', 6, [5, 5, 5, 5], [use('r2', 'Read', { file_path: '/p/spec.md' }), text('Done T2')])],
    a3: [says('d1', 10, [7, 7, 7, 7], [text('AC-1 PASS')])],
  };
  for (const [id, lines] of Object.entries({ ...defaults, ...agents })) {
    if (lines) write(dir, `${name}/subagents/agent-${id}.jsonl`, jsonl(lines));
  }
  return dir;
}

function report(dir, args = [], { out = tempDir(), name = 'session-1' } = {}) {
  const outcome = spawnSync(process.execPath, [SCRIPT, 'report', '--session', join(dir, `${name}.jsonl`), '--out', out, ...args], {
    env, encoding: 'utf8',
  });
  const read = (file) => readFileSync(join(out, name, file), 'utf8');
  return {
    status: outcome.status,
    output: outcome.stdout + outcome.stderr,
    out,
    get data() { return JSON.parse(read('retro.json')); },
    get markdown() { return read('retro.md'); },
  };
}

describe('numbers', () => {
  test('lists agents in launch order with their full names', () => {
    const { data, status, output } = report(session());
    assert.equal(status, 0, output);
    assert.deepEqual(data.agents.map((agent) => [agent.n, agent.type, agent.description]), [
      [1, 'sdd-engineering:implementer-backend', 'T1 code'],
      [2, 'sdd-engineering:implementer-ui', 'T2 code'],
      [3, 'sdd-engineering:plan-verifier', 'Final gate'],
    ]);
  });

  test('counts a streamed message and a repeated tool call once', () => {
    const [agent] = report(session()).data.agents;
    assert.deepEqual(agent.tokens, { input: 200, output: 100, cacheWrite: 1000, cacheRead: 2005 });
    // input + output + cache write; cache reads are listed apart
    assert.equal(agent.newTokens, 1300);
    assert.equal(agent.turns, 2);
    assert.equal(agent.toolCalls, 2);
    assert.equal(agent.minutes, 3);
    assert.deepEqual(agent.edited, ['/p/a.ts']);
    assert.deepEqual(agent.errors, ['boom']);
  });

  test('accepts an agent result that is repeated without its id, in any order', () => {
    const call = says('m1', 0, [10, 20, 30, 40], [launch('t1', 'sdd-engineering:implementer-backend', 'T1 code')]);
    const full = result('t1', { toolUseResult: { agentId: 'a1', status: 'completed' } });
    for (const main of [[call, full, call, result('t1')], [call, result('t1'), full]]) {
      const outcome = report(session({ main }));
      assert.equal(outcome.status, 0, outcome.output);
      assert.equal(outcome.data.agents.length, 1);
      assert.equal(outcome.data.agents[0].status, 'completed');
    }
  });

  test('sums tokens by role', () => {
    const dir = session({
      main: [
        says('m1', 0, [1, 1, 1, 1], [launch('t1', 'x:worker', 'one'), launch('t2', 'x:worker', 'two')]),
        result('t1', { toolUseResult: { agentId: 'a1', status: 'completed' } }),
        result('t2', { toolUseResult: { agentId: 'a2', status: 'completed' } }),
      ],
    });
    const { roles, summary } = report(dir).data;
    assert.equal(roles.length, 1);
    assert.equal(roles[0].role, 'x:worker');
    assert.equal(roles[0].runs, 2);
    assert.equal(roles[0].newTokens, 1315);
    assert.equal(summary.agentTokens, 1315);
    assert.equal(summary.mainTokens, 3);
  });

  test('names files that several agents read', () => {
    const { duplicateReads } = report(session()).data;
    assert.equal(duplicateReads.length, 1);
    assert.equal(duplicateReads[0].path, '/p/spec.md');
    assert.equal(Object.keys(duplicateReads[0].readers).length, 2);
  });

  test('counts the acceptance criteria of a feature', () => {
    const feature = tempDir();
    write(feature, 'spec.md', '- **AC-1** a\n- **AC-2** b\n\nAC-1 is mentioned again.\n');
    const { summary } = report(session(), ['--feature-dir', feature]).data;
    assert.equal(summary.criteria, 2);
  });

  test('writes readable tables', () => {
    const { markdown } = report(session());
    for (const heading of ['Launch order', 'Tokens by role', 'Files read more than once', 'Flags']) {
      assert.match(markdown, new RegExp(`## ${heading}`));
    }
    assert.match(markdown, /sdd-engineering:implementer-ui/);
  });
});

describe('flags', () => {
  const kinds = (options) => report(session(options)).data.flags.map((flag) => flag.kind);

  test('none for a clean run', () => assert.deepEqual(kinds(), []));

  test('an agent without a transcript', () => assert.deepEqual(kinds({ agents: { a2: null } }), ['no-result']));

  test('the same task launched twice', () => {
    const main = [
      says('m1', 0, [1, 1, 1, 1], [launch('t1', 'x:worker', 'same')]),
      result('t1', { toolUseResult: { agentId: 'a1', status: 'completed' } }),
      says('m2', 5, [1, 1, 1, 1], [launch('t2', 'x:worker', 'same')]),
      result('t2', { toolUseResult: { agentId: 'a2', status: 'completed' } }),
    ];
    assert.deepEqual(kinds({ main }), ['repeated-launch']);
  });

  test('two agents that edited one file at the same time', () => {
    const edit = (id, minute) => says(id, minute, [1, 1, 1, 1], [use(`e-${id}`, 'Edit', { file_path: '/p/a.ts' })]);
    assert.deepEqual(kinds({ agents: { a1: [edit('b1', 1), edit('b2', 6)], a2: [edit('c1', 2), edit('c2', 5)] } }), ['file-overlap']);
  });

  test('a read-only agent of this plugin that used an editing tool', () => {
    assert.deepEqual(kinds({ agents: { a3: [says('d1', 10, [1, 1, 1, 1], [use('w', 'Write', { file_path: '/p/x' })])] } }), ['tool-outside-contract']);
  });
});

describe('comparison with the previous run', () => {
  test('uses the newest earlier report of the same project', () => {
    const out = tempDir();
    const dir = tempDir();
    const first = report(session({ dir, name: 'old' }), [], { out, name: 'old' });
    assert.equal(first.status, 0, first.output);
    assert.doesNotMatch(readFileSync(join(out, 'old/retro.md'), 'utf8'), /Compared with/);
    utimesSync(join(out, 'old/retro.json'), new Date(0), new Date(0));
    const second = report(session({ dir, agents: { a2: null } }), [], { out });
    assert.match(second.markdown, /## Compared with old/);
    assert.match(second.markdown, /Flags: 0 → 1/);
  });

  test('does not compare with a run of another project', () => {
    const out = tempDir();
    report(session({ name: 'old' }), [], { out, name: 'old' });
    assert.doesNotMatch(report(session(), [], { out }).markdown, /Compared with/);
  });
});

describe('unknown input stops with a message, not with zeros', () => {
  const rejects = (options, expected) => {
    const outcome = report(session(options));
    assert.equal(outcome.status, 1, outcome.output);
    assert.match(outcome.output, expected);
  };

  test('a main transcript in another format', () => rejects({ main: [{ role: 'assistant', text: 'hi' }] }, /format/));
  test('text that is not JSON', () => {
    const dir = tempDir();
    write(dir, 'session-1.jsonl', 'hello\nworld\n');
    const outcome = report(dir);
    assert.equal(outcome.status, 1);
    assert.match(outcome.output, /format/);
  });
  test('agent results without an agent id', () => rejects({
    main: [says('m1', 0, [1, 1, 1, 1], [launch('t1', 'x:y', 'd')]), result('t1', { toolUseResult: { id: 'a1' } })],
  }, /format/));
  test('an agent transcript without token counts', () => rejects({ agents: { a1: [{ type: 'assistant', message: { content: [text('x')] } }] } }, /format/));
  test('a session without agents', () => rejects({ main: [says('m1', 0, [1, 1, 1, 1], [text('hi')])] }, /no agents/i));
  test('a missing session', () => {
    const outcome = report(tempDir());
    assert.equal(outcome.status, 1);
    assert.match(outcome.output, /not found/);
  });
});

test('finds a session by id in any project folder', () => {
  const config = tempDir();
  const dir = session();
  for (const file of ['session-1.jsonl', ...['a1', 'a2', 'a3'].map((id) => `session-1/subagents/agent-${id}.jsonl`)]) {
    write(config, `projects/-some-project/${file}`, readFileSync(join(dir, file), 'utf8'));
  }
  const outcome = spawnSync(process.execPath, [SCRIPT, 'report', '--session', 'session-1', '--out', tempDir()], {
    cwd: tempDir(), env: { ...env, CLAUDE_CONFIG_DIR: config }, encoding: 'utf8',
  });
  assert.equal(outcome.status, 0, outcome.stderr);
});

test('list shows sessions of a project with their number of agents', () => {
  const outcome = spawnSync(process.execPath, [SCRIPT, 'list', '--project-dir', session()], { env, encoding: 'utf8' });
  assert.equal(outcome.status, 0, outcome.stderr);
  assert.match(outcome.stdout, /session-1\s+3 agents/);
});

test('wrong usage exits with 2', () => {
  for (const args of [[], ['nope'], ['report', '--nope'], ['report', '--session'], ['report', '--session', 'x']]) {
    assert.equal(spawnSync(process.execPath, [SCRIPT, ...args], { env }).status, 2, args.join(' '));
  }
});
