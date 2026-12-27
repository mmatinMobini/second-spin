import { useMemo } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Leaf,
  RotateCw,
  ShoppingBag,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { CategoryId } from '../../shared/catalog';
import type { Listing } from '../../shared/types';
import { ShowroomStage } from '../components/ShowroomStage';
import { ListingCard, ListingGridSkeleton } from '../components/ListingCard';
import { avatarColor, initials } from '../lib/format';
import type { LoadStatus, View } from '../types';

interface ShowroomViewProps {
  listings: Listing[];
  status: LoadStatus;
  error: string | null;
  onRetry: () => void;
  onOpenListing: (listing: Listing) => void;
  onNavigate: (view: View) => void;
  onBrowseCategory: (category: CategoryId | 'all') => void;
  focusListingId: string | null;
  onFocusHandled: () => void;
  reducedMotion: boolean;
  overlayOpen: boolean;
}

const TICKER = [
  'Good things deserve a second spin',
  'One-of-one finds',
  'List it in minutes',
  'No middlemen, no markups',
  'Pre-loved, re-homed',
];

const STEPS = [
  {
    number: '01',
    title: 'Spin the ring',
    icon: Boxes,
    text: 'Every new find takes a turn on the 3D ring. Flip through the plinths, click a card to bring it forward, and open the details when something catches your eye.',
  },
  {
    number: '02',
    title: 'Make it yours',
    icon: ShoppingBag,
    text: 'Add the finds you love to your bag and head to checkout. It’s a demo checkout, so no real payment is taken — your wallet stays untouched.',
  },
  {
    number: '03',
    title: 'Pass it on',
    icon: Tag,
    text: 'Outgrown something lovely? Snap a photo, tell its story and list it in a couple of minutes. It lands at the front of the ring for its second spin.',
  },
];

function TickerStar() {
  return (
    <svg className="ticker-star" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 1.5l2.4 7.1 7.1 2.4-7.1 2.4L12 20.5l-2.4-7.1L2.5 11l7.1-2.4z" />
    </svg>
  );
}

export function ShowroomView({
  listings,
  status,
  error,
  onRetry,
  onOpenListing,
  onNavigate,
  onBrowseCategory,
  focusListingId,
  onFocusHandled,
  reducedMotion,
  overlayOpen,
}: ShowroomViewProps) {
  const sellers = useMemo(() => {
    const map = new Map<number, { id: number; name: string }>();
    for (const listing of listings) map.set(listing.seller.id, listing.seller);
    return [...map.values()];
  }, [listings]);

  const activeCategories = useMemo(() => new Set(listings.map((listing) => listing.category)).size, [listings]);

  const scrollToFresh = () => {
    document.getElementById('fresh')?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const proofText =
    status === 'ready' && listings.length > 0
      ? `${listings.length} one-of-one ${listings.length === 1 ? 'find' : 'finds'} from ${sellers.length} ${
          sellers.length === 1 ? 'neighbour' : 'neighbours'
        } — each with a story ready to continue.`
      : 'One-of-one finds from neighbours who would rather pass them on than let them gather dust.';

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow hero-eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              The 3D thrift market
            </p>
            <h1 className="hero-title">
              Good things deserve a <em>second spin.</em>
            </h1>
            <p className="hero-lead">
              A living showroom for pre-loved furniture, fashion, retro tech and tiny treasures. Spin the ring,
              meet each find on its own little plinth — then claim it, or list something you&rsquo;re ready to pass on.
            </p>
            <div className="hero-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={scrollToFresh}>
                Wander the stalls
                <ArrowDown size={18} aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-outline btn-lg" onClick={() => onNavigate('sell')}>
                <Tag size={17} aria-hidden="true" />
                Sell a find
              </button>
            </div>
            <div className="hero-proof">
              {status === 'ready' && sellers.length > 0 && (
                <div className="avatar-stack" aria-hidden="true">
                  {sellers.slice(0, 5).map((seller, index) => (
                    <span
                      key={seller.id}
                      className="avatar avatar-md"
                      style={{ background: avatarColor(seller.id), zIndex: 5 - index }}
                    >
                      {initials(seller.name)}
                    </span>
                  ))}
                </div>
              )}
              <p className="hero-proof-text">{proofText}</p>
            </div>
          </div>

          <div className="hero-stage-wrap">
            <span className="hero-sticker" aria-hidden="true">
              <Sparkles size={14} />
              100% pre-loved
            </span>
            <ShowroomStage
              listings={listings}
              status={status}
              error={error}
              onRetry={onRetry}
              focusListingId={focusListingId}
              onFocusHandled={onFocusHandled}
              onOpenListing={onOpenListing}
              onNavigate={onNavigate}
              reducedMotion={reducedMotion}
              paused={overlayOpen}
            />
          </div>
        </div>
      </section>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[0, 1].map((copy) => (
            <div className="ticker-group" key={copy}>
              {TICKER.map((text) => (
                <span className="ticker-item" key={text}>
                  <span>{text}</span>
                  <TickerStar />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section className="section fresh-section" id="fresh" aria-labelledby="fresh-title">
        <div className="container">
          <div className="section-head">
            <div>
              <p className="eyebrow">New around the ring</p>
              <h2 className="section-title" id="fresh-title">
                Fresh on the stalls
              </h2>
            </div>
            <button type="button" className="btn btn-outline section-link" onClick={() => onBrowseCategory('all')}>
              Browse every find
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <p className="section-lead">
            The newest arrivals, straight from their sellers. Open any find to read its story, check the condition
            and make it yours.
          </p>

          {status === 'loading' && <ListingGridSkeleton count={6} />}

          {status === 'error' && (
            <div className="panel panel-error" role="alert">
              <span className="panel-icon" aria-hidden="true">
                <AlertCircle size={24} />
              </span>
              <h3>The stalls didn&rsquo;t load</h3>
              <p>{error ?? 'We could not reach the market just now. Check your connection and try again.'}</p>
              <button type="button" className="btn btn-primary" onClick={onRetry}>
                <RotateCw size={16} aria-hidden="true" />
                Try again
              </button>
            </div>
          )}

          {status === 'ready' && listings.length === 0 && (
            <div className="panel panel-empty">
              <span className="panel-icon" aria-hidden="true">
                <Sparkles size={24} />
              </span>
              <h3>Nothing on the stalls yet</h3>
              <p>Every market starts with a first find. Yours could be the one that gets the ring spinning.</p>
              <button type="button" className="btn btn-primary" onClick={() => onNavigate('sell')}>
                List the first find
                <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}

          {status === 'ready' && listings.length > 0 && (
            <div className="listing-grid">
              {listings.map((listing) => (
                <ListingCard key={listing.id} listing={listing} onOpen={onOpenListing} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section how-section" aria-labelledby="how-title">
        <div className="container">
          <div className="section-head section-head-center">
            <div>
              <p className="eyebrow">How the spin works</p>
              <h2 className="section-title" id="how-title">
                From their shelf to yours in three spins
              </h2>
            </div>
          </div>

          <ol className="how-grid">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li className="how-card" key={step.number}>
                  <div className="how-card-top">
                    <span className="how-num">{step.number}</span>
                    <span className="how-icon" aria-hidden="true">
                      <Icon size={22} />
                    </span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="section impact-section" aria-labelledby="impact-title">
        <div className="container">
          <div className="impact-band">
            <div className="impact-copy">
              <p className="eyebrow eyebrow-light">Why second-hand?</p>
              <h2 className="impact-title" id="impact-title">
                The greenest find is the one that <em>already exists.</em>
              </h2>
              <p className="impact-text">
                Every pre-loved piece that changes hands keeps good materials in use and out of landfill. No new
                resources mined, no factory run — just a good thing, spun forward to its next chapter.
              </p>
              <button type="button" className="btn btn-accent btn-lg" onClick={() => onNavigate('sell')}>
                List something of your own
                <ArrowUpRight size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="impact-side">
              <div className="impact-stats">
                <div className="impact-stat">
                  <strong>{status === 'ready' ? listings.length : '—'}</strong>
                  <span>finds spinning on the ring right now</span>
                </div>
                <div className="impact-stat">
                  <strong>{status === 'ready' ? sellers.length : '—'}</strong>
                  <span>neighbours passing good things on</span>
                </div>
                <div className="impact-stat">
                  <strong>{status === 'ready' ? activeCategories : '—'}</strong>
                  <span>corners of the market to rummage through</span>
                </div>
              </div>
              <p className="impact-footnote">
                <Leaf size={16} aria-hidden="true" />
                Less new stuff made. More good stuff loved again.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
