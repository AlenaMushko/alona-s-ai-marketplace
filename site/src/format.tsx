import type { ReactNode } from 'react';
import { terms } from './shared/analyze.ts';

const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
/** "Dec 23, 2026" in UTC, never local time. */
export const formatDate = (iso: string): string => DATE.format(new Date(iso));

/** Wraps matched words in <mark> as React text nodes (search-cards/AC-13). Matching uses the shared analyzer. */
export function highlight(text: string, query: string): ReactNode {
  const qt = terms(query, false);
  if (qt.length === 0) return text;
  const stems = new Set(qt.map((t) => t.stem));
  const prefix = qt[qt.length - 1]!.raw;
  return text.split(/(\p{L}[\p{L}\p{N}]*|\p{N}+)/u).map((part, i) => {
    if (i % 2 === 0) return part;
    const hit = terms(part, false).some((t) => stems.has(t.stem) || t.raw.startsWith(prefix));
    return hit ? <mark key={i}>{part}</mark> : part;
  });
}
