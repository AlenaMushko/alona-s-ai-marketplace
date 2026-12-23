import type { Route } from '../router.ts';
import type { Loaded } from '../data.ts';
import { NotFound } from './NotFound.tsx';

// Replaced in T8. Until then a deep link shows the not-found panel.
export function PluginDetail(_props: { route: Extract<Route, { name: 'plugin' }>; loaded: Loaded }) {
  return <NotFound />;
}
