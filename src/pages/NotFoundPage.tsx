import { Link } from 'react-router-dom';
import { CustomerLayout } from '../components/common/PageLayout';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <CustomerLayout>
      <section className="container-page flex flex-col items-start gap-6 py-24">
        <span className="label-caps text-secondary">Error 404</span>
        <h1 className="text-display-m md:text-display-xl">Page not found</h1>
        <p className="max-w-prose text-body-lg text-on-surface-variant">The page you’re looking for doesn’t exist or has moved.</p>
        <Link to="/catalogue" className="btn-primary">Go to the catalogue</Link>
      </section>
    </CustomerLayout>
  );
}
