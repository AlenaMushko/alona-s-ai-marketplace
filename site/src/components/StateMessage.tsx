import type { ReactNode } from 'react';
import { Icon, type IconName } from '../icons.tsx';

export function StateMessage({ icon, title, children, actions, busy = false }: { icon: IconName; title: string; children?: ReactNode; actions?: ReactNode; busy?: boolean }) {
  return (
    <section className="state panel" role={busy ? 'status' : undefined} aria-label={busy ? title : undefined}>
      <span className={`state-icon${busy ? ' spin' : ''}`}><Icon name={icon} size={22} /></span>
      <h3>{title}</h3>
      {children ? <div className="state-body">{children}</div> : null}
      {actions ? <div className="state-actions">{actions}</div> : null}
    </section>
  );
}
