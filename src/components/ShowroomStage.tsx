import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import {
  CATEGORIES,
  LISTING_LIMITS,
  getCategory,
  getCondition,
  type CategoryId,
} from '../../shared/catalog';
import type { Listing } from '../../shared/types';
import { formatPrice } from '../lib/format';
import { useInView } from '../hooks/useMedia';
import { ShowroomScene, type ShowroomItem } from '../three/ShowroomScene';
import type { LoadStatus, View } from '../types';
import { SceneErrorBoundary } from './SceneErrorBoundary';

interface ShowroomStageProps {
  listings: Listing[];
  status: LoadStatus;
  error: string | null;
  onRetry: () => void;
  focusListingId: string | null;
  onFocusHandled: () => void;
  onOpenListing: (listing: Listing) => void;
  onNavigate: (view: View) => void;
  reducedMotion: boolean;
  /** True while a drawer or dialog covers the stage; pauses auto-spin. */
  paused: boolean;
}

function toShowroomItem(listing: Listing): ShowroomItem {
  const category = getCategory(listing.category);
  const condition = getCondition(listing.condition);
  return {
    id: listing.id,
    title: listing.title,
    priceCents: listing.priceCents,
    accent: category.accent,
    image: listing.images[0] ?? null,
    conditionLabel: condition.label,
    memento: listing.memento,
  };
}

export function ShowroomStage({
  listings,
  status,
  error,
  onRetry,
  focusListingId,
  onFocusHandled,
  onOpenListing,
  onNavigate,
  reducedMotion,
  paused,
}: ShowroomStageProps) {
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  // A freshly listed item arrives with focusListingId set; the stage mounts on
  // the showroom view right after listing, so seeding selection here is enough.
  const [selectedId, setSelectedId] = useState<string | null>(() => focusListingId);
  const [autoSpin, setAutoSpin] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const { ref: shellRef, inView } = useInView<HTMLDivElement>('80px');

  const counts = useMemo(() => {
    const map = new Map<CategoryId, number>();
    for (const listing of listings) map.set(listing.category, (map.get(listing.category) ?? 0) + 1);
    return map;
  }, [listings]);

  // If a filter empties out (say the last lamp sells), fall back to the whole ring.
  const categoryEmptied =
    status === 'ready' &&
    category !== 'all' &&
    listings.length > 0 &&
    !listings.some((listing) => listing.category === category);
  const activeCategory: CategoryId | 'all' = categoryEmptied ? 'all' : category;

  const featured = useMemo(() => {
    const filtered =
      activeCategory === 'all' ? listings : listings.filter((listing) => listing.category === activeCategory);
    return filtered.slice(0, LISTING_LIMITS.showroomMaxItems);
  }, [listings, activeCategory]);

  const items = useMemo(() => featured.map(toShowroomItem), [featured]);

  const selectedIndex = Math.max(
    0,
    featured.findIndex((listing) => listing.id === selectedId),
  );
  const selected = featured[selectedIndex] ?? null;
  const safeIndex = selected ? selectedIndex : 0;

  // Acknowledge the one-shot focus signal once the ring is showing listings.
  useEffect(() => {
    if (focusListingId && status === 'ready') onFocusHandled();
  }, [focusListingId, status, onFocusHandled]);

  const chooseCategory = (next: CategoryId | 'all') => {
    setCategory(next);
    setSelectedId(null);
    setAutoSpin(false);
  };

  const selectIndex = (index: number) => {
    const target = featured[index];
    if (!target) return;
    setSelectedId(target.id);
    setAutoSpin(false);
  };

  const go = useCallback(
    (direction: 1 | -1) => {
      if (featured.length < 2) return;
      const next = (safeIndex + direction + featured.length) % featured.length;
      setSelectedId(featured[next].id);
      setAutoSpin(false);
    },
    [featured, safeIndex],
  );

  useEffect(() => {
    if (!autoSpin || paused || reducedMotion || featured.length < 2) return;
    const timer = window.setInterval(() => {
      setSelectedId((current) => {
        const currentIndex = featured.findIndex((listing) => listing.id === current);
        const index = currentIndex >= 0 ? currentIndex : 0;
        return featured[(index + 1) % featured.length].id;
      });
    }, 4200);
    return () => window.clearInterval(timer);
  }, [autoSpin, paused, reducedMotion, featured]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      go(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(1);
    }
  };

  const selectedAccent = selected ? getCategory(selected.category).accent : '#E8663C';
  const selectedCategory = selected ? getCategory(selected.category) : null;
  const selectedCondition = selected ? getCondition(selected.condition) : null;
  const ready = status === 'ready';
  const showRing = ready && featured.length > 0 && selected !== null;
  const showLoading = status === 'loading';

  return (
    <section className="stage" aria-label="3D showroom ring" onKeyDown={handleKeyDown}>
      <div
        className={`stage-shell${showRing ? ' has-ring' : ''}`}
        ref={shellRef}
        style={{ ['--stage-accent' as string]: selectedAccent }}
      >
        <div className="stage-scene">
          {showLoading && (
            <div className="stage-state" role="status">
              <div className="stage-loader" aria-hidden="true">
                <RotateCw size={26} />
              </div>
              <p className="stage-state-title">Polishing the plinths…</p>
              <p className="stage-state-text">The 3D ring is warming up for its first spin.</p>
            </div>
          )}

          {status === 'error' && (
            <div className="stage-state" role="alert">
              <span className="stage-state-icon">
                <AlertCircle size={24} aria-hidden="true" />
              </span>
              <p className="stage-state-title">The ring is stuck</p>
              <p className="stage-state-text">{error ?? 'We could not reach the market just now.'}</p>
              <button type="button" className="btn btn-primary btn-sm stage-state-button" onClick={onRetry}>
                <RotateCw size={15} aria-hidden="true" />
                Try again
              </button>
            </div>
          )}

          {ready && featured.length === 0 && (
            <div className="stage-state">
              <span className="stage-state-icon">
                <Sparkles size={24} aria-hidden="true" />
              </span>
              <p className="stage-state-title">The ring is resting</p>
              <p className="stage-state-text">
                {listings.length === 0
                  ? 'Nothing is on the stalls right now. Be the first to give something a second spin.'
                  : 'Nothing in this category yet. Try another corner of the market.'}
              </p>
              {listings.length === 0 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm stage-state-button"
                  onClick={() => onNavigate('sell')}
                >
                  Sell a find
                  <ArrowUpRight size={15} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-sm stage-state-button"
                  onClick={() => chooseCategory('all')}
                >
                  Show every find
                </button>
              )}
            </div>
          )}

          {showRing && !sceneFailed && (
            <SceneErrorBoundary
              onError={() => setSceneFailed(true)}
              fallback={
                <div className="stage-fallback">
                  <div className="stage-fallback-card">
                    <img src={selected.images[0]} alt="" />
                    <div className="stage-fallback-copy">
                      <span>{selectedCategory?.label}</span>
                      <strong>{selected.title}</strong>
                      <em>{formatPrice(selected.priceCents)}</em>
                    </div>
                  </div>
                  <p>3D isn&rsquo;t available on this device, but the ring still works — flip through with the arrows.</p>
                </div>
              }
            >
              <div className="stage-canvas" aria-hidden="true">
                <ShowroomScene
                  items={items}
                  selectedIndex={safeIndex}
                  onSelect={selectIndex}
                  onOpen={(index) => {
                    const target = featured[index];
                    if (target) onOpenListing(target);
                  }}
                  reducedMotion={reducedMotion}
                  active={inView && !paused}
                />
              </div>
            </SceneErrorBoundary>
          )}

          {showRing && sceneFailed && (
            <div className="stage-fallback">
              <div className="stage-fallback-card">
                {selected.images[0] && <img src={selected.images[0]} alt="" />}
                <div className="stage-fallback-copy">
                  <span>{selectedCategory?.label}</span>
                  <strong>{selected.title}</strong>
                  <em>{formatPrice(selected.priceCents)}</em>
                </div>
              </div>
              <p>3D isn&rsquo;t available on this device, but the ring still works — flip through with the arrows.</p>
            </div>
          )}
        </div>

        {showRing && (
          <>
            <div className="stage-topbar">
              <div className="stage-badge">
                <span className="live-dot" aria-hidden="true" />
                <span className="stage-badge-label">{sceneFailed ? 'Showroom ring' : 'Live 3D ring'}</span>
                <span className="stage-badge-count">
                  {featured.length} of {listings.length} {listings.length === 1 ? 'find' : 'finds'}
                </span>
              </div>
              {!reducedMotion && featured.length > 1 && (
                <button
                  type="button"
                  className={`stage-autospin${autoSpin ? ' is-on' : ''}`}
                  aria-pressed={autoSpin}
                  onClick={() => setAutoSpin((value) => !value)}
                >
                  {autoSpin ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                  {autoSpin ? 'Pause spin' : 'Auto-spin'}
                </button>
              )}
            </div>

            <div className="stage-controls">
              <button
                type="button"
                className="stage-arrow"
                onClick={() => go(-1)}
                aria-label="Previous find"
                disabled={featured.length < 2}
              >
                <ChevronLeft size={20} aria-hidden="true" />
              </button>

              <div className="stage-meta" aria-live="polite">
                <span className="stage-meta-top">
                  <span className="stage-meta-dot" style={{ background: selectedAccent }} aria-hidden="true" />
                  {selectedCategory?.label} · {selectedCondition?.label}
                  <span className="stage-meta-index">
                    {String(safeIndex + 1).padStart(2, '0')} / {String(featured.length).padStart(2, '0')}
                  </span>
                </span>
                <span className="stage-meta-row">
                  <strong className="stage-meta-title">{selected.title}</strong>
                  <span className="stage-meta-price">{formatPrice(selected.priceCents)}</span>
                </span>
              </div>

              <div className="stage-controls-right">
                <button
                  type="button"
                  className="stage-arrow"
                  onClick={() => go(1)}
                  aria-label="Next find"
                  disabled={featured.length < 2}
                >
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn-primary stage-details-button"
                  onClick={() => onOpenListing(selected)}
                >
                  See details
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="stage-filters">
        <div className="chip-row" role="group" aria-label="Filter the showroom ring by category">
          <button
            type="button"
            className={`filter-chip${activeCategory === 'all' ? ' is-active' : ''}`}
            aria-pressed={activeCategory === 'all'}
            onClick={() => chooseCategory('all')}
          >
            All finds
            <span className="chip-count">{listings.length}</span>
          </button>
          {CATEGORIES.map((entry) => {
            const count = counts.get(entry.id) ?? 0;
            return (
              <button
                key={entry.id}
                type="button"
                className={`filter-chip${activeCategory === entry.id ? ' is-active' : ''}`}
                style={{ ['--chip-accent' as string]: entry.accent }}
                aria-pressed={activeCategory === entry.id}
                disabled={count === 0}
                onClick={() => chooseCategory(entry.id)}
              >
                <span className="chip-dot" aria-hidden="true" />
                {entry.label}
                <span className="chip-count">{count}</span>
              </button>
            );
          })}
        </div>
        <p className="stage-hint">Click a card on the ring to bring it forward.</p>
      </div>
    </section>
  );
}
