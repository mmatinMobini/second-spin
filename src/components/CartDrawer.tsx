import { useRef } from 'react';
import { ArrowRight, Info, LoaderCircle, ShoppingBag, Trash2, X } from 'lucide-react';
import { getCategory, getCondition } from '../../shared/catalog';
import type { AuthUser, Listing } from '../../shared/types';
import { useEscapeKey, useFocusTrap, useLockBodyScroll } from '../hooks/useOverlay';
import { formatPrice } from '../lib/format';
import { Portal } from './Portal';

interface CartDrawerProps {
  open: boolean;
  items: Listing[];
  loading: boolean;
  user: AuthUser | null;
  busy: boolean;
  /** True when a dialog (like sign-in) is layered above the bag. */
  covered: boolean;
  onClose: () => void;
  onRemove: (id: string) => void;
  onCheckout: () => void;
  onBrowse: () => void;
}

export function CartDrawer({
  open,
  items,
  loading,
  user,
  busy,
  covered,
  onClose,
  onRemove,
  onCheckout,
  onBrowse,
}: CartDrawerProps) {
  const panelRef = useRef<HTMLElement>(null);
  useLockBodyScroll(open);
  useFocusTrap(panelRef, open && !covered);
  useEscapeKey(
    () => {
      if (!busy) onClose();
    },
    open,
    false,
  );

  if (!open) return null;

  const totalCents = items.reduce((sum, listing) => sum + listing.priceCents, 0);
  const ownIds = new Set(user ? items.filter((listing) => listing.seller.id === user.id).map((listing) => listing.id) : []);
  const hasOwn = ownIds.size > 0;
  const canCheckout = items.length > 0 && !hasOwn && !busy && !loading;
  const countLabel = items.length === 1 ? '1 find' : `${items.length} finds`;

  return (
    <Portal>
      <div className={`overlay-layer drawer-layer cart-layer${covered ? ' is-covered' : ''}`} aria-hidden={covered || undefined}>
        <div className="scrim" onClick={() => !busy && onClose()} aria-hidden="true" />
        <aside
          ref={panelRef}
          className="drawer cart-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-title"
          tabIndex={-1}
        >
          <header className="drawer-head">
            <div className="drawer-head-text">
              <span className="drawer-eyebrow">Your bag</span>
              <h2 id="cart-title" className="drawer-title">
                {items.length > 0 ? countLabel : 'Your bag'}
              </h2>
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={() => !busy && onClose()}
              aria-label="Close bag"
              data-autofocus
            >
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          <div className="drawer-scroll">
            {loading ? (
              <div className="cart-loading" role="status">
                <LoaderCircle size={22} className="spin" aria-hidden="true" />
                Checking the stalls for your finds…
              </div>
            ) : items.length === 0 ? (
              <div className="cart-empty">
                <span className="cart-empty-icon" aria-hidden="true">
                  <ShoppingBag size={28} />
                </span>
                <h3>Your bag is waiting.</h3>
                <p>Give a good thing its next home — spin the ring and add a find you love.</p>
                <button type="button" className="btn btn-primary" onClick={onBrowse}>
                  Wander the stalls
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <ul className="cart-list">
                {items.map((listing) => {
                  const category = getCategory(listing.category);
                  const condition = getCondition(listing.condition);
                  const isOwn = ownIds.has(listing.id);
                  return (
                    <li key={listing.id} className={`cart-item${isOwn ? ' is-own' : ''}`}>
                      <div className="cart-item-thumb" style={{ background: category.soft }}>
                        {listing.images[0] ? <img src={listing.images[0]} alt="" /> : null}
                      </div>
                      <div className="cart-item-body">
                        <span className="cart-item-cat">
                          <span className="chip-dot" style={{ background: category.accent }} aria-hidden="true" />
                          {category.label} · {condition.label}
                        </span>
                        <h3 className="cart-item-title">{listing.title}</h3>
                        <span className="cart-item-seller">Sold by {listing.seller.name}</span>
                        {isOwn && (
                          <span className="cart-item-warning" role="note">
                            This is your own listing — remove it to check out.
                          </span>
                        )}
                      </div>
                      <div className="cart-item-side">
                        <span className="cart-item-price">{formatPrice(listing.priceCents)}</span>
                        <button
                          type="button"
                          className="cart-remove"
                          onClick={() => onRemove(listing.id)}
                          disabled={busy}
                          aria-label={`Remove ${listing.title} from your bag`}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {items.length > 0 && !loading && (
            <footer className="drawer-foot cart-foot">
              {hasOwn && (
                <p className="cart-alert" role="alert">
                  You can&rsquo;t buy your own find. Remove it from your bag to continue.
                </p>
              )}
              <dl className="cart-summary">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatPrice(totalCents)}</dd>
                </div>
                <div>
                  <dt>Pickup</dt>
                  <dd>Free · arranged with each seller</dd>
                </div>
                <div className="cart-total-row">
                  <dt>Total</dt>
                  <dd>{formatPrice(totalCents)}</dd>
                </div>
              </dl>

              <button
                type="button"
                className="btn btn-primary btn-block btn-lg"
                onClick={onCheckout}
                disabled={!canCheckout}
              >
                {busy ? (
                  <>
                    <LoaderCircle size={18} className="spin" aria-hidden="true" />
                    Claiming your finds…
                  </>
                ) : (
                  <>
                    Checkout · {formatPrice(totalCents)}
                    <ArrowRight size={18} aria-hidden="true" />
                  </>
                )}
              </button>
              <p className="cart-foot-caption">
                {user
                  ? `Checking out as ${user.name}. This is a demo — no real payment is taken.`
                  : 'You’ll be asked to sign in to finish checkout. Demo only — no real payment is taken.'}
              </p>
              <p className="cart-demo-note">
                <Info size={14} aria-hidden="true" />
                Simulated checkout: no card details, no charge, no delivery.
              </p>
            </footer>
          )}
        </aside>
      </div>
    </Portal>
  );
}
