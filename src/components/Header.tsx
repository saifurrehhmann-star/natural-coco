import { useEffect, useState } from 'react';
import { Menu, X, ShoppingCart, MapPin, ChevronDown, ShieldCheck, LogIn, LogOut } from 'lucide-react';
import { NAV_LINKS, BRAND } from '@/data';
import type { Customer, LocationState } from '@/types';
import { activeCityName, getEta } from '@/state';
import { cn } from '@/utils/cn';
import { useCloseOnBack } from '@/utils/backButton';

/** Size of the "store closed" strip; shared by the strip and its spacer so both are the same height. */
const CLOSED_STRIP = 'px-3 py-1.5 text-center text-[11px] sm:text-xs font-bold';

interface Props {
  location: LocationState;
  cartCount: number;
  logo?: string;
  brandName?: string;
  isAdminLoggedIn?: boolean;
  customerUser?: Customer | null;
  onOpenLocation: () => void;
  onOpenCart: () => void;
  onOpenAdmin: () => void;
  onOpenAuth: () => void;
  onLogoutAdmin?: () => void;
  onLogoutCustomer?: () => void;
  /** Shown as a strip under the header while the store is closed. */
  closedNotice?: string | null;
}

export function Header({
  location,
  cartCount,
  logo,
  brandName,
  isAdminLoggedIn = false,
  customerUser = null,
  onOpenLocation,
  onOpenCart,
  onOpenAdmin,
  onOpenAuth,
  onLogoutAdmin,
  onLogoutCustomer,
  closedNotice,
}: Props) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useCloseOnBack(menuOpen, () => setMenuOpen(false));

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const cityName = activeCityName(location);

  return (
    <>
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled || menuOpen
          ? 'glass shadow-soft'
          : 'bg-cream-50/85 backdrop-blur-md md:bg-transparent md:backdrop-blur-none'
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        {/* logo */}
        <a
          href="#home"
          onClick={() => setMenuOpen(false)}
          className="group flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0 hide-tap-highlight"
        >
          <img
            src={logo || BRAND.logo || '/logo.png'}
            alt="Natura Coco Logo"
            className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-xl object-contain drop-shadow-sm transition-transform duration-200 group-hover:scale-105"
          />
          <span className="flex flex-col leading-none">
            <span className="font-display text-[15px] sm:text-lg font-extrabold text-palm-900 whitespace-nowrap">
              {brandName ? (
                brandName
              ) : (
                <>
                  Natura <span className="text-palm-600">Coco</span>
                </>
              )}
            </span>
            <span className="text-[9px] sm:text-[10px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.16em] text-palm-500 whitespace-nowrap">
              Fresh · Natural
            </span>
          </span>
        </a>

        {/* desktop nav */}
        <nav className="hidden items-center gap-1 md:flex shrink-0">
          {NAV_LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-palm-800 transition hover:bg-palm-100 hover:text-palm-900"
            >
              {l.label}
            </a>
          ))}
        </nav>

        {/* right cluster */}
        <div className="flex items-center gap-1 min-[380px]:gap-1.5 sm:gap-2 min-w-0">
          <button
            onClick={() => {
              setMenuOpen(false);
              onOpenLocation();
            }}
            className="group flex h-10 items-center gap-1 sm:gap-1.5 rounded-full border border-palm-200 bg-white/90 px-2 min-[380px]:px-2.5 sm:px-3 text-xs font-semibold text-palm-800 transition hover:border-palm-400 active:scale-95 min-w-0"
            aria-label={`Change delivery location: ${cityName ?? 'Select'}`}
          >
            <MapPin size={14} className="text-coral-500 shrink-0" />
            <span className="hidden sm:inline">Delivering to:</span>
            <span className="max-w-[4.5rem] min-[390px]:max-w-[6.25rem] truncate sm:max-w-none">
              {cityName ?? 'Select'}
            </span>
            <ChevronDown size={13} className="hidden min-[380px]:block text-palm-400 shrink-0 transition group-hover:translate-y-0.5" />
          </button>

          {/* Authentication / Admin / Customer Buttons (Desktop/Tablet header; mobile lives cleanly inside menu drawer) */}
          {isAdminLoggedIn ? (
            <button
              onClick={onOpenAdmin}
              className="hidden md:flex h-10 items-center gap-1.5 rounded-full border border-palm-300 bg-palm-100/90 px-3 text-xs font-bold text-palm-900 shadow-soft transition hover:bg-palm-200 active:scale-95"
              title="Open Admin Dashboard"
            >
              <ShieldCheck size={15} className="text-palm-700 shrink-0" />
              <span>Admin Dashboard</span>
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            </button>
          ) : customerUser ? (
            <button
              onClick={onOpenAuth}
              className="hidden md:flex h-10 items-center gap-1.5 rounded-full border border-palm-200 bg-white/95 px-3 text-xs font-bold text-palm-900 shadow-soft transition hover:border-palm-300 hover:bg-palm-50 active:scale-95"
              title={`Logged in as ${customerUser.name} (${customerUser.email || customerUser.phone})`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-coral-500 text-[11px] text-white font-black shadow-xs">
                {customerUser.name.charAt(0).toUpperCase()}
              </span>
              <span className="max-w-[7.5rem] truncate font-extrabold text-palm-900">
                {customerUser.name.split(' ')[0]}
              </span>
              <span className="flex h-2 w-2 shrink-0 rounded-full bg-emerald-500 animate-pulse" />
            </button>
          ) : (
            <button
              onClick={onOpenAuth}
              className="hidden md:flex h-10 items-center gap-1.5 rounded-full border border-palm-200 bg-white/90 px-3 text-xs font-bold text-palm-800 shadow-soft transition hover:border-palm-300 hover:bg-palm-50 active:scale-95"
              title="Sign In"
              aria-label="Sign In"
            >
              <LogIn size={15} className="text-coral-500 shrink-0" />
              <span className="whitespace-nowrap">Sign In</span>
            </button>
          )}

          <button
            onClick={() => {
              setMenuOpen(false);
              onOpenCart();
            }}
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-palm-600 text-white shadow-soft transition hover:bg-palm-700 active:scale-90"
            aria-label="Open cart"
          >
            <ShoppingCart size={18} />
            {cartCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-coral-500 px-1 text-[11px] font-bold text-white ring-2 ring-cream-50 animate-popIn">
                {cartCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-palm-200 bg-white/90 text-palm-800 transition hover:bg-palm-50 active:scale-95 md:hidden"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
            {(isAdminLoggedIn || customerUser) && !menuOpen && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white" />
            )}
          </button>
        </div>
      </div>

      {closedNotice && (
        <div role="status" className={cn('bg-coral-500 text-white', CLOSED_STRIP)}>
          {closedNotice}
        </div>
      )}

      {/* mobile menu backdrop + drawer */}
      {menuOpen && (
        <>
          <div
            className="fixed inset-x-0 top-16 bottom-0 z-40 bg-palm-950/30 backdrop-blur-[1px] touch-none md:hidden"
            onClick={() => setMenuOpen(false)}
          />
          <div className="relative z-50 md:hidden glass border-t border-palm-100 shadow-lift animate-slideDown max-h-[calc(100dvh-4rem)] overflow-y-auto touch-scroll pb-safe">
            <nav className="mx-auto flex max-w-6xl flex-col gap-1.5 px-4 py-3.5">
              {/* Account / Admin Action Card at top of drawer */}
              {isAdminLoggedIn ? (
                <div className="flex flex-col gap-1.5 pb-1.5 border-b border-palm-100">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAdmin();
                    }}
                    className="flex items-center justify-between rounded-2xl bg-palm-100 px-3.5 py-3 text-sm font-bold text-palm-900 shadow-soft"
                  >
                    <span className="flex items-center gap-2.5">
                      <ShieldCheck size={18} className="text-palm-700 shrink-0" />
                      <span>Admin Dashboard</span>
                    </span>
                    <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  </button>

                  {onLogoutAdmin && (
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onLogoutAdmin();
                      }}
                      className="flex items-center justify-between rounded-2xl bg-coral-50 px-3.5 py-2.5 text-xs font-bold text-coral-700 hover:bg-coral-100"
                    >
                      <span>Sign Out of Admin</span>
                      <LogOut size={16} />
                    </button>
                  )}
                </div>
              ) : customerUser ? (
                <div className="flex flex-col gap-1.5 pb-1.5 border-b border-palm-100">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAuth();
                    }}
                    className="flex items-center justify-between rounded-2xl bg-palm-100 px-3.5 py-3 text-sm font-bold text-palm-900 shadow-soft"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-coral-500 text-xs text-white font-extrabold">
                        {customerUser.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="truncate">{customerUser.name}</span>
                    </span>
                    <span className="text-xs text-palm-600 shrink-0 ml-2">Account →</span>
                  </button>
                  {onLogoutCustomer && (
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onLogoutCustomer();
                      }}
                      className="flex items-center justify-between rounded-2xl bg-coral-50 px-3.5 py-2.5 text-xs font-bold text-coral-700 hover:bg-coral-100"
                    >
                      <span>Sign Out</span>
                      <LogOut size={16} />
                    </button>
                  )}
                </div>
              ) : (
                <div className="pb-1.5 border-b border-palm-100">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenAuth();
                    }}
                    className="flex w-full items-center justify-between rounded-2xl bg-palm-800 text-cream-50 px-3.5 py-3 text-sm font-bold shadow-soft"
                  >
                    <span className="flex items-center gap-2.5">
                      <LogIn size={18} className="text-cream-300" />
                      <span>Sign In / Create Account</span>
                    </span>
                    <span className="text-xs text-cream-300">→</span>
                  </button>
                </div>
              )}

              {/* Navigation Links */}
              <div className="flex flex-col gap-0.5 py-1">
                {NAV_LINKS.map((l) => (
                  <a
                    key={l.href}
                    href={l.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[15px] font-semibold text-palm-800 hover:bg-palm-100 active:bg-palm-100"
                  >
                    <span>{l.label}</span>
                  </a>
                ))}
              </div>

              {/* Delivery City & ETA Quick Strip */}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenLocation();
                }}
                className="mt-1 flex items-center justify-between rounded-2xl border border-palm-200/80 bg-palm-50 px-3.5 py-2.5 text-xs text-palm-700 text-left"
              >
                <span className="flex items-center gap-1.5">
                  <MapPin size={14} className="text-coral-500 shrink-0" />
                  <span>
                    {location.mode === 'pickup' ? 'Pickup' : 'Delivery to'}{' '}
                    <strong className="text-palm-900">{cityName ?? 'Select City'}</strong>
                  </span>
                </span>
                <span className="font-bold text-palm-800 shrink-0 ml-2">{getEta(location)}</span>
              </button>
            </nav>
          </div>
        </>
      )}
    </header>
    {/* The header is fixed, so this invisible copy of the strip pushes the page down by
        exactly the strip's height (also when it wraps to two lines) and the banner is not covered. */}
    {closedNotice && (
      <div aria-hidden="true" className={cn('invisible', CLOSED_STRIP)}>
        {closedNotice}
      </div>
    )}
    </>
  );
}
