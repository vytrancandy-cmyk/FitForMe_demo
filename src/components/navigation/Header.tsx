import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogIn, LogOut, Mail, Menu, Search, Settings, ShoppingBag, User as UserIcon, UserPlus, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDb } from '../../services/db';
import { useUI } from '../../context/UIContext';

export function Logo({ admin = false }: { admin?: boolean }) {
  return (
    <Link to={admin ? '/admin/catalogue' : '/'} className="flex items-baseline gap-2 text-headline-md tracking-tight transition-opacity hover:opacity-70" aria-label={admin ? 'FitForMe Admin' : 'FitForMe — Home'}>
      <span className="font-semibold">FitForMe</span>
      {admin && <span className="label-micro border border-primary px-1.5 py-0.5">Admin</span>}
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
      aria-label={user ? `Cart, ${count} item${count === 1 ? '' : 's'}` : 'Cart (sign-in required)'}
      onClick={() => {
        if (!user) {
          toast('Please sign in to view your cart.', 'info');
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
      <button type="button" className="icon-btn" aria-label="Account" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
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
                  {user.verified ? 'Email verified' : 'Email not verified'}
                </p>
              </div>
              {!user.verified && (
                <Link role="menuitem" to="/auth?tab=verify" className={item}>
                  <Mail size={16} aria-hidden /> Verify email
                </Link>
              )}
              {user.role === 'admin' && (
                <Link role="menuitem" to="/admin/catalogue" className={item}>
                  <Settings size={16} aria-hidden /> Admin area
                </Link>
              )}
              <button
                role="menuitem"
                type="button"
                className={item}
                onClick={() => {
                  logout();
                  toast('You have signed out.', 'info');
                  navigate('/');
                }}
              >
                <LogOut size={16} aria-hidden /> Sign out
              </button>
            </>
          ) : (
            <>
              <Link role="menuitem" to={`/auth?redirect=${encodeURIComponent(location.pathname)}`} className={item}>
                <LogIn size={16} aria-hidden /> Sign in
              </Link>
              <Link role="menuitem" to={`/auth?tab=register&redirect=${encodeURIComponent(location.pathname)}`} className={item}>
                <UserPlus size={16} aria-hidden /> Register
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
          <button type="button" className="icon-btn -ml-3 md:hidden" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <Logo />
        </div>
        <div className="flex items-center gap-6 lg:gap-8">
          <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
            {NAV.map((n) =>
              n.to.includes('#') ? (
                <Link key={n.to} to={n.to} className={linkCls(location.pathname === '/' && location.hash === '#about')}>
                  {n.label}
                </Link>
              ) : (
                <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => linkCls(isActive && !(n.to === '/' && location.hash === '#about'))}>
                  {n.label}
                </NavLink>
              ),
            )}
          </nav>
          <div className="flex items-center">
            <button type="button" className="icon-btn" aria-label="Search products" aria-expanded={searchOpen} onClick={() => setSearchOpen((o) => !o)}>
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
              Search products
            </label>
            <input
              ref={inputRef}
              id="header-search"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search T-shirts, hoodies, trousers, jumpsuits…"
              className="min-h-11 flex-1 bg-transparent text-body-lg outline-none placeholder:text-outline"
            />
            <button type="submit" className="btn-primary">
              Search
            </button>
          </form>
        </div>
      )}
      {menuOpen && (
        <nav aria-label="Mobile navigation" className="animate-fade-in border-t border-outline-variant bg-surface-container-lowest md:hidden">
          <div className="container-page flex flex-col py-2">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className="label-caps border-b border-outline-variant py-4 last:border-0">
                {n.label}
              </Link>
            ))}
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
        <div className="flex items-center">{right}</div>
      </div>
    </header>
  );
}
