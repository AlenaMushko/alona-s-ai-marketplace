import { useCallback, useEffect, useRef, useState } from 'react';

export type CopyState = 'idle' | 'copied' | 'manual';

/** Copies exactly `text`. When the clipboard is missing or rejects, the command is selected for Ctrl/Cmd+C (search-cards/AC-16, AC-17). */
export function useCopy(text: string) {
  const [state, setState] = useState<CopyState>('idle');
  const target = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (state !== 'manual' || !target.current) return;
    const range = document.createRange();
    range.selectNodeContents(target.current);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [state]);
  const copy = useCallback(async () => {
    window.clearTimeout(timer.current);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('no clipboard');
      await navigator.clipboard.writeText(text);
      setState('copied');
      timer.current = window.setTimeout(() => setState('idle'), 2000);
    } catch {
      setState('manual');
    }
  }, [text]);
  return { state, copy, target };
}
