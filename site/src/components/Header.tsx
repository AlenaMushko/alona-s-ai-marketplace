import { useEffect, useRef, useState } from 'react';
import { BRAND } from '../config.ts';
import { Icon } from '../icons.tsx';
import { applyConcept, readStored, resolve, systemConcept, writeStored, type Concept } from '../theme.ts';
import { CopyCommand } from './CopyCommand.tsx';
import { homeHref, type Route } from '../router.ts';

/** One icon button toggles Light and Dark. The system preference decides until the visitor chooses; a second icon button
 *  appears only while a choice is stored, and returns to System (search-cards/AC-24). */
function ThemeControl() {
  const [stored, setStored] = useState<Concept | null>(readStored);
  const [, setSystem] = useState(systemConcept);
  useEffect(() => {
    applyConcept(resolve(stored));
    if (stored) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => { applyConcept(systemConcept()); setSystem(systemConcept()); };
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [stored]);
  const current = resolve(stored);
  const choose = (next: Concept | null) => { writeStored(next); setStored(next); };
  return (
    <div className="theme-control">
      <button type="button" className="icon-button" onClick={() => choose(current === 'graphite' ? 'atlas' : 'graphite')} aria-label={current === 'graphite' ? 'Switch to light theme' : 'Switch to dark theme'}>
        <Icon name={current === 'graphite' ? 'moon' : 'sun'} size={20} />
      </button>
      {stored ? (
        <button type="button" className="icon-button" onClick={() => choose(null)} aria-label="Use the system theme" title="Use the system theme">
          <Icon name="monitor" size={18} />
        </button>
      ) : null}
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
