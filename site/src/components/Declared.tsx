import { DECLARED_NOTICE } from '../strings.ts';
import type { Plugin } from '../../build/types.ts';

const MAX_CMD = 500;

function Command({ text, source }: { text: string; source: string }) {
  const long = text.length > MAX_CMD;
  return (
    <div className="cmd-box" tabIndex={0} role="group" aria-label="Command as declared">
      <code>{long ? text.slice(0, MAX_CMD) : text}</code>
      {long ? <p className="muted">truncated · <a href={source} rel="noopener noreferrer">see the source</a></p> : null}
    </div>
  );
}

const Keys = ({ label, keys }: { label: string; keys: string[] }) => keys.length === 0 ? null : (
  <div><dt>{label}</dt><dd><ul className="pills" aria-label={label}>{keys.map((k) => <li key={k}>{k}</li>)}</ul></dd></div>
);

/** Metadata exactly as declared, with key names only for environment and headers (plugin-detail/AC-10, AC-11). */
export function Declared({ plugin, prerequisites }: { plugin: Plugin; prerequisites?: string }) {
  const d = plugin.declared;
  const agents = plugin.components.filter((c) => c.type === 'agent' && c.declared);
  const skills = plugin.components.filter((c) => c.type === 'skill' && c.declared?.tools);
  const src = plugin.source.url;
  return (
    <section className="panel pad" aria-labelledby="declared-h">
      <h2 id="declared-h">Declared by this plugin</h2>
      <p className="notice">{DECLARED_NOTICE}</p>
      {d.hooks.length ? (
        <div className="declared-group"><h3>Hooks</h3>
          {d.hooks.map((h, i) => (
            <div className="declared-item" key={i}>
              <p className="item-name">{h.event}{h.matcher ? ` · ${h.matcher}` : ''}</p>
              <dl><div><dt>Type</dt><dd>{h.type}</dd></div>{h.command ? <div><dt>Command</dt><dd><Command text={[h.command, ...(h.args ?? [])].join(' ')} source={src} /></dd></div> : null}</dl>
            </div>
          ))}
        </div>
      ) : null}
      {d.mcpServers.length ? (
        <div className="declared-group"><h3>MCP servers</h3>
          {d.mcpServers.map((m) => (
            <div className="declared-item" key={m.name}>
              <p className="item-name">{m.name}</p>
              <dl>
                <div><dt>Transport</dt><dd>{m.transport}</dd></div>
                {m.command ? <div><dt>Command</dt><dd><Command text={[m.command, ...(m.args ?? [])].join(' ')} source={src} /></dd></div> : null}
                {m.host ? <div><dt>Host</dt><dd>{m.host}</dd></div> : null}
                <Keys label="Environment variables (names only)" keys={m.envKeys} />
                <Keys label="Headers (names only)" keys={m.headerKeys} />
              </dl>
            </div>
          ))}
        </div>
      ) : null}
      {agents.length ? (
        <div className="declared-group"><h3>Agents</h3>
          {agents.map((a) => (
            <div className="declared-item" key={a.id}>
              <p className="item-name">{a.name}</p>
              <dl>
                {a.declared?.tools ? <div><dt>Tools</dt><dd>{a.declared.tools.join(', ')}</dd></div> : null}
                {a.declared?.disallowedTools ? <div><dt>Disallowed tools</dt><dd>{a.declared.disallowedTools.join(', ')}</dd></div> : null}
                {a.declared?.model ? <div><dt>Model</dt><dd>{a.declared.model}</dd></div> : null}
              </dl>
            </div>
          ))}
        </div>
      ) : null}
      {skills.length ? (
        <div className="declared-group"><h3>Skills</h3>
          {skills.map((s) => (
            <div className="declared-item" key={s.id}>
              <p className="item-name">{s.name}</p>
              <dl><div><dt>Tools declared by the skill</dt><dd><code>{s.declared!.tools!.join(' ')}</code></dd></div></dl>
            </div>
          ))}
        </div>
      ) : null}
      {plugin.dependencies.length ? (
        <div className="declared-group"><h3>Dependencies</h3>
          <ul className="plain">{plugin.dependencies.map((x) => <li key={x.name}>{x.name}{x.version ? ` ${x.version}` : ''}</li>)}</ul>
        </div>
      ) : null}
      <div className="declared-group"><h3>Prerequisites</h3>
        {prerequisites ? <p className="prereq">{prerequisites}</p> : <p className="muted">No prerequisites listed in README</p>}
      </div>
      {d.notes.length ? <div className="declared-group"><h3>Also in this plugin</h3><ul className="plain">{d.notes.map((n) => <li key={n}>{n}</li>)}</ul></div> : null}
    </section>
  );
}
