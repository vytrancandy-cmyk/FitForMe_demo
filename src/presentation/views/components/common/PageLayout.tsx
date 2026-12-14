import type { ReactNode } from 'react';
import { CustomerHeader } from '../navigation/Header';
import { Footer } from '../navigation/Footer';
import { t } from '../../../../shared/i18n';

export function CustomerLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary">
        {t('Skip to main content')}
      </a>
      <CustomerHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
