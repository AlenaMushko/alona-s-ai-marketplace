import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { lintDir, lintSource } from '../../build/lint-src.ts';

describe('plugin-detail/AC-6 source rules', () => {
  it('the app source passes', () => {
    expect(lintDir(fileURLToPath(new URL('../../src/', import.meta.url)))).toEqual([]);
  });
  it('a fixture violation of every rule fails', () => {
    for (const bad of ['<div dangerouslySetInnerHTML={{__html: x}} />', 'el.innerHTML = x', 'el.outerHTML = x', 'el.insertAdjacentHTML("a", x)', 'document.write(x)', 'eval(x)', 'new Function("x")', '<div style={{a: 1}} />']) {
      expect(lintSource(bad, 'fixture.tsx'), bad).not.toEqual([]);
    }
  });
  it('ignores comments and similar names', () => {
    expect(lintSource('// eval( is banned\n/* innerHTML */\nconst retrieval = 1; medieval(2)', 'f.ts')).toEqual([]);
  });
});
