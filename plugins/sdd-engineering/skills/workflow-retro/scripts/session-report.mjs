#!/usr/bin/env node
// Numbers for one finished session that launched subagents. No model is involved.
// The transcript format is not a documented interface: when it is not recognised, the script stops.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const USAGE = `Usage:
  session-report.mjs list   [--project-dir <dir>]
  session-report.mjs report --out <dir> [--session <id or file>] [--project-dir <dir>] [--feature-dir <dir>]

Writes <out>/<session>/retro.md and retro.json. The default session is the newest one of the current project.`;

const PLUGIN = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PLUGIN_NAME = 'sdd-engineering';
const EDIT_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit'];
/** Added to every subagent by the platform, so not part of its own tool list. */
const PLATFORM_TOOLS = ['SubagentHandback', 'ToolSearch'];
const TOKENS = {
  input: 'input_tokens', output: 'output_tokens',
  cacheWrite: 'cache_creation_input_tokens', cacheRead: 'cache_read_input_tokens',
};

class Stop extends Error {}
const unknownFormat = (file, detail) =>
  new Stop(`${file}: the transcript format was not recognised (${detail}). Claude Code may have changed it. No report was written.`);

// ---------------------------------------------------------------- transcripts

function lines(file) {
  return readFileSync(file, 'utf8').split('\n').flatMap((line) => {
    try {
      const value = JSON.parse(line);
      return value && typeof value === 'object' && !Array.isArray(value) ? [value] : [];
    } catch {
      return [];
    }
  });
}

const blocks = (entry) =>
  (Array.isArray(entry.message?.content) ? entry.message.content.filter((block) => block && typeof block === 'object') : []);
const clip = (value, length) => {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length <= length ? text : `${text.slice(0, length - 1)}…`;
};
const plain = (entry) => (typeof entry.message?.content === 'string'
  ? entry.message.content
  : blocks(entry).filter((block) => block.type === 'text').map((block) => block.text).join('\n'));

/** Streaming repeats a message, so usage is counted once per message id and tools once per call id. */
function measure(file) {
  const usage = new Map();
  const calls = new Map();
  const models = new Set();
  const errors = [];
  const stamps = [];
  let prompt = '';
  let final = '';
  lines(file).forEach((entry, index) => {
    const stamp = Date.parse(entry.timestamp);
    if (!Number.isNaN(stamp)) stamps.push(stamp);
    if (entry.type === 'user' && !prompt) prompt = plain(entry);
    if (entry.type === 'assistant' && plain(entry).trim()) final = plain(entry);
    if (typeof entry.message?.usage?.input_tokens === 'number') {
      usage.set(entry.message.id ?? `line-${index}`, entry.message.usage);
      if (entry.message.model) models.add(entry.message.model);
    }
    for (const block of blocks(entry)) {
      if (block.type === 'tool_use') {
        calls.set(block.id ?? `call-${index}-${calls.size}`, { name: block.name, input: block.input ?? {} });
        // the report of a subagent can reach its parent through this call
        if (block.name === 'SubagentHandback' && typeof block.input?.message === 'string') final = block.input.message;
      }
      if (block.type === 'tool_result' && block.is_error) {
        errors.push(clip(typeof block.content === 'string' ? block.content : JSON.stringify(block.content), 160));
      }
    }
  });
  if (usage.size === 0) throw unknownFormat(file, 'no messages with token counts');

  const used = [...calls.values()];
  const path = ({ input }) => input.file_path ?? input.notebook_path;
  const tokens = Object.fromEntries(Object.entries(TOKENS).map(([name, key]) =>
    [name, [...usage.values()].reduce((sum, item) => sum + (item[key] ?? 0), 0)]));
  const [start, end] = stamps.length > 0 ? [Math.min(...stamps), Math.max(...stamps)] : [null, null];
  return {
    models: [...models].sort(),
    tokens,
    newTokens: tokens.input + tokens.output + tokens.cacheWrite,
    turns: usage.size,
    toolCalls: calls.size,
    tools: [...new Set(used.map(({ name }) => name))].sort(),
    start,
    end,
    minutes: start === null ? null : Math.round((end - start) / 6000) / 10,
    reads: used.filter((call) => call.name === 'Read' && path(call)).map(path),
    edited: [...new Set(used.filter((call) => EDIT_TOOLS.includes(call.name) && path(call)).map(path))].sort(),
    errors,
    prompt: clip(prompt, 300),
    final: clip(final, 600),
  };
}

/** Agent calls of the main session in launch order, joined with the id of each agent. */
function launches(file) {
  const calls = new Map();
  for (const entry of lines(file)) {
    for (const block of blocks(entry)) {
      if (block.type === 'tool_use' && ['Agent', 'Task'].includes(block.name) && !calls.has(block.id)) {
        calls.set(block.id, {
          type: block.input?.subagent_type ?? 'general-purpose',
          description: block.input?.description ?? '',
          id: null,
          status: null,
        });
      }
      const call = block.type === 'tool_result' ? calls.get(block.tool_use_id) : undefined;
      if (!call) continue;
      if (typeof entry.toolUseResult?.agentId === 'string') {
        call.id = entry.toolUseResult.agentId;
        call.status = entry.toolUseResult.status ?? null;
      } else if (block.is_error) call.status ??= 'failed to start';
      else call.withoutId = true;
    }
  }
  // Claude Code can write the same result twice, once without the id.
  if ([...calls.values()].some((call) => call.withoutId && !call.id)) throw unknownFormat(file, 'an agent result has no agent id');
  return [...calls.values()].map(({ withoutId, ...call }) => call);
}

/** Model, turn limit and tools of an agent in this plugin or in the project. Others are not looked up. */
function definition(type) {
  const [plugin, name] = type.includes(':') ? type.split(':') : [null, type];
  if (!/^[\w-]+$/.test(name ?? '') || (plugin && plugin !== PLUGIN_NAME)) return {};
  const file = plugin ? join(PLUGIN, 'agents', `${name}.md`) : join(process.cwd(), '.claude', 'agents', `${name}.md`);
  if (!existsSync(file)) return {};
  const front = /^---\n([\s\S]*?)\n---/.exec(readFileSync(file, 'utf8'))?.[1] ?? '';
  const field = (key) => new RegExp(`^${key}:[ \\t]*(\\S.*)$`, 'm').exec(front)?.[1].trim();
  return {
    model: field('model'),
    maxTurns: Number(field('maxTurns')) || undefined,
    tools: field('tools')?.split(',').map((tool) => tool.trim().replace(/\(.*$/, '')),
  };
}

// ---------------------------------------------------------------- analysis

function flags(agents) {
  const found = [];
  const add = (kind, agent, detail) => found.push({ kind, agent: `#${agent.n} ${agent.type}`, detail });
  const same = new Map();
  for (const agent of agents) {
    const key = `${agent.type}\n${agent.description}`;
    same.set(key, [...(same.get(key) ?? []), agent]);
    if (!agent.measured) {
      add('no-result', agent, agent.status === 'failed to start' ? 'it did not start' : 'its transcript is missing');
      continue;
    }
    const own = definition(agent.type);
    if (own.maxTurns && agent.turns >= own.maxTurns * 0.9) add('turn-limit', agent, `${agent.turns} of ${own.maxTurns} turns`);
    if (own.model && own.model !== 'inherit' && !agent.models.some((model) => model.includes(own.model))) {
      add('other-model', agent, `defined ${own.model}, used ${agent.models.join(', ') || 'unknown'}`);
    }
    const outside = own.tools ? agent.tools.filter((tool) => ![...own.tools, ...PLATFORM_TOOLS].includes(tool)) : [];
    if (outside.length > 0) add('tool-outside-contract', agent, outside.join(', '));
  }
  for (const group of same.values()) {
    if (group.length > 1) add('repeated-launch', group.at(-1), `${group.length} launches with the same description`);
  }
  const editors = agents.filter((agent) => agent.measured && agent.start !== null && agent.edited.length > 0);
  editors.forEach((first, index) => editors.slice(index + 1).forEach((second) => {
    if (first.start >= second.end || second.start >= first.end) return;
    const both = first.edited.filter((file) => second.edited.includes(file));
    if (both.length > 0) add('file-overlap', second, `edited at the same time as #${first.n}: ${both.slice(0, 3).join(', ')}`);
  }));
  return found;
}

function duplicateReads(main, agents) {
  const files = new Map();
  for (const [reader, reads] of [['main', main.reads], ...agents.filter((agent) => agent.measured).map((agent) => [`#${agent.n}`, agent.reads])]) {
    for (const path of reads) {
      const readers = files.get(path) ?? {};
      readers[reader] = (readers[reader] ?? 0) + 1;
      files.set(path, readers);
    }
  }
  const total = (readers) => Object.values(readers).reduce((sum, count) => sum + count, 0);
  return [...files]
    .filter(([, readers]) => Object.keys(readers).length > 1 || total(readers) > 2)
    .map(([path, readers]) => ({ path, readers }))
    .sort((a, b) => total(b.readers) - total(a.readers));
}

function analyse(file, featureDir) {
  const main = measure(file);
  const started = launches(file);
  if (started.length === 0) throw new Stop(`${file}: this session launched no agents, so there is nothing to report.`);
  const folder = join(file.replace(/\.jsonl$/, ''), 'subagents');
  const agents = started.map((agent, index) => {
    const transcript = join(folder, `agent-${agent.id}.jsonl`);
    const measured = agent.id !== null && existsSync(transcript);
    return { n: index + 1, ...agent, measured, ...(measured ? measure(transcript) : {}) };
  });
  const measured = agents.filter((agent) => agent.measured);
  const sum = (items, pick) => items.reduce((total, item) => total + pick(item), 0);

  const roles = [...new Set(measured.map((agent) => agent.type))].map((role) => {
    const runs = measured.filter((agent) => agent.type === role);
    return {
      role,
      runs: runs.length,
      turns: sum(runs, (agent) => agent.turns),
      tokens: Object.fromEntries(Object.keys(TOKENS).map((key) => [key, sum(runs, (agent) => agent.tokens[key])])),
      newTokens: sum(runs, (agent) => agent.newTokens),
    };
  }).sort((a, b) => b.newTokens - a.newTokens);

  const spec = featureDir ? join(featureDir, 'spec.md') : null;
  if (spec && !existsSync(spec)) throw new Stop(`${spec}: not found`);
  const criteria = spec
    ? new Set([...readFileSync(spec, 'utf8').matchAll(/^\s*(?:[-*]\s+)?\**(AC-\d+)\b/gm)].map(([, id]) => id)).size
    : null;
  const found = flags(agents);
  const verifiers = measured.filter((agent) => /(?:^|:)plan-verifier$/.test(agent.type)).length;
  const linked = new Set(agents.map((agent) => `agent-${agent.id}.jsonl`));
  return {
    session: basename(file, '.jsonl'),
    project: dirname(resolve(file)),
    summary: {
      agents: agents.length,
      agentTokens: sum(measured, (agent) => agent.newTokens),
      mainTokens: main.newTokens,
      cacheRead: main.tokens.cacheRead + sum(measured, (agent) => agent.tokens.cacheRead),
      filesEdited: new Set(measured.flatMap((agent) => agent.edited)).size,
      criteria,
      verifierRuns: verifiers,
      flags: found.length,
      otherTranscripts: existsSync(folder)
        ? readdirSync(folder).filter((name) => /^agent-.*\.jsonl$/.test(name) && !linked.has(name)).length : 0,
    },
    roles,
    agents: agents.map(({ reads, ...agent }) => agent),
    duplicateReads: duplicateReads(main, agents),
    flags: found,
  };
}

// ---------------------------------------------------------------- output

const count = (value) => (value === null || value === undefined ? '–' : value.toLocaleString('en-US'));
const cell = (value) => clip(value, 60).replaceAll('|', '\\|');

function render(data, previous) {
  const { summary } = data;
  const all = summary.agentTokens || 1;
  const out = [
    '# Workflow retro', '',
    `Session \`${data.session}\`: ${summary.agents} agents, ${summary.flags} flags.`, '',
    '**New tokens** are uncached input + output + cache writes. Cache reads cost less and are listed apart.', '',
    '| New tokens, agents | New tokens, main session | Cache reads | Files edited by agents | Verifier runs |',
    '| -: | -: | -: | -: | -: |',
    `| ${count(summary.agentTokens)} | ${count(summary.mainTokens)} | ${count(summary.cacheRead)} | ${summary.filesEdited} | ${summary.verifierRuns} |`, '',
  ];
  if (summary.criteria) {
    out.push(`New tokens per acceptance criterion: ${count(Math.round((summary.agentTokens + summary.mainTokens) / summary.criteria))} (${summary.criteria} criteria).`, '');
  }
  if (summary.otherTranscripts > 0) {
    out.push(`Not included: ${summary.otherTranscripts} transcripts of agents that the main session did not launch directly.`, '');
  }
  out.push('## Launch order', '',
    '| # | Agent | Task | Model | Turns | Tools | New tokens | Cache reads | Minutes | Files edited |',
    '| -: | :- | :- | :- | -: | -: | -: | -: | -: | -: |',
    ...data.agents.map((agent) => `| ${agent.n} | ${cell(agent.type)} | ${cell(agent.description)} | ${agent.measured
      ? [agent.models.join(', ').replaceAll('claude-', ''), agent.turns, agent.toolCalls, count(agent.newTokens), count(agent.tokens.cacheRead), count(agent.minutes), agent.edited.length].join(' | ')
      : '– | – | – | – | – | – | –'} |`), '',
    '## Tokens by role', '',
    '| Role | Runs | Turns | Input | Output | Cache writes | Cache reads | Share of new |',
    '| :- | -: | -: | -: | -: | -: | -: | -: |',
    ...data.roles.map((role) => `| ${cell(role.role)} | ${role.runs} | ${role.turns} | ${Object.values(role.tokens).map(count).join(' | ')} | ${Math.round((100 * role.newTokens) / all)}% |`), '',
    '## Files read more than once', '',
    ...(data.duplicateReads.length === 0 ? ['None.'] : data.duplicateReads.slice(0, 10).map(({ path, readers }) =>
      `- \`${path}\`: ${Object.entries(readers).map(([reader, times]) => `${reader} ×${times}`).join(', ')}`)), '',
    '## Flags', '',
    ...(data.flags.length === 0 ? ['None.'] : data.flags.map((flag) => `- **${flag.kind}** ${flag.agent}: ${flag.detail}`)), '');
  if (previous) {
    const row = (label, key) => `- ${label}: ${count(previous.summary[key])} → ${count(summary[key])}`;
    out.push(`## Compared with ${previous.session}`, '',
      row('Agents', 'agents'), row('New tokens, agents', 'agentTokens'), row('Verifier runs', 'verifierRuns'), row('Flags', 'flags'), '');
  }
  return out.join('\n');
}

const modified = (file) => statSync(file).mtimeMs;

/** The newest earlier report of the same project. Reports of all projects share one folder. */
function previousReport(out, { session, project }) {
  if (!existsSync(out)) return null;
  const files = readdirSync(out).filter((name) => name !== session)
    .map((name) => join(out, name, 'retro.json')).filter((file) => existsSync(file))
    .sort((a, b) => modified(b) - modified(a));
  for (const file of files) {
    try {
      const { session: name, project: from, summary } = JSON.parse(readFileSync(file, 'utf8'));
      if (name && summary && from === project) return { session: name, summary };
    } catch { /* a damaged report is not worth stopping for */ }
  }
  return null;
}

const PROJECTS = join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'), 'projects');
const defaultProject = () => join(PROJECTS, process.cwd().replace(/[^A-Za-z0-9]/g, '-'));

function sessions(dir) {
  if (!existsSync(dir)) throw new Stop(`${dir}: not found`);
  return readdirSync(dir).filter((name) => name.endsWith('.jsonl')).map((name) => join(dir, name))
    .sort((a, b) => modified(b) - modified(a));
}

function find(wanted, dir) {
  if (!wanted) {
    const [newest] = sessions(dir);
    if (!newest) throw new Stop(`${dir}: no sessions`);
    return newest;
  }
  // The session may belong to another folder, for example when the shell moved into a subfolder.
  const others = existsSync(PROJECTS) ? readdirSync(PROJECTS).map((name) => join(PROJECTS, name)) : [];
  const file = [wanted, ...[dir, ...others].map((folder) => join(folder, `${wanted}.jsonl`))].find((path) => path.endsWith('.jsonl') && existsSync(path));
  if (!file) throw new Stop(`session ${wanted} was not found`);
  return file;
}

function report(options) {
  const data = analyse(find(options.session, options['project-dir'] ?? defaultProject()), options['feature-dir']);
  const dir = join(options.out, data.session);
  const target = join(dir, 'retro.md');
  const markdown = render(data, previousReport(options.out, data));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'retro.json'), `${JSON.stringify(data, null, 2)}\n`);
  writeFileSync(target, markdown);
  console.log(`${markdown}\nWritten to ${target}`);
}

function list(options) {
  for (const file of sessions(options['project-dir'] ?? defaultProject()).slice(0, 15)) {
    const folder = join(file.replace(/\.jsonl$/, ''), 'subagents');
    const agents = existsSync(folder) ? readdirSync(folder).filter((name) => /^agent-.*\.jsonl$/.test(name)).length : 0;
    console.log(`${basename(file, '.jsonl')}  ${agents} agents`);
  }
}

function options() {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: Object.fromEntries(['session', 'out', 'project-dir', 'feature-dir'].map((name) => [name, { type: 'string' }])),
    });
    const [command, ...extra] = positionals;
    if (extra.length === 0 && (command === 'list' || (command === 'report' && values.out))) return { command, values };
  } catch { /* unknown option */ }
  console.error(USAGE);
  process.exit(2);
}

const { command, values } = options();
try {
  if (command === 'list') list(values);
  else report(values);
} catch (error) {
  if (!(error instanceof Stop)) throw error;
  console.error(`✖ ${error.message}`);
  process.exit(1);
}
