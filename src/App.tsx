import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isCategoryId, type CategoryId } from '../shared/catalog';
import type { AuthResponse, AuthUser, Listing, Order } from '../shared/types';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { DetailDrawer } from './components/DetailDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { MobileNav } from './components/MobileNav';
import { OrderSuccessModal } from './components/OrderSuccessModal';
import { Toasts } from './components/Toasts';
import { usePrefersReducedMotion } from './hooks/useMedia';
import { api, ApiError, getStoredToken, IS_DEMO_MODE, resetDemoData, setStoredToken } from './lib/api';
import { firstName } from './lib/format';
import type {
  AuthModalState,
  AuthReason,
  AuthTab,
  LoadStatus,
  ToastMessage,
  ToastTone,
  View,
} from './types';
import { AccountView, type AccountTab } from './views/AccountView';
import { BrowseView } from './views/BrowseView';
import { SellView } from './views/SellView';
import { ShowroomView } from './views/ShowroomView';

const VIEWS: View[] = ['showroom', 'browse', 'sell', 'account'];
const BAG_STORAGE_KEY = 'secondspin.bag.v1';

interface ParsedLocation {
  view: View;
  category: CategoryId | null;
}

function parseLocation(hash: string): ParsedLocation {
  const raw = hash.replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const view = (VIEWS as string[]).includes(pathPart) ? (pathPart as View) : 'showroom';
  let category: CategoryId | null = null;
  try {
    const candidate = new URLSearchParams(queryPart).get('category');
    if (isCategoryId(candidate)) category = candidate;
  } catch {
    category = null;
  }
  return { view, category };
}

function hashFor(view: View, category?: CategoryId | 'all' | null): string {
  if (view === 'browse' && category && category !== 'all') return `#/browse?category=${category}`;
  return `#/${view}`;
}

function readBag(): string[] {
  try {
    const raw = window.localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((value): value is string => typeof value === 'string' && value.length > 0))];
  } catch {
    return [];
  }
}

function writeBag(ids: string[]): void {
  try {
    window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Storage can be unavailable in private browsing; the bag still works for this visit.
  }
}

const PAGE_TITLES: Record<View, string> = {
  showroom: 'Second Spin — The 3D thrift market',
  browse: 'Browse every find — Second Spin',
  sell: 'Sell a find — Second Spin',
  account: 'My stall — Second Spin',
};

export default function App() {
  const reducedMotion = usePrefersReducedMotion();

  // ---------------------------------------------------------------------------
  // Routing
  // ---------------------------------------------------------------------------
  const initial = useMemo(() => parseLocation(window.location.hash), []);
  const [view, setView] = useState<View>(initial.view);
  const [browsePreset, setBrowsePreset] = useState<{ category: CategoryId | 'all'; nonce: number }>({
    category: initial.category ?? 'all',
    nonce: 0,
  });
  // Bumping the nonce remounts the account view so it opens on the requested tab.
  const [accountPreset, setAccountPreset] = useState<{ tab: AccountTab; nonce: number }>({
    tab: 'listings',
    nonce: 0,
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const canonical = hashFor(initial.view, initial.category);
    if (window.location.hash !== canonical) window.history.replaceState(null, '', canonical);
  }, [initial]);

  const navigate = useCallback((nextView: View, options?: { category?: CategoryId | 'all'; tab?: AccountTab }) => {
    const category = options?.category;
    if (nextView === 'browse' && category !== undefined) {
      setBrowsePreset((prev) => ({ category, nonce: prev.nonce + 1 }));
    }
    if (nextView === 'account') {
      setAccountPreset((prev) => ({ tab: options?.tab ?? 'listings', nonce: prev.nonce + 1 }));
    }
    setMobileNavOpen(false);
    setView(nextView);
    const nextHash = hashFor(nextView, category);
    if (window.location.hash !== nextHash) window.history.pushState(null, '', nextHash);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onLocationChange = () => {
      const parsed = parseLocation(window.location.hash);
      setView(parsed.view);
      if (parsed.view === 'browse') {
        setBrowsePreset((prev) => ({ category: parsed.category ?? 'all', nonce: prev.nonce + 1 }));
      }
      if (parsed.view === 'account') {
        setAccountPreset((prev) => ({ tab: 'listings', nonce: prev.nonce + 1 }));
      }
      setMobileNavOpen(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', onLocationChange);
    window.addEventListener('hashchange', onLocationChange);
    return () => {
      window.removeEventListener('popstate', onLocationChange);
      window.removeEventListener('hashchange', onLocationChange);
    };
  }, []);

  useEffect(() => {
    document.title = PAGE_TITLES[view];
  }, [view]);

  // ---------------------------------------------------------------------------
  // Toasts
  // ---------------------------------------------------------------------------
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastSequence = useRef(0);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      toastSequence.current += 1;
      const id = toastSequence.current;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      window.setTimeout(() => dismissToast(id), 4800);
    },
    [dismissToast],
  );

  // ---------------------------------------------------------------------------
  // Bag — kept in a ref alongside state so async flows can read the latest bag
  // ---------------------------------------------------------------------------
  const [bag, setBag] = useState<string[]>(() => readBag());
  const bagRef = useRef<string[]>(bag);

  const commitBag = useCallback((next: string[]) => {
    bagRef.current = next;
    setBag(next);
    writeBag(next);
  }, []);

  // ---------------------------------------------------------------------------
  // Market listings
  // ---------------------------------------------------------------------------
  const [listings, setListings] = useState<Listing[]>([]);
  const [listingsStatus, setListingsStatus] = useState<LoadStatus>('loading');
  const [listingsError, setListingsError] = useState<string | null>(null);

  // Apply a fresh snapshot from the market and drop any bag items that sold out.
  const applyListings = useCallback(
    (fresh: Listing[]) => {
      setListings(fresh);
      setListingsStatus('ready');
      setListingsError(null);

      const current = bagRef.current;
      if (current.length === 0) return;
      const live = new Set(fresh.map((listing) => listing.id));
      const next = current.filter((id) => live.has(id));
      if (next.length === current.length) return;
      const removed = current.length - next.length;
      commitBag(next);
      pushToast(
        removed === 1
          ? 'One find in your bag is no longer available, so we removed it.'
          : `${removed} finds in your bag are no longer available, so we removed them.`,
        'info',
      );
    },
    [commitBag, pushToast],
  );

  const loadListings = useCallback(
    async (mode: 'initial' | 'refresh' = 'refresh') => {
      if (mode === 'initial') {
        setListingsStatus('loading');
        setListingsError(null);
      }
      try {
        const { listings: fresh } = await api.listListings();
        applyListings(fresh);
      } catch (error) {
        if (mode === 'initial') {
          setListingsError(error instanceof ApiError ? error.message : 'We could not reach the market just now.');
          setListingsStatus('error');
        }
      }
    },
    [applyListings],
  );

  useEffect(() => {
    let alive = true;
    api
      .listListings()
      .then(({ listings: fresh }) => {
        if (alive) applyListings(fresh);
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setListingsError(error instanceof ApiError ? error.message : 'We could not reach the market just now.');
        setListingsStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [applyListings]);

  const retryListings = useCallback(() => {
    void loadListings('initial');
  }, [loadListings]);

  const refreshMarket = useCallback(() => {
    void loadListings('refresh');
  }, [loadListings]);

  // ---------------------------------------------------------------------------
  // Auth
  // ---------------------------------------------------------------------------
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(() => !getStoredToken());
  const [authModal, setAuthModal] = useState<AuthModalState | null>(null);
  const [accountRevision, setAccountRevision] = useState(0);

  useEffect(() => {
    let alive = true;
    if (!getStoredToken()) return;
    api
      .me()
      .then(({ user: me }) => {
        if (alive) setUser(me);
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) setStoredToken(null);
      })
      .finally(() => {
        if (alive) setAuthReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const openAuth = useCallback((tab: AuthTab, reason?: AuthReason) => {
    setAuthModal({ tab, reason });
  }, []);

  const handleAuthExpired = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setAuthModal({ tab: 'signin', reason: 'session' });
    pushToast('Your session timed out. Please sign in again.', 'info');
  }, [pushToast]);

  // ---------------------------------------------------------------------------
  // Overlay state & derived views
  // ---------------------------------------------------------------------------
  const [cartOpen, setCartOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<Order | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const checkoutLock = useRef(false);

  const cartItems = useMemo(() => {
    const byId = new Map(listings.map((listing) => [listing.id, listing]));
    return bag.map((id) => byId.get(id)).filter((listing): listing is Listing => listing !== undefined);
  }, [bag, listings]);

  const detailListing = useMemo(
    () => (detailId ? listings.find((listing) => listing.id === detailId) ?? null : null),
    [detailId, listings],
  );

  const openListing = useCallback((listing: Listing) => {
    setDetailId(listing.id);
  }, []);

  const handleAddToBag = useCallback(
    (listing: Listing) => {
      const current = bagRef.current;
      if (!current.includes(listing.id)) commitBag([...current, listing.id]);
      setDetailId(null);
      setCartOpen(true);
      pushToast(`“${listing.title}” is in your bag.`, 'success');
    },
    [commitBag, pushToast],
  );

  const handleRemoveFromBag = useCallback(
    (id: string) => {
      commitBag(bagRef.current.filter((item) => item !== id));
    },
    [commitBag],
  );

  const handleOpenCart = useCallback(() => {
    setDetailId(null);
    setCartOpen(true);
  }, []);

  // ---------------------------------------------------------------------------
  // Checkout (simulated — no real payment is taken)
  // ---------------------------------------------------------------------------
  const runCheckout = useCallback(
    async (buyer: AuthUser) => {
      if (checkoutLock.current) return;
      const bagListings = bagRef.current
        .map((id) => listings.find((item) => item.id === id))
        .filter((listing): listing is Listing => listing !== undefined);
      if (bagListings.length === 0) {
        pushToast('Your bag is empty.', 'info');
        return;
      }
      // A guest can add a find that belongs to the account they then sign in
      // with. Keep the bag open — it already explains how to fix that — and say so.
      if (bagListings.some((listing) => listing.seller.id === buyer.id)) {
        pushToast('You can’t buy your own find. Remove it from your bag to continue.', 'info');
        return;
      }
      const ids = bagListings.map((listing) => listing.id);
      checkoutLock.current = true;
      setCheckingOut(true);
      try {
        const { order } = await api.createOrder(ids);
        const bought = new Set(order.items.map((item) => item.listingId));
        commitBag(bagRef.current.filter((id) => !bought.has(id)));
        setCartOpen(false);
        setDetailId(null);
        setOrderSuccess(order);
        setListings((prev) => prev.filter((listing) => !bought.has(listing.id)));
        setAccountRevision((value) => value + 1);
        void loadListings('refresh');
      } catch (error) {
        if (error instanceof ApiError) {
          if (error.status === 401) {
            setStoredToken(null);
            setUser(null);
            setAuthModal({ tab: 'signin', reason: 'checkout' });
            pushToast('Your session timed out. Sign in again to finish checkout.', 'info');
          } else if (error.status === 409 || error.status === 400) {
            pushToast(error.message, 'error');
            void loadListings('refresh');
          } else {
            pushToast(error.message, 'error');
          }
        } else {
          pushToast('Checkout did not go through. Please try again.', 'error');
        }
      } finally {
        checkoutLock.current = false;
        setCheckingOut(false);
      }
    },
    [commitBag, listings, loadListings, pushToast],
  );

  const handleCheckout = useCallback(() => {
    if (checkingOut) return;
    if (!user) {
      setAuthModal({ tab: 'signin', reason: 'checkout' });
      return;
    }
    void runCheckout(user);
  }, [checkingOut, runCheckout, user]);

  const handleAuthSuccess = useCallback(
    (auth: AuthResponse) => {
      const reason = authModal?.reason;
      setStoredToken(auth.token);
      setUser(auth.user);
      setAuthReady(true);
      setAuthModal(null);
      setAccountRevision((value) => value + 1);
      pushToast(
        reason === 'checkout'
          ? `Signed in as ${firstName(auth.user.name)} — finishing your checkout.`
          : `Welcome, ${firstName(auth.user.name)}!`,
        'success',
      );
      if (reason === 'checkout') void runCheckout(auth.user);
    },
    [authModal, pushToast, runCheckout],
  );

  const handleSignOut = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // The session may already be gone on the server; signing out locally is what matters.
    }
    setStoredToken(null);
    setUser(null);
    setAccountRevision((value) => value + 1);
    pushToast('Signed out. See you at the next spin.', 'info');
    navigate('showroom');
  }, [navigate, pushToast]);

  const handleResetDemo = useCallback(() => {
    resetDemoData();
    setStoredToken(null);
    commitBag([]);
    window.location.hash = '#/showroom';
    window.location.reload();
  }, [commitBag]);

  // ---------------------------------------------------------------------------
  // Selling
  // ---------------------------------------------------------------------------
  const [focusListingId, setFocusListingId] = useState<string | null>(null);

  const handleFocusHandled = useCallback(() => {
    setFocusListingId(null);
  }, []);

  const handleListingCreated = useCallback(
    (listing: Listing) => {
      setListings((prev) => [listing, ...prev.filter((item) => item.id !== listing.id)]);
      setListingsStatus('ready');
      setListingsError(null);
      setFocusListingId(listing.id);
      setAccountRevision((value) => value + 1);
      navigate('showroom');
      pushToast(`“${listing.title}” is live on the ring!`, 'success');
      void loadListings('refresh');
    },
    [loadListings, navigate, pushToast],
  );

  const overlayOpen =
    detailListing !== null || cartOpen || authModal !== null || orderSuccess !== null || mobileNavOpen;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      {IS_DEMO_MODE && (
        <div className="demo-bar" role="note">
          <div className="container demo-bar-inner">
            <p>
              <strong>Browser demo</strong> — accounts, listings and photos stay in this browser. Checkout is
              simulated.
            </p>
            <button type="button" className="demo-bar-reset" onClick={handleResetDemo}>
              Reset demo data
            </button>
          </div>
        </div>
      )}

      <Header
        view={view}
        user={user}
        authReady={authReady}
        cartCount={cartItems.length}
        onNavigate={navigate}
        onOpenCart={handleOpenCart}
        onOpenAuth={(tab) => openAuth(tab)}
        onOpenMenu={() => setMobileNavOpen(true)}
      />

      <main id="main-content" tabIndex={-1}>
        {view === 'showroom' && (
          <ShowroomView
            listings={listings}
            status={listingsStatus}
            error={listingsError}
            onRetry={retryListings}
            onOpenListing={openListing}
            onNavigate={navigate}
            onBrowseCategory={(category) => navigate('browse', { category })}
            focusListingId={focusListingId}
            onFocusHandled={handleFocusHandled}
            reducedMotion={reducedMotion}
            overlayOpen={overlayOpen}
          />
        )}

        {view === 'browse' && (
          <BrowseView
            key={browsePreset.nonce}
            listings={listings}
            status={listingsStatus}
            error={listingsError}
            onRetry={retryListings}
            onOpenListing={openListing}
            onNavigate={navigate}
            initialCategory={browsePreset.category}
          />
        )}

        {view === 'sell' && (
          <SellView
            user={user}
            authReady={authReady}
            reducedMotion={reducedMotion}
            onOpenAuth={openAuth}
            onCreated={handleListingCreated}
            onAuthExpired={handleAuthExpired}
          />
        )}

        {view === 'account' && (
          <AccountView
            key={`${user?.id ?? 'guest'}:${accountPreset.nonce}`}
            user={user}
            authReady={authReady}
            revision={accountRevision}
            initialTab={accountPreset.tab}
            onOpenAuth={openAuth}
            onSignOut={() => void handleSignOut()}
            onNavigate={navigate}
            onMarketChanged={refreshMarket}
            onAuthExpired={handleAuthExpired}
            pushToast={pushToast}
          />
        )}
      </main>

      <Footer onNavigate={navigate} onBrowseCategory={(category) => navigate('browse', { category })} />

      <MobileNav
        open={mobileNavOpen}
        view={view}
        user={user}
        cartCount={cartItems.length}
        onClose={() => setMobileNavOpen(false)}
        onNavigate={navigate}
        onOpenAuth={(tab) => {
          setMobileNavOpen(false);
          setAuthModal({ tab, reason: 'account' });
        }}
      />

      <DetailDrawer
        listing={detailListing}
        user={user}
        inBag={detailId !== null && bag.includes(detailId)}
        onClose={() => setDetailId(null)}
        onAddToBag={handleAddToBag}
        onViewBag={() => {
          setDetailId(null);
          setCartOpen(true);
        }}
        onManage={() => {
          setDetailId(null);
          navigate('account');
        }}
      />

      <CartDrawer
        open={cartOpen}
        items={cartItems}
        loading={listingsStatus === 'loading'}
        user={user}
        busy={checkingOut}
        covered={authModal !== null}
        onClose={() => {
          if (!checkingOut) setCartOpen(false);
        }}
        onRemove={handleRemoveFromBag}
        onCheckout={handleCheckout}
        onBrowse={() => {
          setCartOpen(false);
          navigate('browse');
        }}
      />

      <AuthModal state={authModal} onClose={() => setAuthModal(null)} onSuccess={handleAuthSuccess} />

      <OrderSuccessModal
        order={orderSuccess}
        onClose={() => setOrderSuccess(null)}
        onViewPurchases={() => {
          setOrderSuccess(null);
          setAccountRevision((value) => value + 1);
          navigate('account', { tab: 'purchases' });
        }}
      />

      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
