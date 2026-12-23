import { t } from '../i18n.ts';
import { Icon } from '../icons.tsx';
import { homeHref } from '../router.ts';

export function NotFound({ title = t.notFound.title, children }: { title?: string; children?: React.ReactNode }) {
  return (
    <section className="panel not-found">
      <h1 tabIndex={-1}>{title}</h1>
      <p>{children ?? t.notFound.text}</p>
      <a className="outline-button" href={homeHref()}><Icon name="back" size={16} /> {t.notFound.back}</a>
    </section>
  );
}
