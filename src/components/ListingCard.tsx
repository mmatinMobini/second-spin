import type { MouseEvent } from 'react';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { getCategory, getCondition } from '../../shared/catalog';
import type { Listing } from '../../shared/types';
import { avatarColor, formatPrice, initials, timeAgo } from '../lib/format';

interface ListingCardProps {
  listing: Listing;
  onOpen: (listing: Listing) => void;
}

export function ListingCard({ listing, onOpen }: ListingCardProps) {
  const category = getCategory(listing.category);
  const condition = getCondition(listing.condition);
  const cover = listing.images[0];

  const handleCardClick = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('button, a')) return;
    onOpen(listing);
  };

  return (
    <article
      className="listing-card"
      style={{ ['--card-accent' as string]: category.accent }}
      onClick={handleCardClick}
    >
      <div className="listing-card-media">
        <button
          type="button"
          className="listing-card-image-button"
          onClick={() => onOpen(listing)}
          tabIndex={-1}
          aria-hidden="true"
        >
          {cover ? (
            <img src={cover} alt="" loading="lazy" decoding="async" draggable={false} />
          ) : (
            <span className="listing-card-noimg" />
          )}
        </button>
        <span className="card-chip card-chip-category">
          <span className="chip-dot" aria-hidden="true" />
          {category.label}
        </span>
        <span className="card-chip card-chip-condition">{condition.label}</span>
      </div>

      <div className="listing-card-body">
        <div className="listing-card-heading">
          <h3 className="listing-card-title">
            <button type="button" className="listing-card-title-button" onClick={() => onOpen(listing)}>
              {listing.title}
            </button>
          </h3>
          <span className="listing-card-price">{formatPrice(listing.priceCents)}</span>
        </div>

        <p className="listing-card-loc">
          <MapPin size={14} aria-hidden="true" />
          <span>{listing.location}</span>
          <span className="dot-sep" aria-hidden="true">
            ·
          </span>
          <span>{timeAgo(listing.createdAt)}</span>
        </p>

        <div className="listing-card-foot">
          <span className="listing-card-seller">
            <span className="avatar avatar-xs" style={{ background: avatarColor(listing.seller.id) }} aria-hidden="true">
              {initials(listing.seller.name)}
            </span>
            <span>{listing.seller.name}</span>
          </span>
          <span className="listing-card-arrow" aria-hidden="true">
            <ArrowUpRight size={18} />
          </span>
        </div>
      </div>
    </article>
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="listing-card listing-card-skeleton" aria-hidden="true">
      <div className="listing-card-media skeleton-block" />
      <div className="listing-card-body">
        <div className="skeleton-line skeleton-line-lg" />
        <div className="skeleton-line skeleton-line-md" />
        <div className="skeleton-line skeleton-line-sm" />
      </div>
    </div>
  );
}

export function ListingGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="listing-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <ListingCardSkeleton key={index} />
      ))}
    </div>
  );
}
