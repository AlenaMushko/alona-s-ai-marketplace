/** The text under a README heading called "Prerequisites" or "Requirements", or undefined (plugin-detail/AC-12). */
export function prerequisites(markdown: string): string | undefined {
  const lines = markdown.split('\n');
  let start = -1, level = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(lines[i]!);
    if (!m) continue;
    if (start >= 0 && m[1]!.length <= level) return lines.slice(start, i).join('\n').trim() || undefined;
    if (start < 0 && /^(prerequisites|requirements)$/i.test(m[2]!)) { start = i + 1; level = m[1]!.length; }
  }
  return start >= 0 ? lines.slice(start).join('\n').trim() || undefined : undefined;
}
