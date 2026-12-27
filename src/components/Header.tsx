import { Menu, ShoppingBag } from 'lucide-react';
import type { AuthUser } from '../../shared/types';
import { avatarColor, firstName, initials } from '../lib/format';
import type { View } from '../types';
import { LogoMark } from './Logo';

export const NAV_ITEMS: { view: View; label: string }[] = [
  { view: 'showroom', label: 'Showroom' },
  { view: 'browse', label: 'Browse' },
  { view: 'sell', label: 'Sell a find' },
  { view: 'account', label: 'My stall' },
];

interface HeaderProps {
  view: View;
  user: AuthUser | null;
  authReady: boolean;
  cartCount: number;
  onNavigate: (view: View) => void;
  onOpenCart: () => void;
  onOpenAuth: (tab: 'signin' | 'signup') => void;
  onOpenMenu: () => void;
}

export function Header({
  view,
  user,
  authReady,
  cartCount,
  onNavigate,
  onOpenCart,
  onOpenAuth,
  onOpenMenu,
}: HeaderProps) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <button
          type="button"
          className="brand"
          onClick={() => onNavigate('showroom')}
          aria-label="Second Spin — go to the showroom"
        >
          <LogoMark size={36} />
          <span className="brand-word" aria-hidden="true">
            Second Spin<span className="brand-dot">.</span>
          </span>
        </button>

        <nav className="primary-nav" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.view}
              type="button"
              className={`nav-link${view === item.view ? ' is-active' : ''}`}
              aria-current={view === item.view ? 'page' : undefined}
              onClick={() => onNavigate(item.view)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="bag-button"
            onClick={onOpenCart}
            aria-label={
              cartCount > 0 ? `Open bag, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}` : 'Open bag, empty'
            }
          >
            <ShoppingBag size={18} strokeWidth={2.1} aria-hidden="true" />
            <span className="bag-label">Bag</span>
            {cartCount > 0 && (
              <span className="bag-count" aria-hidden="true">
                {cartCount}
              </span>
            )}
          </button>

          {user ? (
            <button
              type="button"
              className="user-chip"
              onClick={() => onNavigate('account')}
              aria-label={`Open ${user.name}'s stall`}
            >
              <span className="avatar avatar-sm" style={{ background: avatarColor(user.id) }} aria-hidden="true">
                {initials(user.name)}
              </span>
              <span className="user-chip-name">{firstName(user.name)}</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-ghost btn-sm auth-cta"
              onClick={() => onOpenAuth('signin')}
              disabled={!authReady}
            >
              Sign in
            </button>
          )}

          <button type="button" className="menu-button" onClick={onOpenMenu} aria-label="Open menu" aria-haspopup="dialog">
            <Menu size={22} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
