import { useCallback, useEffect, useState, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BadgeCheck,
  Check,
  Clock,
  LoaderCircle,
  LogIn,
  LogOut,
  MapPin,
  RotateCw,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { getCategory, getCondition } from '../../shared/catalog';
import type { AuthUser, Listing, Order } from '../../shared/types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { api, ApiError } from '../lib/api';
import { avatarColor, firstName, formatDate, formatPrice, initials } from '../lib/format';
import type { AuthReason, AuthTab, LoadStatus, ToastTone, View } from '../types';

interface AccountViewProps {
  user: AuthUser | null;
  authReady: boolean;
  /** Bumped by the app after orders or new listings so the stall reloads. */
  revision: number;
  /** Which tab to open on. The app remounts this view (via key) to apply it. */
  initialTab?: AccountTab;
  onOpenAuth: (tab: AuthTab, reason?: AuthReason) => void;
  onSignOut: () => void;
  onNavigate: (view: View) => void;
  onMarketChanged: () => void;
  onAuthExpired: () => void;
  pushToast: (message: string, tone?: ToastTone) => void;
}

export type AccountTab = 'listings' | 'purchases';

function shortOrderId(id: string): string {
  return id.replace(/^ord_/, '').slice(0, 8).toUpperCase();
}

export function AccountView({
  user,
  authReady,
  revision,
  initialTab = 'listings',
  onOpenAuth,
  onSignOut,
  onNavigate,
  onMarketChanged,
  onAuthExpired,
  pushToast,
}: AccountViewProps) {
  const [tab, setTab] = useState<AccountTab>(initialTab);
  const [listings, setListings] = useState<Listing[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<Listing | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  /** Manual retry from the error panel: show the spinner, then reload. */
  const load = useCallback(async () => {
    if (!user) return;
    setStatus('loading');
    setError(null);
    try {
      const [mine, history] = await Promise.all([api.myListings(), api.myOrders()]);
      setListings(mine.listings);
      setOrders(history.orders);
      setError(null);
      setStatus('ready');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired();
        return;
      }
      setError(err instanceof ApiError ? err.message : 'We could not open your stall just now. Please try again.');
      setStatus('error');
    }
  }, [onAuthExpired, user]);

  // Background reload whenever the user or the market revision changes. The
  // current list stays on screen until fresh data lands. The app remounts this
  // view (via key) when the signed-in user changes, so the tab resets too.
  useEffect(() => {
    if (!user) return;
    let alive = true;
    Promise.all([api.myListings(), api.myOrders()])
      .then(([mine, history]) => {
        if (!alive) return;
        setListings(mine.listings);
        setOrders(history.orders);
        setError(null);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (!alive) return;
        if (err instanceof ApiError && err.status === 401) {
          onAuthExpired();
          return;
        }
        setError(err instanceof ApiError ? err.message : 'We could not open your stall just now. Please try again.');
        setStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [user, revision, onAuthExpired]);

  const changeStatus = async (listing: Listing, nextStatus: 'active' | 'sold') => {
    if (actionBusy) return;
    const key = `${listing.id}:${nextStatus}`;
    setActionBusy(key);
    try {
      const { listing: updated } = await api.updateListingStatus(listing.id, nextStatus);
      setListings((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? { ...updated, soldViaOrder: Boolean(updated.soldViaOrder ?? item.soldViaOrder) }
            : item,
        ),
      );
      pushToast(
        nextStatus === 'sold'
          ? `“${listing.title}” is marked as sold and has left the ring.`
          : `“${listing.title}” is back on the ring.`,
        'success',
      );
      onMarketChanged();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired();
        return;
      }
      pushToast(err instanceof ApiError ? err.message : 'That listing could not be updated. Please try again.', 'error');
    } finally {
      setActionBusy(null);
    }
  };

  const confirmDelete = async () => {
    if (!confirmTarget || deleteBusy) return;
    const target = confirmTarget;
    setDeleteBusy(true);
    try {
      await api.deleteListing(target.id);
      setListings((prev) => prev.filter((item) => item.id !== target.id));
      setConfirmTarget(null);
      pushToast(`“${target.title}” was removed from the market.`, 'success');
      onMarketChanged();
    } catch (err) {
      setConfirmTarget(null);
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired();
        return;
      }
      pushToast(err instanceof ApiError ? err.message : 'That listing could not be removed. Please try again.', 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleTabKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next: AccountTab = tab === 'listings' ? 'purchases' : 'listings';
    setTab(next);
    document.getElementById(`account-tab-${next}`)?.focus();
  };

  if (!authReady) {
    return (
      <>
        <section className="page-head">
          <div className="container">
            <p className="eyebrow">My stall</p>
            <h1 className="page-title">
              Your corner of <em>the ring.</em>
            </h1>
          </div>
        </section>
        <section className="section account-gate-section">
          <div className="container">
            <div className="gate-card gate-card-loading" role="status">
              <LoaderCircle size={26} className="spin" aria-hidden="true" />
              <p>Checking your session…</p>
            </div>
          </div>
        </section>
      </>
    );
  }

  if (!user) {
    return (
      <>
        <section className="page-head">
          <div className="container">
            <p className="eyebrow">My stall</p>
            <h1 className="page-title">
              Your corner of <em>the ring.</em>
            </h1>
            <p className="page-lead">
              Every seller gets a stall: the finds you&rsquo;ve listed, the ones that have sold, and the good things
              you&rsquo;ve claimed for yourself — all in one place.
            </p>
          </div>
        </section>

        <section className="section account-gate-section">
          <div className="container">
            <div className="gate-card">
              <span className="gate-medallion" aria-hidden="true">
                <Store size={30} />
              </span>
              <p className="eyebrow">Your stall is waiting</p>
              <h2 className="gate-title">Sign in to visit your stall.</h2>
              <p className="gate-text">
                Manage your listings, mark finds as sold, relist them when plans change, and look back on everything
                you&rsquo;ve given a second home.
              </p>
              <div className="gate-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={() => onOpenAuth('signin', 'account')}>
                  <LogIn size={18} aria-hidden="true" />
                  Sign in
                </button>
                <button type="button" className="btn btn-outline btn-lg" onClick={() => onOpenAuth('signup', 'account')}>
                  <UserPlus size={18} aria-hidden="true" />
                  Create an account
                </button>
              </div>
              <ul className="gate-perks">
                <li>
                  <Tag size={15} aria-hidden="true" />
                  List finds in minutes
                </li>
                <li>
                  <ShoppingBag size={15} aria-hidden="true" />
                  Track your purchases
                </li>
                <li>
                  <Sparkles size={15} aria-hidden="true" />
                  Relist any time
                </li>
              </ul>
            </div>
          </div>
        </section>
      </>
    );
  }

  const activeCount = listings.filter((listing) => listing.status === 'active').length;
  const soldCount = listings.length - activeCount;
  const purchasesCount = orders.length;

  return (
    <>
      <section className="page-head account-head">
        <div className="container">
          <div className="account-head-row">
            <div>
              <p className="eyebrow">My stall</p>
              <h1 className="page-title">
                {firstName(user.name)}&rsquo;s <em>stall.</em>
              </h1>
              <p className="page-lead">
                Keep an eye on what&rsquo;s spinning, mark finds as sold, relist them when plans change, and revisit
                everything you&rsquo;ve claimed.
              </p>
            </div>
            <div className="account-identity">
              <span className="avatar avatar-lg" style={{ background: avatarColor(user.id) }} aria-hidden="true">
                {initials(user.name)}
              </span>
              <span className="account-identity-text">
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </span>
              <button type="button" className="btn btn-outline btn-sm" onClick={onSignOut}>
                <LogOut size={15} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </div>

          <dl className="account-stats">
            <div className="stat-card stat-active">
              <dt>Live on the ring</dt>
              <dd>{status === 'ready' ? activeCount : '—'}</dd>
            </div>
            <div className="stat-card stat-sold">
              <dt>Passed on</dt>
              <dd>{status === 'ready' ? soldCount : '—'}</dd>
            </div>
            <div className="stat-card stat-orders">
              <dt>Finds claimed</dt>
              <dd>{status === 'ready' ? purchasesCount : '—'}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="section account-section">
        <div className="container">
          <div className="account-tabs" role="tablist" aria-label="Your stall sections" onKeyDown={handleTabKeys}>
            <button
              type="button"
              role="tab"
              id="account-tab-listings"
              aria-selected={tab === 'listings'}
              aria-controls="account-panel-listings"
              tabIndex={tab === 'listings' ? 0 : -1}
              className={`account-tab${tab === 'listings' ? ' is-active' : ''}`}
              onClick={() => setTab('listings')}
            >
              My listings
              <span className="tab-count">{status === 'ready' ? listings.length : '·'}</span>
            </button>
            <button
              type="button"
              role="tab"
              id="account-tab-purchases"
              aria-selected={tab === 'purchases'}
              aria-controls="account-panel-purchases"
              tabIndex={tab === 'purchases' ? 0 : -1}
              className={`account-tab${tab === 'purchases' ? ' is-active' : ''}`}
              onClick={() => setTab('purchases')}
            >
              Purchases
              <span className="tab-count">{status === 'ready' ? orders.length : '·'}</span>
            </button>
          </div>

          {tab === 'listings' && (
            <div
              id="account-panel-listings"
              role="tabpanel"
              aria-labelledby="account-tab-listings"
              className="account-panel"
            >
              {status === 'loading' && (
                <div className="account-loading" role="status">
                  <LoaderCircle size={22} className="spin" aria-hidden="true" />
                  Opening your stall…
                </div>
              )}

              {status === 'error' && (
                <div className="panel panel-error" role="alert">
                  <span className="panel-icon" aria-hidden="true">
                    <AlertCircle size={24} />
                  </span>
                  <h2>Your stall didn&rsquo;t open</h2>
                  <p>{error ?? 'We could not load your listings just now.'}</p>
                  <button type="button" className="btn btn-primary" onClick={() => void load()}>
                    <RotateCw size={16} aria-hidden="true" />
                    Try again
                  </button>
                </div>
              )}

              {status === 'ready' && listings.length === 0 && (
                <div className="panel panel-empty">
                  <span className="panel-icon" aria-hidden="true">
                    <Store size={24} />
                  </span>
                  <h2>Nothing on your stall yet</h2>
                  <p>
                    Got something lovely that deserves a second spin? List it and it will take the spotlight at the
                    front of the 3D ring.
                  </p>
                  <button type="button" className="btn btn-primary" onClick={() => onNavigate('sell')}>
                    List your first find
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </button>
                </div>
              )}

              {status === 'ready' && listings.length > 0 && (
                <ul className="stall-list">
                  {listings.map((listing) => {
                    const category = getCategory(listing.category);
                    const condition = getCondition(listing.condition);
                    const isActive = listing.status === 'active';
                    const viaOrder = Boolean(listing.soldViaOrder);
                    const soldKey = `${listing.id}:sold`;
                    const relistKey = `${listing.id}:active`;
                    return (
                      <li key={listing.id} className="stall-row">
                        <div className="stall-thumb" style={{ background: category.soft }}>
                          {listing.images[0] ? <img src={listing.images[0]} alt="" loading="lazy" /> : null}
                        </div>

                        <div className="stall-info">
                          <div className="stall-info-top">
                            <h3 className="stall-title">{listing.title}</h3>
                            <span
                              className={`status-pill status-${
                                viaOrder ? 'ordered' : isActive ? 'active' : 'sold'
                              }`}
                            >
                              <span className="status-dot" aria-hidden="true" />
                              {viaOrder ? 'Sold via order' : isActive ? 'Active' : 'Sold'}
                            </span>
                          </div>
                          <p className="stall-meta">
                            <span className="stall-cat">
                              <span
                                className="chip-dot"
                                style={{ background: category.accent }}
                                aria-hidden="true"
                              />
                              {category.label}
                            </span>
                            <span className="dot-sep" aria-hidden="true">
                              ·
                            </span>
                            <span>{condition.label}</span>
                            <span className="dot-sep" aria-hidden="true">
                              ·
                            </span>
                            <MapPin size={13} aria-hidden="true" />
                            <span>{listing.location}</span>
                          </p>
                          <p className="stall-foot">
                            <strong className="stall-price">{formatPrice(listing.priceCents)}</strong>
                            <span>
                              Listed {formatDate(listing.createdAt)}
                              {listing.soldAt
                                ? ` · ${viaOrder ? 'claimed' : 'sold'} ${formatDate(listing.soldAt)}`
                                : ''}
                            </span>
                          </p>
                        </div>

                        <div className="stall-actions">
                          {viaOrder ? (
                            <span className="stall-note">
                              <BadgeCheck size={15} aria-hidden="true" />
                              Kept for your buyer&rsquo;s records
                            </span>
                          ) : (
                            <>
                              {isActive ? (
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => void changeStatus(listing, 'sold')}
                                  disabled={actionBusy !== null}
                                >
                                  {actionBusy === soldKey ? (
                                    <LoaderCircle size={15} className="spin" aria-hidden="true" />
                                  ) : (
                                    <Check size={15} aria-hidden="true" />
                                  )}
                                  Mark as sold
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() => void changeStatus(listing, 'active')}
                                  disabled={actionBusy !== null}
                                >
                                  {actionBusy === relistKey ? (
                                    <LoaderCircle size={15} className="spin" aria-hidden="true" />
                                  ) : (
                                    <RotateCw size={15} aria-hidden="true" />
                                  )}
                                  Relist
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-quiet-danger btn-sm"
                                onClick={() => setConfirmTarget(listing)}
                                disabled={actionBusy !== null}
                              >
                                <Trash2 size={15} aria-hidden="true" />
                                Remove
                              </button>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {tab === 'purchases' && (
            <div
              id="account-panel-purchases"
              role="tabpanel"
              aria-labelledby="account-tab-purchases"
              className="account-panel"
            >
              {status === 'loading' && (
                <div className="account-loading" role="status">
                  <LoaderCircle size={22} className="spin" aria-hidden="true" />
                  Finding your purchases…
                </div>
              )}

              {status === 'error' && (
                <div className="panel panel-error" role="alert">
                  <span className="panel-icon" aria-hidden="true">
                    <AlertCircle size={24} />
                  </span>
                  <h2>Your purchases didn&rsquo;t load</h2>
                  <p>{error ?? 'We could not load your orders just now.'}</p>
                  <button type="button" className="btn btn-primary" onClick={() => void load()}>
                    <RotateCw size={16} aria-hidden="true" />
                    Try again
                  </button>
                </div>
              )}

              {status === 'ready' && orders.length === 0 && (
                <div className="panel panel-empty">
                  <span className="panel-icon" aria-hidden="true">
                    <ShoppingBag size={24} />
                  </span>
                  <h2>No finds claimed yet</h2>
                  <p>
                    When you check something out, it will be marked as sold and saved here so you can revisit it any
                    time. Demo checkout means no real payment is ever taken.
                  </p>
                  <button type="button" className="btn btn-primary" onClick={() => onNavigate('showroom')}>
                    Spin the showroom ring
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </button>
                </div>
              )}

              {status === 'ready' && orders.length > 0 && (
                <ul className="order-list">
                  {orders.map((order) => (
                    <li key={order.id} className="order-card">
                      <div className="order-card-head">
                        <span className="order-card-id">
                          <span>Order</span>
                          <strong>#{shortOrderId(order.id)}</strong>
                        </span>
                        <span className="order-card-date">
                          <Clock size={14} aria-hidden="true" />
                          {formatDate(order.createdAt)}
                        </span>
                      </div>
                      <ul className="order-items">
                        {order.items.map((item) => (
                          <li key={item.listingId} className="order-item">
                            <span className="order-item-thumb">
                              {item.image ? <img src={item.image} alt="" loading="lazy" /> : null}
                            </span>
                            <span className="order-item-title">{item.title}</span>
                            <span className="order-item-price">{formatPrice(item.priceCents)}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="order-card-foot">
                        <span className="order-demo-note">Demo order · no payment taken</span>
                        <span className="order-total">
                          <span>Total</span>
                          <strong>{formatPrice(order.totalCents)}</strong>
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={confirmTarget !== null}
        title="Remove this listing?"
        message={
          confirmTarget
            ? `“${confirmTarget.title}” will come off the market for good. This can’t be undone.`
            : ''
        }
        confirmLabel="Remove listing"
        cancelLabel="Keep it"
        tone="danger"
        busy={deleteBusy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleteBusy) setConfirmTarget(null);
        }}
      />
    </>
  );
}
