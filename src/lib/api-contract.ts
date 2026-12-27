import type { AuthResponse, AuthUser, Listing, Order } from '../../shared/types';

/**
 * The calls the app makes to its backend. `api.ts` satisfies this with fetch
 * calls to the Express server; `demoApi.ts` satisfies it entirely in the
 * browser for the static GitHub Pages demo.
 */
export interface ApiClient {
  login(email: string, password: string): Promise<AuthResponse>;
  register(name: string, email: string, password: string): Promise<AuthResponse>;
  logout(): Promise<{ ok: boolean }>;
  me(): Promise<{ user: AuthUser }>;
  listListings(): Promise<{ listings: Listing[] }>;
  createListing(formData: FormData): Promise<{ listing: Listing }>;
  updateListingStatus(id: string, status: 'active' | 'sold'): Promise<{ listing: Listing }>;
  deleteListing(id: string): Promise<{ ok: boolean }>;
  createOrder(listingIds: string[]): Promise<{ order: Order }>;
  myListings(): Promise<{ listings: Listing[] }>;
  myOrders(): Promise<{ orders: Order[] }>;
}
