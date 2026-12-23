import { Icon, type IconName } from '../icons.tsx';
import { useCopy } from '../copy.ts';
import { formatDate, highlight } from '../format.tsx';
import { pluginHref } from '../router.ts';
import { DECLARED_NOTICE } from '../strings.ts';
import type { Entry, EntryType } from '../search/entries.ts';
import type { Plugin } from '../../build/types.ts';

export const TYPE_ICON: Record<EntryType, IconName> = { plugin: 'box', skill: 'skill', agent: 'agent', command: 'terminal', hook: 'pulse', mcp: 'graph' };
export const TYPE_LABEL: Record<EntryType, string> = { plugin: 'Plugin', skill: 'Skill', agent: 'Agent', command: 'Command', hook: 'Hook', mcp: 'MCP' };

/** Event or transport shown as secondary text on hook and MCP cards (search-cards/EC-10). */
function secondary(entry: Entry, plugin: Plugin): string | undefined {
  if (entry.type === 'hook') return plugin.declared.hooks.find((h) => (h.matcher ? `${h.event} ${h.matcher}` : h.event) === entry.name)?.event;
  if (entry.type === 'mcp') { const m = plugin.declared.mcpServers.find((s) => s.name === entry.name); return m ? `${m.transport}${m.host ? ` · ${m.host}` : ''}` : undefined; }
  return undefined;
}

export function ResultCard({ entry, plugin, query }: { entry: Entry; plugin: Plugin; query: string }) {
  const component = entry.type === 'plugin' ? undefined : plugin.components.find((c) => c.id === entry.id);
  const command = plugin.install.command;
  const { state, copy, target } = useCopy(command);
  const description = (component ? component.description : plugin.description) ?? '';
  const slug = component?.slug;
  const second = secondary(entry, plugin);
  const target_ = component ? `${plugin.name} (${entry.name})` : plugin.name;
  return (
    <article className="card panel" data-type={entry.type}>
      <div className="card-top">
        <span className="tile"><Icon name={TYPE_ICON[entry.type]} size={22} /></span>
        <div className="card-meta">
          <span className={`badge type-${entry.type}`}>{TYPE_LABEL[entry.type]}</span>
          {plugin.version ? <span className="version">v{plugin.version}</span> : null}
        </div>
      </div>
      <h3>{highlight(entry.name, query)}</h3>
      {component ? <p className="installs-with">Installs with <strong>{plugin.name}</strong></p> : null}
      {second ? <p className="secondary">{second}</p> : null}
      {description ? <p className="description">{highlight(description, query)}</p> : null}
      {entry.type === 'hook' || entry.type === 'mcp' ? <p className="card-notice">{DECLARED_NOTICE}</p> : null}
      {entry.keywords.length ? <ul className="pills" aria-label="Keywords">{entry.keywords.slice(0, 5).map((k) => <li key={k}>{k}</li>)}</ul> : null}
      <p className="card-foot">
        {entry.author ? <span>{entry.author}</span> : null}
        <span>Updated {formatDate(plugin.updatedAt)}</span>
      </p>
      <div className="card-actions">
        <button type="button" className="outline-button" onClick={copy} aria-label={`Copy install command for ${target_}`}>
          <Icon name={state === 'copied' ? 'check' : 'copy'} size={16} />
          {state === 'copied' ? 'Copied' : 'Copy install'}
        </button>
        <a className="outline-button" href={pluginHref(plugin.name, component?.type, slug)} aria-label={`View details for ${entry.name}`}>
          View details <Icon name="arrow" size={16} />
        </a>
      </div>
      <p className="copy-status" role="status">
        {state === 'copied' ? 'Copied' : state === 'manual' ? <>Press Ctrl/Cmd+C to copy: <code ref={target}>{command}</code></> : ''}
      </p>
    </article>
  );
}
