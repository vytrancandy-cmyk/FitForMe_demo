import { Link } from 'react-router-dom';
import { CustomerLayout } from '../components/common/PageLayout';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { t } from '../../../shared/i18n';

export default function NotFoundPage() {
  useDocumentTitle(t('Page not found'));
  return (
    <CustomerLayout>
      <section className="container-page flex flex-col items-start gap-6 py-24">
        <span className="label-caps text-secondary">{t('Error 404')}</span>
        <h1 className="text-display-m md:text-display-xl">{t('Page not found')}</h1>
        <p className="max-w-prose text-body-lg text-on-surface-variant">{t('The page you’re looking for doesn’t exist or has moved.')}</p>
        <Link to="/catalogue" className="btn-primary">{t('Go to the catalogue')}</Link>
      </section>
    </CustomerLayout>
  );
}
