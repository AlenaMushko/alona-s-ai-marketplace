import { useEffect, useState } from 'react';

// Hash routes (ci-deploy architecture): #/ , #/?q=, #/plugin/<name>[/<type>/<slug>]. Anything else is not found.
export type Route =
  | { name: 'home'; q: string }
  | { name: 'plugin'; plugin: string; type?: string; slug?: string }
  | { name: 'notfound' };

const NAME = /^[A-Za-z0-9._-]+$/;
const TYPES = new Set(['skill', 'agent', 'command', 'hook', 'mcp']);

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, '');
  const [path = '', query = ''] = [raw.slice(0, raw.includes('?') ? raw.indexOf('?') : undefined), raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : ''];
  const parts = path.split('/').filter((_, i, a) => !(i === 0 && a[0] === ''));
  if (parts.length === 0 || (parts.length === 1 && parts[0] === '')) {
    return { name: 'home', q: new URLSearchParams(query).get('q') ?? '' };
  }
  if (parts[0] === 'plugin' && (parts.length === 2 || parts.length === 4)) {
    const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return ''; } };
    const plugin = decode(parts[1]!);
    if (!NAME.test(plugin)) return { name: 'notfound' };
    if (parts.length === 2) return { name: 'plugin', plugin };
    const type = decode(parts[2]!), slug = decode(parts[3]!);
    if (!TYPES.has(type) || !NAME.test(slug)) return { name: 'plugin', plugin };
    return { name: 'plugin', plugin, type, slug };
  }
  return { name: 'notfound' };
}

export const homeHref = (q = ''): string => (q ? `#/?q=${encodeURIComponent(q)}` : '#/');
export const pluginHref = (plugin: string, type?: string, slug?: string): string =>
  `#/plugin/${encodeURIComponent(plugin)}${type && slug ? `/${type}/${encodeURIComponent(slug)}` : ''}`;

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
