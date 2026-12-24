import { useState, type ReactNode } from 'react';
import { t } from '../i18n.ts';
import { CopyCommand } from './CopyCommand.tsx';

type Surface = 'terminal' | 'panel';

type Props = {
  repository: string;
  setupCommand: string;
  plugin?: { name: string; command: string };
};

function Step({ number, text, children }: { number: number; text: string; children?: ReactNode }) {
  return (
    <li>
      <p><span aria-hidden="true">{number} · </span>{text}</p>
      {children}
    </li>
  );
}

/** Every step from opening the menu to checking the result, per place of use (search-cards/AC-15). Without a plugin it
 *  stops after the marketplace is added. */
export function InstallGuide({ repository, setupCommand, plugin }: Props) {
  const [surface, setSurface] = useState<Surface>('terminal');
  const tab = (value: Surface, label: string) => (
    <button type="button" aria-pressed={surface === value} onClick={() => setSurface(value)}>{label}</button>
  );
  const command = (value: string, label: string) => <CopyCommand command={value} label={label} compact />;
  return (
    <div className="install-guide">
      <div className="surface-tabs" role="group" aria-label={t.install.surfaces}>
        {tab('terminal', t.install.terminal)}
        {tab('panel', t.install.panel)}
      </div>
      {surface === 'terminal' ? (
        <>
          <p className="muted">{t.install.terminalHint}</p>
          <ol className="steps" key="terminal">
            <Step number={1} text={t.install.openMenu}>{command(t.install.menuCommand, t.copy.menuLabel)}</Step>
            <Step number={2} text={t.install.addTerminal}>{command(repository, t.copy.sourceLabel)}</Step>
            {plugin ? (
              <>
                <Step number={3} text={t.install.installTerminal(plugin.name)} />
                <Step number={4} text={t.install.reload}>{command(t.install.reloadCommand, t.copy.reloadLabel)}</Step>
                <Step number={5} text={t.install.check(plugin.name)} />
              </>
            ) : null}
          </ol>
          <div className="shortcut">
            <p className="muted">{t.install.shortcut}</p>
            <CopyCommand command={setupCommand} label={t.copy.setupLabel} compact />
            {plugin ? command(plugin.command, t.copy.installLabel(plugin.name)) : null}
          </div>
        </>
      ) : (
        <>
          <p className="muted">{t.install.panelHint}</p>
          <ol className="steps" key="panel">
            <Step number={1} text={t.install.openPanel}>{command(t.install.panelCommand, t.copy.pluginsLabel)}</Step>
            <Step number={2} text={t.install.addPanel}>{command(repository, t.copy.sourceLabel)}</Step>
            {plugin ? (
              <>
                <Step number={3} text={t.install.installPanel(plugin.name)} />
                <Step number={4} text={t.install.newSession} />
              </>
            ) : null}
          </ol>
        </>
      )}
    </div>
  );
}
