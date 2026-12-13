import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogIn, LogOut, Mail, Menu, Search, Settings, ShoppingBag, User as UserIcon, UserPlus, X } from 'lucide-react';
import { useAuth } from '../../../controllers/context/AuthContext';
import { useDb } from '../../../models/db';
import { useUI } from '../../../controllers/context/UIContext';
import { LanguageToggle, t, tn } from '../../../i18n';

export function Logo({ admin = false }: { admin?: boolean }) {
  return (
    <Link to={admin ? '/admin/catalogue' : '/'} className="flex items-baseline gap-2 text-headline-md tracking-tight transition-opacity hover:opacity-70" aria-label={admin ? t('FitForMe Admin') : t('FitForMe — Home')}>
      <span className="font-semibold">FitForMe</span>
      {admin && <span className="label-micro border border-primary px-1.5 py-0.5">{t('Admin')}</span>}
    </Link>
  );
}

export function CartButton() {
  const { user } = useAuth();
  const items = useDb((s) => (user ? s.carts[user.id] : undefined));
  const count = items?.reduce((n, i) => n + i.quantity, 0) ?? 0;
  const navigate = useNavigate();
  const { toast } = useUI();
  return (
    <button
      type="button"
      className="icon-btn relative"
      aria-label={user ? tn(count, 'Cart, {n} item', 'Cart, {n} items') : t('Cart (sign-in required)')}
      onClick={() => {
        if (!user) {
          toast(t('Please sign in to view your cart.'), 'info');
          navigate('/auth?redirect=/cart');
        } else navigate('/cart');
      }}
    >
      <ShoppingBag size={20} aria-hidden />
      {count > 0 && (
        <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center bg-primary px-1 text-[10px] font-semibold leading-none text-on-primary" aria-hidden>
          {count}
        </span>
      )}
    </button>
  );
}

export function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useUI();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => setOpen(false), [location.pathname]);

  const item = 'flex w-full items-center gap-3 px-4 py-3 text-left text-body-sm hover:bg-surface-container-low';
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="icon-btn" aria-label={t('Account')} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <UserIcon size={20} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="animate-fade-in absolute right-0 top-full z-40 mt-1 w-64 border border-outline-variant bg-surface-container-lowest py-1">
          {user ? (
            <>
              <div className="border-b border-outline-variant px-4 py-3">
                <p className="text-body-sm font-medium">{user.fullName}</p>
                <p className="truncate text-label-caps normal-case text-secondary">{user.email}</p>
                <p className={`chip mt-2 ${user.verified ? 'bg-surface-container text-on-surface' : 'bg-error-container text-on-error-container'}`}>
                  {user.verified ? t('Email verified') : t('Email not verified')}
                </p>
              </div>
              {!user.verified && (
                <Link role="menuitem" to="/auth?tab=verify" className={item}>
                  <Mail size={16} aria-hidden /> {t('Verify email')}
                </Link>
              )}
              {user.role === 'admin' && (
                <Link role="menuitem" to="/admin/catalogue" className={item}>
                  <Settings size={16} aria-hidden /> {t('Admin area')}
                </Link>
              )}
              <button
                role="menuitem"
                type="button"
                className={item}
                onClick={() => {
                  logout();
                  toast(t('You have signed out.'), 'info');
                  navigate('/');
                }}
              >
                <LogOut size={16} aria-hidden /> {t('Sign out')}
              </button>
            </>
          ) : (
            <>
              <Link role="menuitem" to={`/auth?redirect=${encodeURIComponent(location.pathname)}`} className={item}>
                <LogIn size={16} aria-hidden /> {t('Sign in')}
              </Link>
              <Link role="menuitem" to={`/auth?tab=register&redirect=${encodeURIComponent(location.pathname)}`} className={item}>
                <UserPlus size={16} aria-hidden /> {t('Register')}
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/catalogue', label: 'Shop' },
  { to: '/#about', label: 'About' },
];

/** Standard customer header (Home, Catalogue, Garment details): logo, navigation, search, account, cart. */
export function CustomerHeader() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.hash]);
  useEffect(() => {
    if (searchOpen) inputRef.current?.focus();
  }, [searchOpen]);

  const linkCls = (active: boolean) =>
    `label-caps pb-1 transition-colors border-b ${active ? 'border-primary text-on-surface' : 'border-transparent text-secondary hover:text-on-surface'}`;

  return (
    <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface/95 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-1">
          <button type="button" className="icon-btn -ml-3 md:hidden" aria-label={menuOpen ? t('Close menu') : t('Open menu')} aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Logo />
        </div>
        <div className="flex items-center gap-6 lg:gap-8">
          <nav aria-label={t('Main navigation')} className="hidden items-center gap-8 md:flex">
            {NAV.map((n) =>
              n.to.includes('#') ? (
                <Link key={n.to} to={n.to} className={linkCls(location.pathname === '/' && location.hash === '#about')}>
                  {t(n.label)}
                </Link>
              ) : (
                <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => linkCls(isActive && !(n.to === '/' && location.hash === '#about'))}>
                  {t(n.label)}
                </NavLink>
              ),
            )}
          </nav>
          <div className="flex items-center">
            <LanguageToggle className="mr-1 hidden sm:flex" />
            <button type="button" className="icon-btn" aria-label={t('Search garments')} aria-expanded={searchOpen} onClick={() => setSearchOpen((o) => !o)}>
              <Search size={20} aria-hidden />
            </button>
            <AccountMenu />
            <CartButton />
          </div>
        </div>
      </div>
      {searchOpen && (
        <div className="animate-fade-in border-t border-outline-variant bg-surface-container-lowest">
          <form
            role="search"
            className="container-page flex items-center gap-3 py-3"
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/catalogue?q=${encodeURIComponent(q.trim())}`);
            }}
          >
            <Search size={18} className="text-secondary" aria-hidden />
            <label htmlFor="header-search" className="sr-only">
              {t('Search garments')}
            </label>
            <input
              ref={inputRef}
              id="header-search"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('Search T-shirts, hoodies, trousers, jumpsuits…')}
              className="min-h-11 flex-1 bg-transparent text-body-lg outline-none placeholder:text-outline"
            />
            <button type="submit" className="btn-primary">
              {t('Search')}
            </button>
          </form>
        </div>
      )}
      {menuOpen && (
        <nav aria-label={t('Mobile navigation')} className="animate-fade-in border-t border-outline-variant bg-surface-container-lowest md:hidden">
          <div className="container-page flex flex-col py-2">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className="label-caps border-b border-outline-variant py-4 last:border-0">
                {t(n.label)}
              </Link>
            ))}
            <LanguageToggle className="py-2 sm:hidden" />
          </div>
        </nav>
      )}
    </header>
  );
}

/** Compact header used by focused flows (auth, editor, preview, cart, checkout). */
export function CompactHeader({ back, title, right, admin }: { back?: { to?: string; label: string; onClick?: () => void }; title?: ReactNode; right?: ReactNode; admin?: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface/95 backdrop-blur">
      <div className="container-page flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
        <div className="flex min-w-0 items-center gap-3">
          {back ? (
            back.onClick ? (
              <button type="button" onClick={back.onClick} className="btn-text -ml-1 text-on-surface">
                <ArrowLeft size={16} aria-hidden /> {back.label}
              </button>
            ) : (
              <Link to={back.to ?? '/'} className="btn-text -ml-1 text-on-surface">
                <ArrowLeft size={16} aria-hidden /> {back.label}
              </Link>
            )
          ) : (
            <Logo admin={admin} />
          )}
          {title && (
            <>
              <span className="hidden text-outline-variant sm:inline" aria-hidden>
                |
              </span>
              <span className="hidden min-w-0 truncate text-body-sm text-secondary sm:inline">{title}</span>
            </>
          )}
        </div>
        <div className="flex items-center">
          <LanguageToggle className="mr-1" />
          {right}
        </div>
      </div>
    </header>
  );
}
