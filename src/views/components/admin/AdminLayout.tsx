import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ClipboardList, LogOut, Menu, Package, RotateCcw, ShieldX, Shapes, Store, X } from 'lucide-react';
import { useAuth } from '../../../controllers/context/AuthContext';
import { useUI } from '../../../controllers/context/UIContext';
import { Logo } from '../navigation/Header';
import { Footer } from '../navigation/Footer';
import { resetDemoData } from '../../../models/db';
import { formatDateTime } from '../../../utils/format';
import { LanguageToggle, t } from '../../../i18n';

/** NFR-08: admin pages only for Admin accounts; other requests see "Access denied" and are logged. */
export function AdminGuard({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  const denied = !!user && user.role !== 'admin';
  useEffect(() => {
    if (!denied) return;
    const entry = { account: user!.email, at: new Date().toISOString(), page: location.pathname };
    const log = JSON.parse(localStorage.getItem('ffm.accessDeniedLog') || '[]');
    localStorage.setItem('ffm.accessDeniedLog', JSON.stringify([...log, entry].slice(-50)));
    console.warn('[FitForMe] Access denied', entry);
  }, [denied, user, location.pathname]);

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="card flex max-w-md flex-col items-start gap-4 p-8">
          <span className="label-caps text-secondary">{t('FitForMe Admin')}</span>
          <h1 className="text-headline-md">{t('Admin sign-in')}</h1>
          <p className="text-body-sm text-on-surface-variant">{t('This page is for administrator accounts only.')}</p>
          <Link className="btn-primary" to={`/auth?redirect=${encodeURIComponent(location.pathname)}`}>{t('Sign in')}</Link>
        </div>
      </div>
    );
  }
  if (denied) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div role="alert" className="card flex max-w-md flex-col items-start gap-4 border-error p-8">
          <ShieldX size={32} className="text-error" aria-hidden />
          <h1 className="text-headline-md">{t('Access denied')}</h1>
          <p className="text-body-sm text-on-surface-variant">
            {t('The account {email} does not have admin rights. This request has been logged ({time}).', { email: user.email, time: formatDateTime(new Date()) })}
          </p>
          <Link className="btn-primary" to="/">{t('Back to shop')}</Link>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

const NAV = [
  { to: '/admin/catalogue', label: 'Manage catalogue', icon: Package },
  { to: '/admin/catalogue#patches', label: 'Patch library', icon: Shapes },
  { to: '/admin/orders', label: 'Manage orders', icon: ClipboardList },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { confirm, toast } = useUI();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [location.pathname, location.hash]);

  const isActive = (to: string) => {
    const [path, hash] = to.split('#');
    if (hash) return location.pathname === path && location.hash === `#${hash}`;
    return location.pathname.startsWith(path) && !(path === '/admin/catalogue' && location.hash === '#patches');
  };

  const sidebar = (
    <nav aria-label={t('Admin navigation')} className="flex flex-col gap-1">
      {NAV.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          className={() => `flex min-h-11 items-center gap-3 border-l-2 px-4 text-body-sm transition-colors ${isActive(n.to) ? 'border-primary bg-surface-container-low font-medium text-on-surface' : 'border-transparent text-secondary hover:text-on-surface'}`}
        >
          <n.icon size={16} aria-hidden /> {t(n.label)}
        </NavLink>
      ))}
      <Link to="/" className="mt-4 flex min-h-11 items-center gap-3 border-l-2 border-transparent px-4 text-body-sm text-secondary hover:text-on-surface">
        <Store size={16} aria-hidden /> {t('View shop')}
      </Link>
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface/95 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-1">
            <button type="button" className="icon-btn -ml-3 lg:hidden" aria-label={open ? t('Close admin menu') : t('Open admin menu')} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
            <Logo admin />
          </div>
          <div className="flex items-center gap-4">
            <LanguageToggle />
            <span className="hidden text-body-sm text-secondary sm:inline">{user?.fullName}</span>
            <button
              type="button"
              className="btn-text text-on-surface"
              onClick={() => {
                logout();
                toast(t('Signed out of the admin area.'), 'info');
                navigate('/auth');
              }}
            >
              <LogOut size={14} aria-hidden /> {t('Sign out')}
            </button>
          </div>
        </div>
        {open && <div className="border-t border-outline-variant bg-surface-container-lowest py-2 lg:hidden">{sidebar}</div>}
      </header>
      <div className="container-page grid flex-1 grid-cols-1 gap-8 py-8 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24">{sidebar}</div>
        </aside>
        <main id="main" className="min-w-0">
          {children}
        </main>
      </div>
      <div className="border-t border-outline-variant bg-surface-container-low">
        <div className="container-page flex flex-wrap items-center justify-between gap-2 py-3">
          <p className="label-micro text-secondary">{t('FitForMe Admin · Interface demo · Simulated data stored in your browser')}</p>
          <button
            type="button"
            className="btn-text min-h-8"
            onClick={async () => {
              const ok = await confirm({
                title: t('Reset demo data?'),
                message: t('All catalogue, order, account and cart changes in this demo will be restored to the original sample data. You will be signed out.'),
                confirmLabel: t('Reset'),
                danger: true,
              });
              if (ok) {
                resetDemoData();
                logout();
                navigate('/');
              }
            }}
          >
            <RotateCcw size={12} aria-hidden /> {t('Reset demo data')}
          </button>
        </div>
      </div>
      <Footer />
    </div>
  );
}

export function StatusPill({ tone, children }: { tone: 'active' | 'inactive' | 'warn' | 'error' | 'neutral'; children: ReactNode }) {
  const cls = {
    active: 'bg-primary text-on-primary',
    inactive: 'border border-outline text-secondary',
    warn: 'border border-on-surface text-on-surface',
    error: 'bg-error-container text-on-error-container',
    neutral: 'bg-surface-container-high text-on-surface',
  }[tone];
  return <span className={`chip whitespace-nowrap ${cls}`}>{children}</span>;
}
