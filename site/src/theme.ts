// Theme preference (search-cards/AC-24). `localStorage` holds one key, and only `atlas` or `graphite`;
// System means no stored value. Every storage access is guarded and falls back to memory.
export const THEME_KEY = 'theme';
export type Concept = 'atlas' | 'graphite';
export type Preference = 'light' | 'dark' | 'system';

let memory: Concept | null = null;

export function readStored(): Concept | null {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    if (v === 'atlas' || v === 'graphite') return v;
  } catch { /* storage blocked: use memory */ }
  return memory;
}

export function writeStored(value: Concept | null): void {
  memory = value;
  try {
    if (value) window.localStorage.setItem(THEME_KEY, value);
    else window.localStorage.removeItem(THEME_KEY);
  } catch { /* storage blocked */ }
}

export const systemConcept = (): Concept => (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'graphite' : 'atlas');
export const preferenceOf = (stored: Concept | null): Preference => (stored === 'atlas' ? 'light' : stored === 'graphite' ? 'dark' : 'system');
export const resolve = (stored: Concept | null): Concept => stored ?? systemConcept();
export const applyConcept = (c: Concept): void => document.documentElement.setAttribute('data-concept', c);
