/**
 * In-browser replacement for the Express API + SQLite database, used by the
 * static GitHub Pages demo. Everything lives in `localStorage` under
 * `secondspin.demo.v1` and is private to one browser profile.
 *
 * The module is deliberately free of browser-only APIs (canvas, DOM) apart
 * from an injectable Storage so the market rules can be unit-tested in Node.
 */
import {
  getCategory,
  MEMENTOS,
  type CategoryId,
  type ConditionId,
  type MementoId,
} from '../../shared/catalog';
import { SEED_LISTINGS, SEED_USERS } from '../../shared/seed';
import type { AuthResponse, AuthUser, Listing, Order } from '../../shared/types';
import {
  validateLoginInput,
  validateOrderInput,
  validateRegisterInput,
} from '../../shared/validation';
import { ApiError } from './api-error';

export const DEMO_STATE_KEY = 'secondspin.demo.v1';
const STATE_VERSION = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createMemoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

export interface DemoMarketOptions {
  storage: StorageLike;
  /** Public base path used to resolve the bundled seed illustrations. */
  baseUrl?: string;
  now?: () => Date;
}

interface DemoUserRecord {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface DemoListingRecord {
  id: string;
  sellerId: number;
  title: string;
  description: string;
  priceCents: number;
  category: CategoryId;
  condition: ConditionId;
  location: string;
  status: 'active' | 'sold';
  memento: MementoId;
  createdAt: string;
  soldAt: string | null;
  manuallySold: boolean;
  images: string[];
}

interface DemoOrderItemRecord {
  listingId: string;
  sellerId: number;
  title: string;
  priceCents: number;
  image: string | null;
}

interface DemoOrderRecord {
  id: string;
  buyerId: number;
  totalCents: number;
  createdAt: string;
  items: DemoOrderItemRecord[];
}

interface DemoState {
  version: typeof STATE_VERSION;
  users: DemoUserRecord[];
  nextUserId: number;
  sessions: Record<string, number>;
  listings: DemoListingRecord[];
  orders: DemoOrderRecord[];
}

export interface DemoNewListing {
  title: string;
  description: string;
  priceCents: number;
  category: CategoryId;
  condition: ConditionId;
  location: string;
  images: string[];
}

export interface DemoMarket {
  register(input: { name: string; email: string; password: string }): Promise<AuthResponse>;
  login(input: { email: string; password: string }): Promise<AuthResponse>;
  logout(token: string | null): Promise<{ ok: boolean }>;
  me(token: string | null): Promise<{ user: AuthUser }>;
  assertSignedIn(token: string | null): Promise<AuthUser>;
  listListings(): Promise<{ listings: Listing[] }>;
  createListing(token: string | null, input: DemoNewListing): Promise<{ listing: Listing }>;
  updateListingStatus(token: string | null, id: string, status: unknown): Promise<{ listing: Listing }>;
  deleteListing(token: string | null, id: string): Promise<{ ok: boolean }>;
  createOrder(token: string | null, listingIds: unknown): Promise<{ order: Order }>;
  myListings(token: string | null): Promise<{ listings: Listing[] }>;
  myOrders(token: string | null): Promise<{ orders: Order[] }>;
  reset(): void;
}

// ---------------------------------------------------------------------------
// Small browser/Node-safe primitives
// ---------------------------------------------------------------------------

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function randomId(prefix: string, byteLength = 6): string {
  return `${prefix}_${randomHex(byteLength)}`;
}

type PasswordScheme = 'sha256' | 'fallback';

function availableScheme(): PasswordScheme {
  return globalThis.crypto?.subtle ? 'sha256' : 'fallback';
}

async function computeDigest(password: string, salt: string, scheme: PasswordScheme): Promise<string> {
  const input = `secondspin-demo:${salt}:${password}`;
  if (scheme === 'sha256' && globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  // Lightweight non-cryptographic fallback for insecure contexts (for example
  // plain http on a LAN address) where SubtleCrypto is unavailable. This is
  // demo data in the visitor's own browser — never use it for real accounts.
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let index = 0; index < input.length; index += 1) {
    const code = input.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex = (value: number) => (value >>> 0).toString(16).padStart(8, '0');
  return `${hex(h1)}${hex(h2)}${hex(h1 ^ h2)}${hex((h1 + h2) | 0)}`;
}

async function createPasswordHash(password: string): Promise<string> {
  const scheme = availableScheme();
  const salt = randomHex(8);
  return `${scheme}$${salt}$${await computeDigest(password, salt, scheme)}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, digest] = stored.split('$');
  if ((scheme !== 'sha256' && scheme !== 'fallback') || !salt || !digest) return false;
  return (await computeDigest(password, salt, scheme)) === digest;
}

function resolveAssetUrl(image: string, baseUrl: string): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${base}${image.replace(/^\//, '')}`;
}

function toMemento(value: string, category: CategoryId): MementoId {
  return (MEMENTOS as readonly string[]).includes(value) ? (value as MementoId) : getCategory(category).memento;
}

function publicAuthUser(user: DemoUserRecord): AuthUser {
  return { id: user.id, name: user.name, email: user.email };
}

function duplicateEmailError(): ApiError {
  return new ApiError(409, 'An account with that email already exists.', {
    email: 'That email is already registered. Try signing in instead.',
  });
}

// ---------------------------------------------------------------------------
// Market factory
// ---------------------------------------------------------------------------

export function createDemoMarket(options: DemoMarketOptions): DemoMarket {
  const storage = options.storage;
  const baseUrl = options.baseUrl ?? '/';
  const now = options.now ?? (() => new Date());
  let seedPromise: Promise<void> | null = null;

  function readState(): DemoState | null {
    let raw: string | null;
    try {
      raw = storage.getItem(DEMO_STATE_KEY);
    } catch {
      return null;
    }
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<DemoState> | null;
      if (
        !parsed ||
        parsed.version !== STATE_VERSION ||
        !Array.isArray(parsed.users) ||
        !Array.isArray(parsed.listings) ||
        !Array.isArray(parsed.orders) ||
        typeof parsed.nextUserId !== 'number' ||
        typeof parsed.sessions !== 'object' ||
        parsed.sessions === null
      ) {
        return null;
      }
      return parsed as DemoState;
    } catch {
      return null;
    }
  }

  function save(state: DemoState): void {
    try {
      storage.setItem(DEMO_STATE_KEY, JSON.stringify(state));
    } catch {
      throw new ApiError(
        507,
        'This browser’s storage is full, so the demo could not save that. Remove a listing or reset the demo data to free up space.',
      );
    }
  }

  function loadState(): DemoState {
    const state = readState();
    if (!state) {
      throw new ApiError(500, 'The demo market could not be opened. Reset the demo data and try again.');
    }
    return state;
  }

  async function buildSeedState(): Promise<DemoState> {
    const seedTime = now();
    const hour = 60 * 60 * 1000;
    const users: DemoUserRecord[] = [];
    const userIds = new Map<string, number>();

    for (const [index, seed] of SEED_USERS.entries()) {
      const id = index + 1;
      users.push({
        id,
        name: seed.name,
        email: seed.email,
        passwordHash: await createPasswordHash(seed.password),
        createdAt: new Date(seedTime.getTime() - (10 - index) * 24 * hour).toISOString(),
      });
      userIds.set(seed.email.toLowerCase(), id);
    }

    const listings: DemoListingRecord[] = SEED_LISTINGS.map((seed, index) => {
      const sellerId = userIds.get(seed.sellerEmail.toLowerCase());
      if (!sellerId) throw new Error(`Missing seed seller ${seed.sellerEmail}`);
      return {
        id: seed.id,
        sellerId,
        title: seed.title,
        description: seed.description,
        priceCents: seed.priceCents,
        category: seed.category,
        condition: seed.condition,
        location: seed.location,
        status: 'active',
        memento: seed.memento,
        createdAt: new Date(seedTime.getTime() - (index + 1) * 2 * hour).toISOString(),
        soldAt: null,
        manuallySold: false,
        images: [resolveAssetUrl(seed.image, baseUrl)],
      };
    });

    return {
      version: STATE_VERSION,
      users,
      nextUserId: users.length + 1,
      sessions: {},
      listings,
      orders: [],
    };
  }

  async function ensureSeeded(): Promise<void> {
    if (readState()) return;
    if (!seedPromise) {
      seedPromise = (async () => {
        // Another tab may have seeded while this one was hashing passwords.
        if (readState()) return;
        const seed = await buildSeedState();
        if (!readState()) save(seed);
      })().finally(() => {
        seedPromise = null;
      });
    }
    await seedPromise;
  }

  function requireUser(state: DemoState, token: string | null): DemoUserRecord {
    if (!token) throw new ApiError(401, 'Please sign in to continue.');
    const userId = state.sessions[token];
    const user = userId === undefined ? undefined : state.users.find((candidate) => candidate.id === userId);
    if (!user) throw new ApiError(401, 'Your session has expired. Please sign in again.');
    return user;
  }

  function sellerFor(state: DemoState, record: DemoListingRecord): DemoUserRecord {
    const seller = state.users.find((candidate) => candidate.id === record.sellerId);
    if (!seller) throw new Error(`Missing seller ${record.sellerId}`);
    return seller;
  }

  function orderBacked(state: DemoState, listingId: string): boolean {
    return state.orders.some((order) => order.items.some((item) => item.listingId === listingId));
  }

  function toListing(
    state: DemoState,
    record: DemoListingRecord,
    seller: DemoUserRecord,
    includeSoldViaOrder = false,
  ): Listing {
    const listing: Listing = {
      id: record.id,
      title: record.title,
      description: record.description,
      priceCents: record.priceCents,
      category: record.category,
      condition: record.condition,
      location: record.location,
      status: record.status,
      createdAt: record.createdAt,
      soldAt: record.soldAt,
      images: [...record.images],
      seller: { id: seller.id, name: seller.name },
      memento: toMemento(record.memento, record.category),
    };
    if (includeSoldViaOrder) {
      listing.soldViaOrder = record.status === 'sold' && orderBacked(state, record.id);
    }
    return listing;
  }

  function newestFirst(a: DemoListingRecord, b: DemoListingRecord): number {
    if (a.createdAt === b.createdAt) return 0;
    return a.createdAt < b.createdAt ? 1 : -1;
  }

  function toOrder(order: DemoOrderRecord): Order {
    return {
      id: order.id,
      totalCents: order.totalCents,
      createdAt: order.createdAt,
      items: order.items.map((item) => ({
        listingId: item.listingId,
        title: item.title,
        priceCents: item.priceCents,
        image: item.image,
      })),
    };
  }

  return {
    async register(input) {
      const parsed = validateRegisterInput({ name: input.name, email: input.email, password: input.password });
      if (!parsed.ok) throw new ApiError(422, 'Please fix the highlighted fields.', parsed.fields);
      const { name, email, password } = parsed.value;

      await ensureSeeded();
      const before = loadState();
      if (before.users.some((user) => user.email.toLowerCase() === email)) throw duplicateEmailError();

      const passwordHash = await createPasswordHash(password);

      // Re-read after hashing so concurrent tabs cannot overwrite each other.
      const state = loadState();
      if (state.users.some((user) => user.email.toLowerCase() === email)) throw duplicateEmailError();

      const user: DemoUserRecord = {
        id: state.nextUserId,
        name,
        email,
        passwordHash,
        createdAt: now().toISOString(),
      };
      state.nextUserId += 1;
      state.users.push(user);
      const token = randomHex(32);
      state.sessions[token] = user.id;
      save(state);
      return { token, user: publicAuthUser(user) };
    },

    async login(input) {
      const parsed = validateLoginInput({ email: input.email, password: input.password });
      if (!parsed.ok) throw new ApiError(422, 'Please fix the highlighted fields.', parsed.fields);
      const { email, password } = parsed.value;

      await ensureSeeded();
      const before = loadState();
      const candidate = before.users.find((user) => user.email.toLowerCase() === email);
      if (!candidate || !(await verifyPassword(password, candidate.passwordHash))) {
        throw new ApiError(401, 'Email or password is incorrect.');
      }

      const state = loadState();
      const user = state.users.find((candidateUser) => candidateUser.id === candidate.id);
      if (!user) throw new ApiError(401, 'Email or password is incorrect.');
      const token = randomHex(32);
      state.sessions[token] = user.id;
      save(state);
      return { token, user: publicAuthUser(user) };
    },

    async logout(token) {
      await ensureSeeded();
      const state = loadState();
      if (token && token in state.sessions) {
        delete state.sessions[token];
        save(state);
      }
      return { ok: true };
    },

    async me(token) {
      await ensureSeeded();
      const state = loadState();
      return { user: publicAuthUser(requireUser(state, token)) };
    },

    async assertSignedIn(token) {
      await ensureSeeded();
      const state = loadState();
      return publicAuthUser(requireUser(state, token));
    },

    async listListings() {
      await ensureSeeded();
      const state = loadState();
      const listings = state.listings
        .filter((record) => record.status === 'active')
        .sort(newestFirst)
        .map((record) => toListing(state, record, sellerFor(state, record)));
      return { listings };
    },

    async createListing(token, input) {
      await ensureSeeded();
      const state = loadState();
      const user = requireUser(state, token);
      const record: DemoListingRecord = {
        id: randomId('lst'),
        sellerId: user.id,
        title: input.title,
        description: input.description,
        priceCents: input.priceCents,
        category: input.category,
        condition: input.condition,
        location: input.location,
        status: 'active',
        memento: getCategory(input.category).memento,
        createdAt: now().toISOString(),
        soldAt: null,
        manuallySold: false,
        images: [...input.images],
      };
      // Newest listings go to the front, mirroring the server's rowid ordering.
      state.listings.unshift(record);
      save(state);
      return { listing: toListing(state, record, user) };
    },

    async updateListingStatus(token, id, status) {
      await ensureSeeded();
      const state = loadState();
      const user = requireUser(state, token);
      if (status !== 'active' && status !== 'sold') {
        throw new ApiError(422, 'Status must be either "active" or "sold".');
      }
      const record = state.listings.find((candidate) => candidate.id === id);
      if (!record) throw new ApiError(404, 'That listing could not be found.');
      if (record.sellerId !== user.id) throw new ApiError(403, 'You can only manage your own listings.');

      const backedByOrder = orderBacked(state, id);
      if (status === 'active') {
        if (backedByOrder) {
          throw new ApiError(409, 'This item was purchased through an order, so it needs to stay sold.');
        }
        if (record.status === 'sold' && !record.manuallySold) {
          throw new ApiError(409, 'That listing cannot change status right now.');
        }
        record.status = 'active';
        record.soldAt = null;
        record.manuallySold = false;
      } else {
        if (record.status === 'sold') throw new ApiError(409, 'That listing cannot change status right now.');
        record.status = 'sold';
        record.soldAt = now().toISOString();
        record.manuallySold = true;
      }

      save(state);
      const listing = toListing(state, record, user, true);
      listing.soldViaOrder = backedByOrder && status === 'sold';
      return { listing };
    },

    async deleteListing(token, id) {
      await ensureSeeded();
      const state = loadState();
      const user = requireUser(state, token);
      const record = state.listings.find((candidate) => candidate.id === id);
      if (!record) throw new ApiError(404, 'That listing could not be found.');
      if (record.sellerId !== user.id) throw new ApiError(403, 'You can only remove your own listings.');
      if (orderBacked(state, id)) {
        throw new ApiError(409, 'Listings that have been purchased are kept for order history and cannot be removed.');
      }
      state.listings = state.listings.filter((candidate) => candidate.id !== id);
      save(state);
      return { ok: true };
    },

    async createOrder(token, listingIds) {
      await ensureSeeded();
      const state = loadState();
      const user = requireUser(state, token);
      const parsed = validateOrderInput({ listingIds });
      if (!parsed.ok) throw new ApiError(422, 'Your bag looks empty.', parsed.fields);

      const rows = parsed.value.map((id) => state.listings.find((record) => record.id === id));
      if (rows.some((record) => !record || record.status !== 'active')) {
        throw new ApiError(409, 'One of these finds was just claimed. Refresh your bag and try again.');
      }
      const found = rows as DemoListingRecord[];
      if (found.some((record) => record.sellerId === user.id)) {
        throw new ApiError(400, 'You cannot buy your own listing. Remove it from your bag to continue.');
      }

      const createdAt = now().toISOString();
      const order: DemoOrderRecord = {
        id: randomId('ord'),
        buyerId: user.id,
        totalCents: found.reduce((sum, record) => sum + record.priceCents, 0),
        createdAt,
        items: found.map((record) => ({
          listingId: record.id,
          sellerId: record.sellerId,
          title: record.title,
          priceCents: record.priceCents,
          image: record.images[0] ?? null,
        })),
      };
      for (const record of found) {
        record.status = 'sold';
        record.soldAt = createdAt;
        record.manuallySold = false;
      }
      // Newest orders go to the front, mirroring the server's rowid ordering.
      state.orders.unshift(order);
      save(state);
      return { order: toOrder(order) };
    },

    async myListings(token) {
      await ensureSeeded();
      const state = loadState();
      const user = requireUser(state, token);
      const listings = state.listings
        .filter((record) => record.sellerId === user.id)
        .sort(newestFirst)
        .map((record) => toListing(state, record, user, true));
      return { listings };
    },

    async myOrders(token) {
      await ensureSeeded();
      const state = loadState();
      const user = requireUser(state, token);
      return { orders: state.orders.filter((order) => order.buyerId === user.id).map(toOrder) };
    },

    reset() {
      storage.removeItem(DEMO_STATE_KEY);
    },
  };
}
