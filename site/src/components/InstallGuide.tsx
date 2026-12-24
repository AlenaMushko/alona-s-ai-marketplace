import { useState } from 'react';
import { t } from '../i18n.ts';
import { CopyCommand } from './CopyCommand.tsx';

type Surface = 'editor' | 'terminal';

type Props = {
  repository: string;
  setupCommand: string;
  plugin?: { name: string; command: string };
};

/** Install steps per place of use: the editor panel does not run shell or slash commands with arguments
 *  (search-cards/AC-15). Without a plugin it shows the marketplace step only. */
export function InstallGuide({ repository, setupCommand, plugin }: Props) {
  const [surface, setSurface] = useState<Surface>('editor');
  const tab = (value: Surface, label: string) => (
    <button type="button" aria-pressed={surface === value} onClick={() => setSurface(value)}>{label}</button>
  );
  return (
    <div className="install-guide">
      <div className="surface-tabs" role="group" aria-label={t.install.surfaces}>
        {tab('editor', t.install.editor)}
        {tab('terminal', t.install.terminal)}
      </div>
      {surface === 'editor' ? (
        <ol className="steps" key="editor">
          <li>
            <p>{t.install.openPlugins}</p>
            <CopyCommand command={t.install.pluginsCommand} label={t.copy.pluginsLabel} compact />
          </li>
          <li>
            <p>{t.install.addSource}</p>
            <CopyCommand command={repository} label={t.copy.sourceLabel} compact />
          </li>
          {plugin ? <li><p>{t.install.selectPlugin(plugin.name)}</p></li> : null}
        </ol>
      ) : (
        <>
          <p className="muted">{t.install.terminalHint}</p>
          <ol className="steps" key="terminal">
            <li>
              <p>{t.install.stepMarketplace}</p>
              <CopyCommand command={setupCommand} label={t.copy.setupLabel} compact />
            </li>
            {plugin ? (
              <li>
                <p>{t.install.stepPlugin}</p>
                <CopyCommand command={plugin.command} label={t.copy.installLabel(plugin.name)} compact />
              </li>
            ) : null}
          </ol>
        </>
      )}
      <p className="muted">{t.install.after}</p>
    </div>
  );
}
