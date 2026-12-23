import { useEffect, useMemo, useRef, useState } from 'react';
import { BRAND } from '../config.ts';
import { CopyCommand } from '../components/CopyCommand.tsx';
import { Declared } from '../components/Declared.tsx';
import { DocBody } from '../components/DocBody.tsx';
import { StateMessage } from '../components/StateMessage.tsx';
import { TYPE_ICON, TYPE_LABEL } from '../components/ResultCard.tsx';
import { Icon } from '../icons.tsx';
import { useDocs } from '../docs.ts';
import { prerequisites } from '../markdown/prerequisites.ts';
import { resolveLink, type LinkContext } from '../markdown/policy.ts';
import { resolvePlugin } from '../rename.ts';
import { homeHref, pluginHref, type Route } from '../router.ts';
import { formatDate } from '../format.tsx';
import { ui } from '../ui-state.ts';
import type { Loaded } from '../data.ts';
import type { Component, ComponentType, DocRef, Plugin } from '../../build/types.ts';
import { NotFound } from './NotFound.tsx';

type PluginRoute = Extract<Route, { name: 'plugin' }>;
const GROUPS: { type: ComponentType; title: string }[] = [
  { type: 'skill', title: 'Skills' }, { type: 'agent', title: 'Agents' }, { type: 'command', title: 'Commands' }, { type: 'hook', title: 'Hooks' }, { type: 'mcp', title: 'MCP servers' },
];

function useNoindex(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex';
    document.head.appendChild(m);
    return () => m.remove();
  }, [on]);
}

function Disclosure({ title, icon, kind, open, onToggle, children }: { title: string; kind?: string; icon: Parameters<typeof Icon>[0]['name']; open: boolean; onToggle: (o: boolean) => void; children: React.ReactNode }) {
  return (
    <details className={`row${kind ? ` kind-${kind}` : ''}`} open={open} onToggle={(e) => onToggle((e.currentTarget as HTMLDetailsElement).open)}>
      <summary><Icon name={icon} size={18} /><span className="row-title">{title}</span><Icon name="chevron" size={16} /></summary>
      {open ? <div className="row-body">{children}</div> : null}
    </details>
  );
}

function PluginView({ plugin, loaded, route, renamedFrom }: { plugin: Plugin; loaded: Loaded; route: PluginRoute; renamedFrom?: string }) {
  const { catalog } = loaded;
  const [attempt, setAttempt] = useState(0);
  const docs = useDocs(plugin.docsFile, attempt);
  const target = route.type && route.slug ? plugin.components.find((c) => c.type === route.type && c.slug === route.slug) : undefined;
  const missing = !!route.type && !target;
  const [open, setOpen] = useState<Set<string>>(() => new Set(target ? [target.id] : []));
  const heading = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => { document.title = `${plugin.displayName ?? plugin.name} · ${BRAND}`; }, [plugin]);
  useEffect(() => { setOpen(new Set(target ? [target.id] : [])); }, [target?.id]);
  // A component link opens that row and moves focus to its heading (plugin-detail/AC-13).
  useEffect(() => { if (target && docs.status !== 'loading') heading.current?.focus(); }, [target?.id, docs.status]);

  const documents = docs.status === 'ready' ? docs.docs.documents : undefined;
  const ctxFor = (docDir: string): LinkContext => ({ repository: catalog.build.repository, commit: catalog.build.commit, plugin: plugin.name, docDir });
  const dirOf = (d: DocRef) => d.path.split('/').slice(0, -1).join('/');
  const readme = plugin.docs.find((d) => d.id === 'readme');
  const others = plugin.docs.filter((d) => d.id !== 'readme');
  const prereq = documents && readme ? prerequisites(documents.readme ?? '') : undefined;
  const toggle = (id: string, o: boolean) => setOpen((s) => { const n = new Set(s); if (o) n.add(id); else n.delete(id); return n; });
  const safe = (u?: string) => { if (!u) return undefined; const l = resolveLink(u, ctxFor('')); return l.kind === 'link' && u.startsWith('https:') ? l.href : undefined; };
  const authorUrl = safe(plugin.author?.url), homepage = safe(plugin.homepage), repository = safe(plugin.repository);

  const docError = docs.status === 'error' ? (
    <StateMessage icon="x" title="Couldn’t load the documents" actions={<button type="button" className="outline-button" onClick={() => (docs.error.stale ? window.location.reload() : setAttempt((n) => n + 1))}>{docs.error.stale ? 'Reload page' : 'Retry'}</button>}>
      <p>{docs.error.file}: {docs.error.message}</p>
    </StateMessage>
  ) : null;

  const component = (c: Component) => {
    const body = c.doc && documents ? documents[c.doc.id] : undefined;
    const hook = c.type === 'hook' ? plugin.declared.hooks.filter((h) => (h.matcher ? `${h.event} ${h.matcher}` : h.event) === c.name) : [];
    const mcp = c.type === 'mcp' ? plugin.declared.mcpServers.filter((m) => m.name === c.name) : [];
    return (
      <Disclosure key={c.id} title={c.name} icon={TYPE_ICON[c.type]} kind={c.type} open={open.has(c.id)} onToggle={(o) => toggle(c.id, o)}>
        <h4 tabIndex={-1} ref={target?.id === c.id ? heading : undefined}>{c.name}</h4>
        {c.description ? <p>{c.description}</p> : null}
        {hook.map((h, i) => <p key={i} className="muted">Event {h.event}{h.matcher ? `, matcher ${h.matcher}` : ''}; see “Declared by this plugin”.</p>)}
        {mcp.map((m) => <p key={m.name} className="muted">Transport {m.transport}; see “Declared by this plugin”.</p>)}
        {c.doc ? (docs.status === 'loading' ? <p className="muted" role="status">Loading document…</p> : docError ?? <DocBody doc={c.doc} text={body} context={ctxFor(dirOf(c.doc))} baseLevel={5} />) : null}
        <p><a href={pluginHref(plugin.name, c.type, c.slug)}>Link to component</a></p>
      </Disclosure>
    );
  };

  return (
    <>
      {renamedFrom ? <p className="notice panel pad" role="status">Renamed from {renamedFrom}</p> : null}
      {missing ? <p className="notice panel pad" role="status">Component not found. Showing the plugin instead.</p> : null}
      <a className="back-link" href={homeHref(ui.lastQuery)}><Icon name="back" size={16} /> Back to catalogue</a>
      <header className="detail-title">
        <span className="tile big type-plugin"><Icon name="box" size={28} /></span>
        <div>
          <p className="card-meta"><span className="badge type-plugin">Plugin</span>{plugin.version ? <span className="version">v{plugin.version}</span> : null}</p>
          <h1 tabIndex={-1}>{plugin.displayName ?? plugin.name}</h1>
          {plugin.description ? <p className="lead">{plugin.description}</p> : null}
        </div>
      </header>
      <div className="detail-grid">
        <div className="detail-main">
          <section className="panel pad" aria-labelledby="readme-h">
            <h2 id="readme-h">README</h2>
            {!readme ? <p className="muted">No README is provided.</p> : docs.status === 'loading' ? <p className="muted" role="status">Loading document…</p> : docError ?? <DocBody doc={readme} text={documents?.readme} context={ctxFor('')} baseLevel={3} />}
          </section>
          {plugin.components.length ? (
            <section className="panel pad" aria-labelledby="components-h">
              <h2 id="components-h">Components</h2>
              {GROUPS.map((g) => { const list = plugin.components.filter((c) => c.type === g.type); return list.length ? (<div key={g.type} className="group"><h3>{g.title}</h3>{list.map(component)}</div>) : null; })}
            </section>
          ) : null}
          {others.length ? (
            <section className="panel pad" aria-labelledby="docs-h">
              <h2 id="docs-h">Documents</h2>
              {others.map((d) => (
                <Disclosure key={d.id} title={d.id === 'changelog' ? 'CHANGELOG' : d.title} icon="docs" open={open.has(d.id)} onToggle={(o) => toggle(d.id, o)}>
                  {docs.status === 'loading' ? <p className="muted" role="status">Loading document…</p> : docError ?? <DocBody doc={d} text={documents?.[d.id]} context={ctxFor(dirOf(d))} baseLevel={3} />}
                </Disclosure>
              ))}
            </section>
          ) : null}
          <Declared plugin={plugin} prerequisites={prereq} />
        </div>
        <aside className="detail-side">
          <section className="panel pad" aria-labelledby="install-h">
            <h2 id="install-h">Installation</h2>
            <ol className="steps">
              <li><p>1. Add the marketplace</p><CopyCommand command={catalog.marketplace.setupCommand} label="Copy marketplace setup command" /></li>
              <li><p>2. Install the plugin</p><CopyCommand command={plugin.install.command} label={`Copy install command for ${plugin.name}`} /></li>
            </ol>
          </section>
          <section className="panel pad" aria-labelledby="info-h">
            <h2 id="info-h">Plugin info</h2>
            <dl className="info">
              {plugin.author ? <div><dt>Author</dt><dd>{authorUrl ? <a href={authorUrl} rel="noopener noreferrer">{plugin.author.name}</a> : plugin.author.name}</dd></div> : null}
              {plugin.license ? <div><dt>License</dt><dd>{plugin.license}</dd></div> : null}
              {plugin.version ? <div><dt>Version</dt><dd>{plugin.version}</dd></div> : null}
              <div><dt>Updated</dt><dd>{formatDate(plugin.updatedAt)}</dd></div>
              <div><dt>Source</dt><dd><a href={plugin.source.url} rel="noopener noreferrer">{plugin.source.path}</a></dd></div>
              {homepage ? <div><dt>Homepage</dt><dd><a href={homepage} rel="noopener noreferrer">{homepage}</a></dd></div> : null}
              {repository ? <div><dt>Repository</dt><dd><a href={repository} rel="noopener noreferrer">{repository}</a></dd></div> : null}
            </dl>
          </section>
        </aside>
      </div>
    </>
  );
}

export function PluginDetail({ route, loaded }: { route: PluginRoute; loaded: Loaded }) {
  const res = useMemo(() => resolvePlugin(route.plugin, (n) => loaded.plugins.has(n), loaded.catalog.renames), [route.plugin, loaded]);
  const [renamedFrom, setRenamedFrom] = useState<string | undefined>();
  useNoindex(res.kind === 'unknown');
  useEffect(() => {
    if (res.kind === 'live' && res.from) { window.history.replaceState(null, '', pluginHref(res.name, route.type, route.slug)); setRenamedFrom(res.from); }
    else setRenamedFrom(undefined);
  }, [res, route.type, route.slug]);
  useEffect(() => { if (res.kind !== 'live') document.title = `Not found · ${BRAND}`; }, [res.kind]);
  if (res.kind === 'removed') return <NotFound title="This plugin was removed">It is no longer in the catalogue.</NotFound>;
  if (res.kind === 'unknown') return <NotFound />;
  return <PluginView plugin={loaded.plugins.get(res.name)!} loaded={loaded} route={route} renamedFrom={renamedFrom} />;
}
