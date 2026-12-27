import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  RotateCw,
  Search,
  SearchX,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  CONDITIONS,
  SORT_OPTIONS,
  getCategory,
  getCondition,
  type CategoryId,
  type ConditionId,
  type SortOption,
} from '../../shared/catalog';
import type { Listing } from '../../shared/types';
import { ListingCard, ListingGridSkeleton } from '../components/ListingCard';
import type { LoadStatus, View } from '../types';

interface BrowseViewProps {
  listings: Listing[];
  status: LoadStatus;
  error: string | null;
  onRetry: () => void;
  onOpenListing: (listing: Listing) => void;
  onNavigate: (view: View) => void;
  initialCategory: CategoryId | 'all';
}

/**
 * The app remounts this view (via key) whenever a category link from the
 * showroom or footer is followed, so initialCategory seeds every filter.
 */
export function BrowseView({
  listings,
  status,
  error,
  onRetry,
  onOpenListing,
  onNavigate,
  initialCategory,
}: BrowseViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryId | 'all'>(initialCategory);
  const [condition, setCondition] = useState<ConditionId | 'all'>('all');
  const [sort, setSort] = useState<SortOption>('newest');

  const counts = useMemo(() => {
    const map = new Map<CategoryId, number>();
    for (const listing of listings) map.set(listing.category, (map.get(listing.category) ?? 0) + 1);
    return map;
  }, [listings]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const terms = needle.split(/\s+/).filter(Boolean);
    const result = listings.filter((listing) => {
      if (category !== 'all' && listing.category !== category) return false;
      if (condition !== 'all' && listing.condition !== condition) return false;
      if (terms.length === 0) return true;
      const haystack = [
        listing.title,
        listing.description,
        listing.location,
        listing.seller.name,
        getCategory(listing.category).label,
        getCondition(listing.condition).label,
      ]
        .join(' ')
        .toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });

    return result.sort((a, b) => {
      if (sort === 'price-asc') return a.priceCents - b.priceCents || b.createdAt.localeCompare(a.createdAt);
      if (sort === 'price-desc') return b.priceCents - a.priceCents || b.createdAt.localeCompare(a.createdAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [listings, category, condition, query, sort]);

  const filtersActive = query.trim() !== '' || category !== 'all' || condition !== 'all' || sort !== 'newest';

  const clearFilters = () => {
    setQuery('');
    setCategory('all');
    setCondition('all');
    setSort('newest');
  };

  const summary =
    status === 'ready'
      ? listings.length === 0
        ? 'No finds on the stalls yet'
        : `Showing ${filtered.length} of ${listings.length} ${listings.length === 1 ? 'find' : 'finds'}`
      : status === 'loading'
        ? 'Opening the stalls…'
        : 'The stalls could not be loaded';

  return (
    <>
      <section className="page-head">
        <div className="container">
          <p className="eyebrow">The full stalls</p>
          <h1 className="page-title">Browse every find</h1>
          <p className="page-lead">
            Rummage through every pre-loved piece on the market — search by name, narrow it down by category and
            condition, or sort your way to a bargain.
          </p>
        </div>
      </section>

      <section className="section browse-section" aria-label="Browse listings">
        <div className="container">
          <div className="filter-panel">
            <div className="filter-row">
              <div className="field filter-search">
                <label className="field-label" htmlFor="browse-search">
                  Search finds
                </label>
                <div className="input-wrap">
                  <Search size={17} aria-hidden="true" />
                  <input
                    id="browse-search"
                    type="search"
                    placeholder="Try “lamp”, “suede” or “Portland”"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    autoComplete="off"
                  />
                  {query !== '' && (
                    <button
                      type="button"
                      className="input-action"
                      onClick={() => setQuery('')}
                      aria-label="Clear search"
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div className="field filter-select">
                <label className="field-label" htmlFor="browse-condition">
                  Condition
                </label>
                <div className="select-wrap">
                  <select
                    id="browse-condition"
                    value={condition}
                    onChange={(event) => setCondition(event.target.value as ConditionId | 'all')}
                  >
                    <option value="all">Any condition</option>
                    {CONDITIONS.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} aria-hidden="true" />
                </div>
              </div>

              <div className="field filter-select">
                <label className="field-label" htmlFor="browse-sort">
                  Sort by
                </label>
                <div className="select-wrap">
                  <select
                    id="browse-sort"
                    value={sort}
                    onChange={(event) => setSort(event.target.value as SortOption)}
                  >
                    {SORT_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} aria-hidden="true" />
                </div>
              </div>
            </div>

            <div className="chip-row browse-chips" role="group" aria-label="Filter by category">
              <button
                type="button"
                className={`filter-chip${category === 'all' ? ' is-active' : ''}`}
                aria-pressed={category === 'all'}
                onClick={() => setCategory('all')}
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
                    className={`filter-chip${category === entry.id ? ' is-active' : ''}`}
                    style={{ ['--chip-accent' as string]: entry.accent }}
                    aria-pressed={category === entry.id}
                    disabled={count === 0 && category !== entry.id}
                    onClick={() => setCategory(entry.id)}
                  >
                    <span className="chip-dot" aria-hidden="true" />
                    {entry.label}
                    <span className="chip-count">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="results-bar">
              <p role="status" aria-live="polite">
                {summary}
              </p>
              {filtersActive && status === 'ready' && (
                <button type="button" className="link-button" onClick={clearFilters}>
                  <RotateCw size={14} aria-hidden="true" />
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {status === 'loading' && <ListingGridSkeleton count={6} />}

          {status === 'error' && (
            <div className="panel panel-error" role="alert">
              <span className="panel-icon" aria-hidden="true">
                <AlertCircle size={24} />
              </span>
              <h2>The stalls didn&rsquo;t load</h2>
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
              <h2>Nothing on the stalls yet</h2>
              <p>Every market starts with a first find. Yours could be the one that gets the ring spinning.</p>
              <button type="button" className="btn btn-primary" onClick={() => onNavigate('sell')}>
                List the first find
              </button>
            </div>
          )}

          {status === 'ready' && listings.length > 0 && filtered.length === 0 && (
            <div className="panel panel-empty">
              <span className="panel-icon" aria-hidden="true">
                <SearchX size={24} />
              </span>
              <h2>No finds match that mix</h2>
              <p>Try a broader search, a different category or any condition — good things hide in the oddest corners.</p>
              <button type="button" className="btn btn-primary" onClick={clearFilters}>
                <RotateCw size={16} aria-hidden="true" />
                Clear filters
              </button>
            </div>
          )}

          {status === 'ready' && filtered.length > 0 && (
            <div className="listing-grid">
              {filtered.map((listing) => (
                <ListingCard key={listing.id} listing={listing} onOpen={onOpenListing} />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
