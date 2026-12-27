import { useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Tag,
  X,
} from 'lucide-react';
import { getCategory, getCondition } from '../../shared/catalog';
import type { AuthUser, Listing } from '../../shared/types';
import { useEscapeKey, useFocusTrap, useLockBodyScroll } from '../hooks/useOverlay';
import { avatarColor, formatDate, formatPrice, initials, timeAgo } from '../lib/format';
import { Portal } from './Portal';

interface DetailDrawerProps {
  listing: Listing | null;
  user: AuthUser | null;
  inBag: boolean;
  onClose: () => void;
  onAddToBag: (listing: Listing) => void;
  onViewBag: () => void;
  onManage: () => void;
}

export function DetailDrawer({ listing, ...rest }: DetailDrawerProps) {
  if (!listing) return null;
  return <DetailDrawerPanel key={listing.id} listing={listing} {...rest} />;
}

function DetailDrawerPanel({
  listing,
  user,
  inBag,
  onClose,
  onAddToBag,
  onViewBag,
  onManage,
}: DetailDrawerProps & { listing: Listing }) {
  const panelRef = useRef<HTMLElement>(null);
  const [imageIndex, setImageIndex] = useState(0);
  useLockBodyScroll(true);
  useFocusTrap(panelRef, true);
  useEscapeKey(onClose, true);

  const category = getCategory(listing.category);
  const condition = getCondition(listing.condition);
  const images = listing.images.length > 0 ? listing.images : [''];
  const safeIndex = Math.min(imageIndex, images.length - 1);
  const activeImage = images[safeIndex];
  const isOwn = user !== null && listing.seller.id === user.id;

  const stepImage = (direction: 1 | -1) => {
    setImageIndex((current) => (current + direction + images.length) % images.length);
  };

  return (
    <Portal>
      <div className="overlay-layer drawer-layer">
        <div className="scrim" onClick={onClose} aria-hidden="true" />
        <aside
          ref={panelRef}
          className="drawer detail-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-title"
          tabIndex={-1}
        >
          <header className="drawer-head">
            <span className="drawer-eyebrow">
              <span className="chip-dot" style={{ background: category.accent }} aria-hidden="true" />
              {category.label} · one-of-one find
            </span>
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close details" data-autofocus>
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          <div className="drawer-scroll">
            <div className="detail-gallery" style={{ ['--gallery-tint' as string]: category.soft }}>
              {activeImage ? (
                <img
                  key={activeImage}
                  className="detail-gallery-image"
                  src={activeImage}
                  alt={`${listing.title} — photo ${safeIndex + 1} of ${images.length}`}
                />
              ) : (
                <div className="detail-gallery-empty">No photo for this find</div>
              )}

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    className="gallery-arrow gallery-arrow-prev"
                    onClick={() => stepImage(-1)}
                    aria-label="Previous photo"
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="gallery-arrow gallery-arrow-next"
                    onClick={() => stepImage(1)}
                    aria-label="Next photo"
                  >
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                  <span className="gallery-counter">
                    {safeIndex + 1} / {images.length}
                  </span>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="detail-thumbs" role="group" aria-label="Photos">
                {images.map((image, index) => (
                  <button
                    key={image}
                    type="button"
                    className={`detail-thumb${index === safeIndex ? ' is-active' : ''}`}
                    onClick={() => setImageIndex(index)}
                    aria-label={`Show photo ${index + 1}`}
                    aria-pressed={index === safeIndex}
                  >
                    <img src={image} alt="" />
                  </button>
                ))}
              </div>
            )}

            <div className="detail-body">
              <div className="detail-chips">
                <span className="soft-chip" style={{ background: category.soft }}>
                  <span className="chip-dot" style={{ background: category.accent }} aria-hidden="true" />
                  {category.label}
                </span>
                <span className="soft-chip soft-chip-plain">{condition.label}</span>
                <span className="soft-chip soft-chip-plain">
                  <Clock size={13} aria-hidden="true" />
                  Listed {timeAgo(listing.createdAt)}
                </span>
              </div>

              <h2 id="detail-title" className="detail-title">
                {listing.title}
              </h2>

              <div className="detail-price-row">
                <span className="detail-price">{formatPrice(listing.priceCents)}</span>
                <span className="detail-location">
                  <MapPin size={15} aria-hidden="true" />
                  {listing.location}
                </span>
              </div>

              <p className="detail-description">{listing.description}</p>

              <dl className="detail-facts">
                <div className="detail-fact">
                  <dt>
                    <Tag size={15} aria-hidden="true" />
                    Condition
                  </dt>
                  <dd>
                    {condition.label}
                    <span>{condition.hint}</span>
                  </dd>
                </div>
                <div className="detail-fact">
                  <dt>
                    <ShieldCheck size={15} aria-hidden="true" />
                    Checkout
                  </dt>
                  <dd>
                    Demo checkout
                    <span>No real payment is taken in this showcase.</span>
                  </dd>
                </div>
              </dl>

              <div className="seller-card">
                <span className="avatar avatar-md" style={{ background: avatarColor(listing.seller.id) }} aria-hidden="true">
                  {initials(listing.seller.name)}
                </span>
                <div className="seller-card-text">
                  <span className="seller-card-label">Listed by</span>
                  <strong>{listing.seller.name}</strong>
                  <span>Pickup in {listing.location} · listed {formatDate(listing.createdAt)}</span>
                </div>
              </div>
            </div>
          </div>

          <footer className="drawer-foot detail-foot">
            {isOwn ? (
              <>
                <p className="drawer-foot-note">
                  <strong>This is your listing.</strong> Manage it, mark it sold or take it off the ring from My stall.
                </p>
                <button type="button" className="btn btn-primary btn-block" onClick={onManage}>
                  Manage in My stall
                  <ArrowUpRight size={17} aria-hidden="true" />
                </button>
              </>
            ) : inBag ? (
              <>
                <p className="drawer-foot-note">
                  <Check size={15} aria-hidden="true" /> This find is already in your bag.
                </p>
                <button type="button" className="btn btn-primary btn-block" onClick={onViewBag}>
                  <ShoppingBag size={17} aria-hidden="true" />
                  View your bag
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-primary btn-block" onClick={() => onAddToBag(listing)}>
                  <ShoppingBag size={17} aria-hidden="true" />
                  Add to bag · {formatPrice(listing.priceCents)}
                </button>
                <p className="drawer-foot-caption">
                  Demo checkout — no real payment is taken. {user ? '' : 'You can sign in when you check out.'}
                </p>
              </>
            )}
          </footer>
        </aside>
      </div>
    </Portal>
  );
}
