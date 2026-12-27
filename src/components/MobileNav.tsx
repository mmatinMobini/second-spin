import { useRef } from 'react';
import { ArrowUpRight, LogIn, ShoppingBag, UserPlus, X } from 'lucide-react';
import type { AuthUser } from '../../shared/types';
import { avatarColor, initials } from '../lib/format';
import { useEscapeKey, useFocusTrap, useLockBodyScroll } from '../hooks/useOverlay';
import type { View } from '../types';
import { Portal } from './Portal';
import { NAV_ITEMS } from './Header';
import { LogoMark } from './Logo';

interface MobileNavProps {
  open: boolean;
  view: View;
  user: AuthUser | null;
  cartCount: number;
  onClose: () => void;
  onNavigate: (view: View) => void;
  onOpenAuth: (tab: 'signin' | 'signup') => void;
}

export function MobileNav({ open, view, user, cartCount, onClose, onNavigate, onOpenAuth }: MobileNavProps) {
  const panelRef = useRef<HTMLElement>(null);
  useLockBodyScroll(open);
  useFocusTrap(panelRef, open);
  useEscapeKey(onClose, open);

  if (!open) return null;

  return (
    <Portal>
      <div className="overlay-layer nav-layer">
        <div className="scrim" onClick={onClose} aria-hidden="true" />
        <aside
          ref={panelRef}
          className="mobile-nav"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          tabIndex={-1}
        >
          <div className="mobile-nav-head">
            <span className="brand" aria-hidden="true">
              <LogoMark size={34} />
              <span className="brand-word">
                Second Spin<span className="brand-dot">.</span>
              </span>
            </span>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close menu">
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <nav className="mobile-nav-links" aria-label="Mobile">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.view}
                type="button"
                className={`mobile-nav-link${view === item.view ? ' is-active' : ''}`}
                aria-current={view === item.view ? 'page' : undefined}
                onClick={() => onNavigate(item.view)}
              >
                <span>{item.label}</span>
                <ArrowUpRight size={20} aria-hidden="true" />
              </button>
            ))}
          </nav>

          <div className="mobile-nav-foot">
            {user ? (
              <button type="button" className="mobile-account" onClick={() => onNavigate('account')}>
                <span className="avatar avatar-md" style={{ background: avatarColor(user.id) }} aria-hidden="true">
                  {initials(user.name)}
                </span>
                <span className="mobile-account-text">
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                </span>
              </button>
            ) : (
              <div className="mobile-auth">
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={() => onOpenAuth('signin')}
                >
                  <LogIn size={17} aria-hidden="true" />
                  Sign in
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-block"
                  onClick={() => onOpenAuth('signup')}
                >
                  <UserPlus size={17} aria-hidden="true" />
                  Create an account
                </button>
              </div>
            )}
            <p className="mobile-nav-note">
              <ShoppingBag size={15} aria-hidden="true" />
              {cartCount > 0
                ? `${cartCount} ${cartCount === 1 ? 'find' : 'finds'} waiting in your bag.`
                : 'Your bag is empty — for now.'}
            </p>
          </div>
        </aside>
      </div>
    </Portal>
  );
}
