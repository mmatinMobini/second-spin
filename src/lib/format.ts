import { getCategory, getCondition, type CategoryId, type ConditionId } from '../../shared/catalog';

const wholeDollar = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const withCents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(cents: number): string {
  const whole = cents % 100 === 0;
  return whole ? wholeDollar.format(cents / 100) : withCents.format(cents / 100);
}

/** Converts a user-entered dollar string ("24", "24.5", "24.50") to integer cents. */
export function priceToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/^\$/, '');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(cleaned)) return null;
  const [dollars, fraction = ''] = cleaned.split('.');
  const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return dateFormatter.format(date);
}

export function timeAgo(iso: string): string {
  const date = new Date(iso);
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return formatDate(iso);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const AVATAR_COLORS = ['#EB5E3B', '#2F49C9', '#2F8B87', '#9A5BC4', '#C9862B', '#6F8F6B'];

export function avatarColor(id: number): string {
  return AVATAR_COLORS[Math.abs(id) % AVATAR_COLORS.length];
}

export function categoryLabel(id: CategoryId): string {
  return getCategory(id).label;
}

export function categoryAccent(id: CategoryId): string {
  return getCategory(id).accent;
}

export function conditionLabel(id: ConditionId): string {
  return getCondition(id).label;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

/** Sanitizes a price field as the shopper types. */
export function sanitizePriceInput(value: string): string {
  const cleaned = value.replace(/[^\d.]/g, '');
  const [first, ...rest] = cleaned.split('.');
  const decimals = rest.join('').slice(0, 2);
  return rest.length > 0 ? `${first}.${decimals}` : first;
}
