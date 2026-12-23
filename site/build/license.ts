import { readRegular } from './util.ts';

// Fixed table of known first-line headers (data-pipeline/AC-15). Nothing else is guessed.
const HEADERS: [RegExp, string][] = [
  [/^MIT License$/i, 'MIT'],
  [/^Apache License$/i, 'Apache-2.0'],
  [/^ISC License$/i, 'ISC'],
];

export function detectLicense(root: string): string | undefined {
  const text = readRegular(root, 'LICENSE', 64 * 1024);
  if (text === null) return undefined;
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const first = lines[0] ?? '';
  for (const [re, id] of HEADERS) {
    if (!re.test(first)) continue;
    if (id === 'Apache-2.0' && !/^Version 2\.0\b/i.test(lines[1] ?? '')) continue;
    return id;
  }
  return undefined;
}
