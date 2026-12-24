import { useEffect, useRef, useState } from 'react';
import { BRAND } from '../config.ts';
import { t } from '../i18n.ts';
import { Icon } from '../icons.tsx';
import { applyConcept, readStored, resolve, systemConcept, writeStored, type Concept } from '../theme.ts';
import { InstallGuide } from './InstallGuide.tsx';
import { homeHref, type Route } from '../router.ts';

/** One icon button toggles Light and Dark. The system preference decides until the visitor chooses; choosing the theme
 *  that equals the system preference stores nothing, which is System again (search-cards/AC-24). */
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
  const next: Concept = current === 'graphite' ? 'atlas' : 'graphite';
  const choose = () => { const value = next === systemConcept() ? null : next; writeStored(value); setStored(value); };
  return (
    <button type="button" className="icon-button" onClick={choose} aria-label={current === 'graphite' ? t.header.toLight : t.header.toDark}>
      <Icon name={current === 'graphite' ? 'moon' : 'sun'} size={20} />
    </button>
  );
}

type Setup = { repository: string; command: string };

function SetupGuide({ setup, route }: { setup?: Setup; route: Route }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (ref.current) ref.current.open = false; }, [route]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && ref.current?.open) { ref.current.open = false; ref.current.querySelector('summary')?.focus(); }
  };
  if (!setup) return null;
  return (
    <details className="setup" ref={ref} onKeyDown={onKey}>
      <summary className="outline-button">
        <Icon name="terminal" size={17} />
        <span>{t.header.setupGuide}</span>
        <Icon name="chevron" size={16} />
      </summary>
      <div className="setup-panel panel">
        <h2>{t.header.setupTitle}</h2>
        <p>{t.header.setupText}</p>
        <InstallGuide repository={setup.repository} setupCommand={setup.command} />
      </div>
    </details>
  );
}

export function Header({ setup, route }: { setup?: Setup; route: Route }) {
  return (
    <header className="site-header">
      <div className="container header-row">
        <a className="brand" href={homeHref()} onClick={() => { if (route.name === 'home' && route.q) window.history.replaceState(null, '', homeHref()); }}>
          <span className="logo" aria-hidden="true"><Icon name="logo" size={20} /></span>
          <span className="brand-text">{BRAND}</span>
        </a>
        <div className="header-actions">
          <ThemeControl />
          <SetupGuide setup={setup} route={route} />
        </div>
      </div>
    </header>
  );
}
