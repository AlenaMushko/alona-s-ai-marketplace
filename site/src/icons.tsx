import { createElement, type ReactElement } from 'react';

// Hand-drawn inline icons from the approved prototype (design-reference/icons.md). No library, no sprite.
const PATHS = {
  logo: '<path d="m12 2 2.6 6.8L22 12l-7.4 3.2L12 22l-2.6-6.8L2 12l7.4-3.2L12 2Z"/><path d="M12 8v8m-4-4h8"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4 4"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  back: '<path d="M19 12H5m6 6-6-6 6-6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  terminal: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/>',
  review: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="6" r="2"/><path d="M6 7v10m12-9v2a4 4 0 0 1-4 4H6"/>',
  docs: '<path d="M12 6v14m0-14C8 3 4 4 3 5v13c3-1 6-1 9 2 3-3 6-3 9-2V5c-1-1-5-2-9 1Z"/>',
  test: '<path d="M9 3h6m-5 0v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M8 15h8"/>',
  graph: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><path d="M6 9v6m0-3h12v3"/>',
  box: '<path d="m12 3 9 5v8l-9 5-9-5V8l9-5Zm-9 5 9 5 9-5m-9 5v8m-4-16 9 5"/>',
  pulse: '<path d="M2 12h5l3-7 4 14 3-7h5"/>',
  skill: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/>',
  agent: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4m-4 9v2m8-2v2M2 13v3m20-3v3"/>',
  filter: '<path d="M3 6h18M6 12h12m-9 6h6"/><circle cx="8" cy="6" r="2" fill="var(--sidebar)"/><circle cx="15" cy="12" r="2" fill="var(--sidebar)"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8m-4-4v4"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
} as const;
export type IconName = keyof typeof PATHS;

// The path strings are constants of this file; they are turned into elements, never into HTML.
const SHAPES = Object.fromEntries(
  Object.entries(PATHS).map(([name, markup]) => [
    name,
    [...markup.matchAll(/<(\w+)([^>]*)\/>/g)].map((m) => ({
      tag: m[1]!,
      attrs: Object.fromEntries([...m[2]!.matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1]!, a[2]!])),
    })),
  ]),
) as Record<IconName, { tag: string; attrs: Record<string, string> }[]>;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }): ReactElement {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {SHAPES[name].map((s, i) => createElement(s.tag, { key: i, ...s.attrs }))}
    </svg>
  );
}
