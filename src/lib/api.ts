import type { AuthResponse, AuthUser, Listing, Order } from '../../shared/types';
import { ApiError } from './api-error';
import type { ApiClient } from './api-contract';
import { createDemoApi } from './demoApi';
import { getStoredToken } from './token';

export { ApiError } from './api-error';
export { getStoredToken, setStoredToken, TOKEN_STORAGE_KEY } from './token';

/**
 * True for `vite --mode demo` / `npm run build:demo`: the GitHub Pages build
 * that runs entirely in the visitor's browser with no API server.
 */
export const IS_DEMO_MODE = import.meta.env.MODE === 'demo';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  const token = getStoredToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(path, { method: options.method ?? 'GET', headers, body });
  } catch {
    throw new ApiError(0, 'We could not reach the market. Check your connection and try again.');
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const record = (payload ?? {}) as { error?: unknown; fields?: Record<string, string> };
    const message = typeof record.error === 'string' ? record.error : `Request failed (${response.status}).`;
    throw new ApiError(response.status, message, record.fields);
  }

  return payload as T;
}

const liveApi: ApiClient = {
  login(email: string, password: string) {
    return request<AuthResponse>('/api/auth/login', { method: 'POST', body: { email, password } });
  },
  register(name: string, email: string, password: string) {
    return request<AuthResponse>('/api/auth/register', { method: 'POST', body: { name, email, password } });
  },
  logout() {
    return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },
  me() {
    return request<{ user: AuthUser }>('/api/auth/me');
  },
  listListings() {
    return request<{ listings: Listing[] }>('/api/listings');
  },
  createListing(formData: FormData) {
    return request<{ listing: Listing }>('/api/listings', { method: 'POST', body: formData });
  },
  updateListingStatus(id: string, status: 'active' | 'sold') {
    return request<{ listing: Listing }>(`/api/listings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { status },
    });
  },
  deleteListing(id: string) {
    return request<{ ok: boolean }>(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  createOrder(listingIds: string[]) {
    return request<{ order: Order }>('/api/orders', { method: 'POST', body: { listingIds } });
  },
  myListings() {
    return request<{ listings: Listing[] }>('/api/me/listings');
  },
  myOrders() {
    return request<{ orders: Order[] }>('/api/me/orders');
  },
};

const demoApi = IS_DEMO_MODE ? createDemoApi() : null;

/** The app's backend: browser-only in demo mode, Express + SQLite otherwise. */
export const api: ApiClient = demoApi ?? liveApi;

/** Wipes the browser-only demo market. No-op in the full-stack build. */
export function resetDemoData(): void {
  demoApi?.reset();
}
