import type { CategoryId, ConditionId, MementoId } from './catalog';

export type ListingStatus = 'active' | 'sold';

export interface PublicUser {
  id: number;
  name: string;
}

export interface AuthUser extends PublicUser {
  email: string;
}

export interface Listing {
  id: string;
  title: string;
  description: string;
  priceCents: number;
  category: CategoryId;
  condition: ConditionId;
  location: string;
  status: ListingStatus;
  createdAt: string;
  soldAt: string | null;
  images: string[];
  seller: PublicUser;
  memento: MementoId;
  /** Present on the seller's own listings. */
  soldViaOrder?: boolean;
}

export interface OrderItem {
  listingId: string;
  title: string;
  priceCents: number;
  image: string | null;
}

export interface Order {
  id: string;
  totalCents: number;
  createdAt: string;
  items: OrderItem[];
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface ApiErrorBody {
  error: string;
  fields?: Record<string, string>;
}
