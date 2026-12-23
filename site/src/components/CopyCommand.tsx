import { Icon } from '../icons.tsx';
import { useCopy } from '../copy.ts';
import { t } from '../i18n.ts';

/** The command in a code box with a copy control; announces the result politely. */
export function CopyCommand({ command, label, compact = false }: { command: string; label: string; compact?: boolean }) {
  const { state, copy, target } = useCopy(command);
  return (
    <div className="copy-command">
      <div className="copy-row">
        <code ref={target}>{command}</code>
        <button type="button" className="copy-button" onClick={copy} aria-label={label}>
          <Icon name={state === 'copied' ? 'check' : 'copy'} size={17} />
          {compact ? null : <span>{state === 'copied' ? t.copy.copied : t.copy.copy}</span>}
        </button>
      </div>
      <p className="copy-status" role="status">{state === 'copied' ? t.copy.copied : state === 'manual' ? t.copy.manual : ''}</p>
    </div>
  );
}
