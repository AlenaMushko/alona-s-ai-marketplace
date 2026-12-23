import { useEffect, useRef, useState } from 'react';
import { BRAND } from '../config.ts';
import { Icon } from '../icons.tsx';
import { applyConcept, preferenceOf, readStored, resolve, systemConcept, writeStored, type Concept, type Preference } from '../theme.ts';
import { CopyCommand } from './CopyCommand.tsx';
import { homeHref, type Route } from '../router.ts';

function ThemeControl() {
  const [stored, setStored] = useState<Concept | null>(readStored);
  useEffect(() => {
    applyConcept(resolve(stored));
    if (stored) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyConcept(systemConcept());
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [stored]);
  const pref = preferenceOf(stored);
  const choose = (p: Preference) => {
    const next: Concept | null = p === 'light' ? 'atlas' : p === 'dark' ? 'graphite' : null;
    writeStored(next);
    setStored(next);
  };
  const items: { p: Preference; label: string }[] = [{ p: 'light', label: 'Light' }, { p: 'dark', label: 'Dark' }, { p: 'system', label: 'System' }];
  return (
    <div className="theme-control" role="group" aria-label="Theme">
      {items.map(({ p, label }) => (
        <button key={p} type="button" className={`theme-button dot-${p}`} aria-pressed={pref === p} onClick={() => choose(p)}>
          <span className="dot" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

function SetupGuide({ command, route }: { command?: string; route: Route }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (ref.current) ref.current.open = false; }, [route]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && ref.current?.open) { ref.current.open = false; ref.current.querySelector('summary')?.focus(); }
  };
  if (!command) return null;
  return (
    <details className="setup" ref={ref} onKeyDown={onKey}>
      <summary className="outline-button">
        <Icon name="terminal" size={17} />
        <span>Setup guide</span>
        <Icon name="chevron" size={16} />
      </summary>
      <div className="setup-panel panel">
        <h2>Add the marketplace</h2>
        <p>Run this once in Claude Code, then install any plugin from the catalogue.</p>
        <CopyCommand command={command} label="Copy marketplace setup command" compact />
      </div>
    </details>
  );
}

export function Header({ setupCommand, route }: { setupCommand?: string; route: Route }) {
  return (
    <header className="site-header">
      <div className="container header-row">
        <a className="brand" href={homeHref()} onClick={() => { if (route.name === 'home' && route.q) window.history.replaceState(null, '', homeHref()); }}>
          <span className="logo" aria-hidden="true"><Icon name="logo" size={20} /></span>
          <span className="brand-text">{BRAND}</span>
        </a>
        <div className="header-actions">
          <ThemeControl />
          <SetupGuide command={setupCommand} route={route} />
        </div>
      </div>
    </header>
  );
}
