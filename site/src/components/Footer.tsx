import { BRAND } from '../config.ts';
import { repositorySlug } from '../data.ts';
import { t } from '../i18n.ts';
import type { Catalog } from '../../build/types.ts';

/** Links come from the repository slug in the head and, when loaded, the built commit (search-cards/AC-25). */
export function Footer({ catalog }: { catalog?: Catalog }) {
  const repo = catalog?.build.repository ?? repositorySlug();
  const ref = catalog?.build.commit ?? 'HEAD';
  const base = `https://github.com/${repo}`;
  const rel = 'noopener noreferrer';
  return (
    <footer className="site-footer">
      <div className="container footer-row">
        <span className="footer-brand">{BRAND}</span>
        <a href={base} rel={rel}>{t.footer.repository}</a>
        <a href={`${base}/blob/${ref}/README.md`} rel={rel}>{t.footer.documentation}</a>
        <a href={`${base}/blob/${ref}/LICENSE`} rel={rel}>{catalog?.marketplace.license ?? t.footer.license}</a>
      </div>
    </footer>
  );
}
