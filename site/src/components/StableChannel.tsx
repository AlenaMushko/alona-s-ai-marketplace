import { t } from '../i18n.ts';
import { CopyCommand } from './CopyCommand.tsx';
import type { Plugin } from '../../build/types.ts';

/** How to return from the latest release to the one in the stable channel. Nothing when both are the same. */
export function StableChannel({ plugin }: { plugin: Plugin }) {
  if (!plugin.stable?.commands.length || !plugin.version) return null;
  return (
    <section className="panel pad install-guide" aria-labelledby="stable-h">
      <h2 id="stable-h">{t.stable.title}</h2>
      <p>{t.stable.lead(plugin.version, plugin.stable.version)}</p>
      <p className="muted">{t.stable.where}</p>
      <ol className="steps">
        {plugin.stable.commands.map((command, i) => {
          const step = t.stable.steps[i] ?? '';
          return (
            <li key={command}>
              <p><span aria-hidden="true">{i + 1} · </span>{step}</p>
              <CopyCommand command={command} label={t.stable.copyLabel(step)} compact />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
