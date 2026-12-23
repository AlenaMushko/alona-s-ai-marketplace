import type { Component, Declared } from './types.ts';
// T2 placeholder: component discovery arrives in T3.
export function discoverComponents(): { components: Component[]; declared: Declared } {
  return { components: [], declared: { hooks: [], mcpServers: [], notes: [] } };
}
