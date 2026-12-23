import { t } from '../i18n.ts';
import type { Plugin } from '../../build/types.ts';

const MAX_CMD = 500;

function Command({ text, source }: { text: string; source: string }) {
  const long = text.length > MAX_CMD;
  return (
    <div className="cmd-box" tabIndex={0} role="group" aria-label={t.declared.commandLabel}>
      <code>{long ? text.slice(0, MAX_CMD) : text}</code>
      {long ? <p className="muted">{t.declared.truncated} · <a href={source} rel="noopener noreferrer">{t.declared.seeSource}</a></p> : null}
    </div>
  );
}

const Keys = ({ label, keys }: { label: string; keys: string[] }) => keys.length === 0 ? null : (
  <div><p className="muted">{label}</p><ul className="pills" aria-label={label}>{keys.map((k) => <li key={k}>{k}</li>)}</ul></div>
);

/** Metadata exactly as declared, with key names only for environment and headers (plugin-detail/AC-10, AC-11).
 *  Plain titled items as in the approved design; each title is an h3 under the section's h2. */
export function Declared({ plugin, prerequisites }: { plugin: Plugin; prerequisites?: string }) {
  const d = plugin.declared;
  const agents = plugin.components.filter((c) => c.type === 'agent' && c.declared);
  const skills = plugin.components.filter((c) => c.type === 'skill' && c.declared?.tools);
  const src = plugin.source.url;
  return (
    <section className="panel pad" aria-labelledby="declared-h">
      <h2 id="declared-h">{t.declared.title}</h2>
      <p className="notice">{t.declared.notice}</p>
      {skills.map((c) => (
        <div className="declared-item" key={c.id}><h3>{t.declared.skillTools(c.name)}</h3><p className="mono">{c.declared!.tools!.join(', ')}</p></div>
      ))}
      {agents.map((c) => (
        <div className="declared-item" key={c.id}>
          <h3>{t.declared.agentTools(c.name)}</h3>
          {c.declared?.tools ? <p className="mono">{c.declared.tools.join(', ')}</p> : null}
          {c.declared?.disallowedTools ? <p className="muted">{t.declared.disallowedTools} <span className="mono">{c.declared.disallowedTools.join(', ')}</span></p> : null}
          {c.declared?.model ? <p className="muted">{t.declared.model(c.declared.model)}</p> : null}
        </div>
      ))}
      {d.hooks.map((h, i) => (
        <div className="declared-item" key={i}>
          <h3>{t.declared.hook(h.matcher ? `${h.event} · ${h.matcher}` : h.event)}</h3>
          <p className="muted">{t.declared.hookType(h.type)}</p>
          {h.command ? <Command text={[h.command, ...(h.args ?? [])].join(' ')} source={src} /> : null}
        </div>
      ))}
      {d.mcpServers.map((m) => (
        <div className="declared-item" key={m.name}>
          <h3>{t.declared.mcpServer(m.name)}</h3>
          <p className="muted">{t.declared.transport(m.host ? `${m.transport} · ${m.host}` : m.transport)}</p>
          {m.command ? <Command text={[m.command, ...(m.args ?? [])].join(' ')} source={src} /> : null}
          <Keys label={t.declared.environment} keys={m.envKeys} />
          <Keys label={t.declared.headers} keys={m.headerKeys} />
        </div>
      ))}
      {plugin.dependencies.length ? (
        <div className="declared-item"><h3>{t.declared.dependencies}</h3><p className="muted">{plugin.dependencies.map((x) => (x.version ? `${x.name} ${x.version}` : x.name)).join(', ')}</p></div>
      ) : null}
      <div className="declared-item"><h3>{t.declared.prerequisites}</h3>{prerequisites ? <p className="prereq">{prerequisites}</p> : <p className="muted">{t.declared.noPrerequisites}</p>}</div>
      {d.notes.length ? <div className="declared-item"><h3>{t.declared.notes}</h3><p className="muted">{d.notes.join('; ')}</p></div> : null}
    </section>
  );
}
