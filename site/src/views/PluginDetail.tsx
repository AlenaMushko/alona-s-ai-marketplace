import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../i18n.ts';
import { InstallGuide } from '../components/InstallGuide.tsx';
import { StableChannel } from '../components/StableChannel.tsx';
import { Declared } from '../components/Declared.tsx';
import { DocBody } from '../components/DocBody.tsx';
import { StateMessage } from '../components/StateMessage.tsx';
import { TYPE_ICON } from '../components/ResultCard.tsx';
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
const GROUPS: ComponentType[] = ['skill', 'agent', 'command', 'hook', 'mcp'];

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
  useEffect(() => { document.title = t.page.title(plugin.displayName ?? plugin.name); }, [plugin]);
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
    <StateMessage icon="x" title={t.docs.failed} actions={<button type="button" className="outline-button" onClick={() => (docs.error.stale ? window.location.reload() : setAttempt((n) => n + 1))}>{docs.error.stale ? t.load.reload : t.load.retry}</button>}>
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
        {hook.map((h, i) => <p key={i} className="muted">{t.detail.hookNote(h.event, h.matcher)}</p>)}
        {mcp.map((m) => <p key={m.name} className="muted">{t.detail.mcpNote(m.transport)}</p>)}
        {c.doc ? (docs.status === 'loading' ? <p className="muted" role="status">{t.docs.loading}</p> : docError ?? <DocBody doc={c.doc} text={body} context={ctxFor(dirOf(c.doc))} baseLevel={5} />) : null}
        <p><a href={pluginHref(plugin.name, c.type, c.slug)}>{t.detail.componentLink}</a></p>
      </Disclosure>
    );
  };

  return (
    <>
      {renamedFrom ? <p className="notice panel pad" role="status">{t.detail.renamedFrom(renamedFrom)}</p> : null}
      {missing ? <p className="notice panel pad" role="status">{t.detail.componentMissing}</p> : null}
      <a className="back-link" href={homeHref(ui.lastQuery)}><Icon name="back" size={16} /> {t.notFound.back}</a>
      <header className="detail-title">
        <span className="tile big type-plugin"><Icon name="box" size={28} /></span>
        <div>
          <p className="card-meta"><span className="badge type-plugin">{t.type.one.plugin}</span>{plugin.version ? <span className="version">{t.card.version(plugin.version, plugin.stable?.version)}</span> : null}</p>
          <h1 tabIndex={-1}>{plugin.displayName ?? plugin.name}</h1>
          {plugin.description ? <p className="lead">{plugin.description}</p> : null}
        </div>
      </header>
      <div className="detail-grid">
        <div className="detail-main">
          <section className="panel pad" aria-labelledby="readme-h">
            <h2 id="readme-h">{t.detail.readme}</h2>
            {!readme ? <p className="muted">{t.detail.noReadme}</p> : docs.status === 'loading' ? <p className="muted" role="status">{t.docs.loading}</p> : docError ?? <DocBody doc={readme} text={documents?.readme} context={ctxFor('')} baseLevel={3} />}
          </section>
          {plugin.components.length ? (
            <section className="panel pad" aria-labelledby="components-h">
              <h2 id="components-h">{t.detail.components}</h2>
              {GROUPS.map((type) => { const list = plugin.components.filter((c) => c.type === type); return list.length ? (<div key={type} className="group"><h3>{t.type.group[type]}</h3>{list.map(component)}</div>) : null; })}
            </section>
          ) : null}
          {others.length ? (
            <section className="panel pad" aria-labelledby="docs-h">
              <h2 id="docs-h">{t.detail.documents}</h2>
              {others.map((d) => (
                <Disclosure key={d.id} title={d.id === 'changelog' ? t.detail.changelog : d.title} icon="docs" open={open.has(d.id)} onToggle={(o) => toggle(d.id, o)}>
                  {docs.status === 'loading' ? <p className="muted" role="status">{t.docs.loading}</p> : docError ?? <DocBody doc={d} text={documents?.[d.id]} context={ctxFor(dirOf(d))} baseLevel={3} />}
                </Disclosure>
              ))}
            </section>
          ) : null}
          <Declared plugin={plugin} prerequisites={prereq} />
        </div>
        <aside className="detail-side">
          <section className="panel pad" aria-labelledby="install-h">
            <h2 id="install-h">{t.detail.installation}</h2>
            <InstallGuide
              repository={catalog.build.repository}
              setupCommand={catalog.marketplace.setupCommand}
              plugin={{ name: plugin.name, command: plugin.install.command }}
            />
          </section>
          <StableChannel plugin={plugin} />
          <section className="panel pad" aria-labelledby="info-h">
            <h2 id="info-h">{t.detail.info}</h2>
            <dl className="info">
              {plugin.author ? <div><dt>{t.detail.author}</dt><dd>{authorUrl ? <a href={authorUrl} rel="noopener noreferrer">{plugin.author.name}</a> : plugin.author.name}</dd></div> : null}
              {plugin.license ? <div><dt>{t.detail.license}</dt><dd>{plugin.license}</dd></div> : null}
              {plugin.version ? <div><dt>{t.detail.version}</dt><dd>{plugin.version}</dd></div> : null}
              {plugin.stable?.commands.length ? <div><dt>{t.detail.stableVersion}</dt><dd>{plugin.stable.version}</dd></div> : null}
              <div><dt>{t.detail.updated}</dt><dd>{formatDate(plugin.updatedAt)}</dd></div>
              <div><dt>{t.detail.source}</dt><dd><a href={plugin.source.url} rel="noopener noreferrer">{plugin.source.path}</a></dd></div>
              {homepage ? <div><dt>{t.detail.homepage}</dt><dd><a href={homepage} rel="noopener noreferrer">{homepage}</a></dd></div> : null}
              {repository ? <div><dt>{t.detail.repository}</dt><dd><a href={repository} rel="noopener noreferrer">{repository}</a></dd></div> : null}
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
  useEffect(() => { if (res.kind !== 'live') document.title = t.page.title(t.notFound.title); }, [res.kind]);
  if (res.kind === 'removed') return <NotFound title={t.notFound.removedTitle}>{t.notFound.removedText}</NotFound>;
  if (res.kind === 'unknown') return <NotFound />;
  return <PluginView plugin={loaded.plugins.get(res.name)!} loaded={loaded} route={route} renamedFrom={renamedFrom} />;
}
