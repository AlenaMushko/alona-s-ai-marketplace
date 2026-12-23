import { t } from '../i18n.ts';
import { Icon } from '../icons.tsx';

/** Shown when the whole catalogue is empty or no type is selected (search-cards/EC-2, AC-21). Decorative art uses the theme tokens only. */
export function EmptyMarketplace({ repository }: { repository: string }) {
  return (
    <section className="panel empty-market" aria-labelledby="empty-h">
      <svg className="empty-art" viewBox="0 0 200 120" aria-hidden="true" focusable="false">
        <circle cx="100" cy="64" r="46" fill="var(--accent-soft)" />
        <rect x="26" y="40" width="60" height="64" rx="12" transform="rotate(-8 56 72)" fill="none" stroke="var(--control-line)" strokeWidth="1.5" />
        <rect x="114" y="40" width="60" height="64" rx="12" transform="rotate(8 144 72)" fill="none" stroke="var(--control-line)" strokeWidth="1.5" />
        <rect x="68" y="22" width="64" height="64" rx="14" fill="var(--panel)" stroke="var(--accent)" strokeWidth="2" />
        <path d="m100 40 20 11-20 11-20-11 20-11Zm-20 22 20 11 20-11m-40 11 20 11 20-11" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M44 22v10m-5-5h10M168 16v12m-6-6h12" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <h3 id="empty-h">{t.empty.title}</h3>
      <p>{t.empty.lead}</p>
      <p>{t.empty.text}</p>
      <a className="outline-button" href={`https://github.com/${repository}`} rel="noopener noreferrer">
        <Icon name="github" size={16} /> {t.empty.link} <Icon name="external" size={14} />
      </a>
    </section>
  );
}
