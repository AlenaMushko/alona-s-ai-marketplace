import { Icon } from '../icons.tsx';
import { homeHref } from '../router.ts';

export function NotFound({ title = 'Not found', children }: { title?: string; children?: React.ReactNode }) {
  return (
    <section className="panel not-found">
      <h1 tabIndex={-1}>{title}</h1>
      <p>{children ?? 'This page does not exist in the catalogue.'}</p>
      <a className="outline-button" href={homeHref()}><Icon name="back" size={16} /> Back to catalogue</a>
    </section>
  );
}
