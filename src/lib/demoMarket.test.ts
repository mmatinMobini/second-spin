import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNT, getCategory } from '../../shared/catalog';
import { SEED_LISTINGS } from '../../shared/seed';
import { ApiError } from './api-error';
import { createDemoMarket, createMemoryStorage, DEMO_STATE_KEY, type DemoMarket } from './demoMarket';

const BASE_URL = '/second-spin/';
const PASSWORD = 'spin-the-ring-2026';

function makeMarket() {
  const storage = createMemoryStorage();
  const market = createDemoMarket({
    storage,
    baseUrl: BASE_URL,
    now: () => new Date('2026-12-27T12:00:00.000Z'),
  });
  return { storage, market };
}

async function captureError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('Expected the call to fail, but it resolved.');
}

function newListing(overrides: Partial<Parameters<DemoMarket['createListing']>[1]> = {}) {
  return {
    title: 'Teal portable record player',
    description: 'Portable suitcase record player in deep teal. The belt was replaced last month and it sounds warm.',
    priceCents: 6450,
    category: 'music' as const,
    condition: 'well-loved' as const,
    location: 'Austin, TX',
    images: ['data:image/jpeg;base64,AAAA'],
    ...overrides,
  };
}

async function registerUser(market: DemoMarket, name: string, email: string) {
  return market.register({ name, email, password: PASSWORD });
}

describe('demo market seeding & auth', () => {
  it('seeds nine active finds, base-path images and the demo account', async () => {
    const { storage, market } = makeMarket();
    const { listings } = await market.listListings();

    expect(listings).toHaveLength(SEED_LISTINGS.length);
    expect(listings.map((listing) => listing.id)).toEqual(SEED_LISTINGS.map((seed) => seed.id));
    expect(listings.every((listing) => listing.images.length === 1)).toBe(true);
    expect(listings.every((listing) => listing.images[0]?.startsWith(`${BASE_URL}seed/`))).toBe(true);
    expect(listings[0].images).toEqual([`${BASE_URL}seed/chair.svg`]);
    expect(listings.every((listing) => !('soldViaOrder' in listing))).toBe(true);
    expect(storage.getItem(DEMO_STATE_KEY)).toContain('lst_seed_chair');

    const auth = await market.login({ email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password });
    expect(auth.user).toEqual({ id: 1, name: 'Maya Chen', email: DEMO_ACCOUNT.email });
    expect(auth.token).toMatch(/^[0-9a-f]{64}$/);
    expect((await market.me(auth.token)).user.name).toBe('Maya Chen');
  });

  it('rejects bad credentials, expired sessions and invalid sign-ups', async () => {
    const { market } = makeMarket();

    const wrongPassword = await captureError(market.login({ email: DEMO_ACCOUNT.email, password: 'nope-nope' }));
    expect(wrongPassword).toMatchObject({ status: 401, message: 'Email or password is incorrect.' });

    const unknownEmail = await captureError(market.login({ email: 'ghost@example.com', password: 'whatever-123' }));
    expect(unknownEmail.status).toBe(401);

    const invalidSignup = await captureError(market.register({ name: 'A', email: 'not-an-email', password: 'short' }));
    expect(invalidSignup.status).toBe(422);
    expect(Object.keys(invalidSignup.fields ?? {}).sort()).toEqual(['email', 'name', 'password']);

    expect((await captureError(market.me(null))).message).toBe('Please sign in to continue.');
    expect((await captureError(market.me('stale-token'))).message).toBe('Your session has expired. Please sign in again.');
    expect((await captureError(market.myListings('stale-token'))).status).toBe(401);
  });

  it('registers, signs in case-insensitively, rejects duplicates and signs out', async () => {
    const { market } = makeMarket();
    const auth = await registerUser(market, 'Robin Vale', 'Robin@Example.com');
    expect(auth.user).toEqual({ id: 5, name: 'Robin Vale', email: 'robin@example.com' });

    const duplicate = await captureError(registerUser(market, 'Other Robin', 'ROBIN@example.com'));
    expect(duplicate).toMatchObject({ status: 409 });
    expect(duplicate.fields?.email).toContain('already registered');

    const signedIn = await market.login({ email: 'ROBIN@example.com', password: PASSWORD });
    expect(signedIn.user.name).toBe('Robin Vale');

    await market.logout(auth.token);
    expect((await captureError(market.me(auth.token))).status).toBe(401);
    // The other session stays valid.
    expect((await market.me(signedIn.token)).user.email).toBe('robin@example.com');
  });
});

describe('demo market listings', () => {
  it('creates a listing at the front of the ring and persists it for reloads', async () => {
    const { storage, market } = makeMarket();
    const seller = await registerUser(market, 'Robin Vale', 'robin@example.com');

    const { listing } = await market.createListing(seller.token, newListing());
    expect(listing.id).toMatch(/^lst_[0-9a-f]{12}$/);
    expect(listing).toMatchObject({
      title: 'Teal portable record player',
      priceCents: 6450,
      category: 'music',
      condition: 'well-loved',
      status: 'active',
      soldAt: null,
      memento: getCategory('music').memento,
      seller: { id: seller.user.id, name: 'Robin Vale' },
    });
    expect(listing).not.toHaveProperty('soldViaOrder');

    const { listings } = await market.listListings();
    expect(listings).toHaveLength(10);
    expect(listings[0].id).toBe(listing.id);
    // Seed images stay rooted at the demo base path after a reload.
    expect(listings.at(-1)?.images[0]).toBe(`${BASE_URL}seed/comics.svg`);

    // A brand-new market instance (like a page reload) reads the same storage.
    const reloaded = createDemoMarket({ storage, baseUrl: BASE_URL });
    expect((await reloaded.me(seller.token)).user.name).toBe('Robin Vale');
    expect((await reloaded.listListings()).listings[0].images[0]).toBe('data:image/jpeg;base64,AAAA');
  });

  it('enforces ownership, status transitions and removal rules', async () => {
    const { market } = makeMarket();
    const seller = await registerUser(market, 'Robin Vale', 'robin@example.com');
    const other = await registerUser(market, 'Sam Buyer', 'sam@example.com');
    const { listing } = await market.createListing(seller.token, newListing());

    expect((await captureError(market.updateListingStatus(other.token, listing.id, 'sold'))).status).toBe(403);
    expect((await captureError(market.deleteListing(other.token, listing.id))).message).toBe(
      'You can only remove your own listings.',
    );
    expect((await captureError(market.updateListingStatus(seller.token, listing.id, 'gone'))).status).toBe(422);
    expect((await captureError(market.updateListingStatus(seller.token, 'lst_missing', 'sold'))).status).toBe(404);

    const sold = await market.updateListingStatus(seller.token, listing.id, 'sold');
    expect(sold.listing).toMatchObject({ status: 'sold', soldViaOrder: false });
    expect(sold.listing.soldAt).toBe('2026-12-27T12:00:00.000Z');
    expect((await market.listListings()).listings.some((item) => item.id === listing.id)).toBe(false);

    const mine = await market.myListings(seller.token);
    expect(mine.listings[0]).toMatchObject({ id: listing.id, status: 'sold', soldViaOrder: false });

    // Selling an already sold listing is rejected; relisting brings it back.
    expect((await captureError(market.updateListingStatus(seller.token, listing.id, 'sold'))).status).toBe(409);
    const relisted = await market.updateListingStatus(seller.token, listing.id, 'active');
    expect(relisted.listing).toMatchObject({ status: 'active', soldAt: null, soldViaOrder: false });
    expect((await market.listListings()).listings[0].id).toBe(listing.id);

    await market.deleteListing(seller.token, listing.id);
    expect((await market.listListings()).listings).toHaveLength(SEED_LISTINGS.length);
    expect((await market.myListings(seller.token)).listings).toHaveLength(0);
  });
});

describe('demo market orders', () => {
  it('checks out active finds, records the order and locks order-backed sales', async () => {
    const { market } = makeMarket();
    const seller = await registerUser(market, 'Robin Vale', 'robin@example.com');
    const buyer = await registerUser(market, 'Sam Buyer', 'sam@example.com');
    const { listing } = await market.createListing(seller.token, newListing());

    // Buying your own listing is refused, and the bag must not be empty.
    const own = await captureError(market.createOrder(seller.token, [listing.id]));
    expect(own).toMatchObject({ status: 400, message: 'You cannot buy your own listing. Remove it from your bag to continue.' });
    expect((await captureError(market.createOrder(buyer.token, []))).status).toBe(422);

    // Checkout marks items sold and keeps them in the requested order.
    const { order } = await market.createOrder(buyer.token, [listing.id, 'lst_seed_chair']);
    expect(order.id).toMatch(/^ord_[0-9a-f]{12}$/);
    expect(order.totalCents).toBe(6450 + 24000);
    expect(order.items.map((item) => item.listingId)).toEqual([listing.id, 'lst_seed_chair']);
    expect(order.items[0]).toMatchObject({ title: 'Teal portable record player', priceCents: 6450, image: 'data:image/jpeg;base64,AAAA' });
    expect(order.items[1]).toMatchObject({ title: 'Walnut & mustard bouclé lounge chair', image: `${BASE_URL}seed/chair.svg` });

    // Sold items disappear from the market and cannot be claimed twice.
    const active = (await market.listListings()).listings.map((item) => item.id);
    expect(active).not.toContain(listing.id);
    expect(active).not.toContain('lst_seed_chair');
    expect((await captureError(market.createOrder(buyer.token, [listing.id]))).status).toBe(409);
    expect((await captureError(market.createOrder(buyer.token, ['lst_missing']))).status).toBe(409);

    // The buyer sees the purchase; the seller sees an order-backed sale.
    expect((await market.myOrders(buyer.token)).orders).toEqual([order]);
    expect((await market.myOrders(seller.token)).orders).toEqual([]);
    const sellerRow = (await market.myListings(seller.token)).listings[0];
    expect(sellerRow).toMatchObject({ id: listing.id, status: 'sold', soldViaOrder: true });

    // Order-backed listings stay sold and cannot be removed.
    const relist = await captureError(market.updateListingStatus(seller.token, listing.id, 'active'));
    expect(relist).toMatchObject({ status: 409, message: 'This item was purchased through an order, so it needs to stay sold.' });
    const remove = await captureError(market.deleteListing(seller.token, listing.id));
    expect(remove).toMatchObject({
      status: 409,
      message: 'Listings that have been purchased are kept for order history and cannot be removed.',
    });
  });

  it('refuses orders that include a mix of available and unavailable finds', async () => {
    const { market } = makeMarket();
    const buyer = await registerUser(market, 'Sam Buyer', 'sam@example.com');
    const first = await market.createOrder(buyer.token, ['lst_seed_lamp']);
    expect(first.order.items).toHaveLength(1);
    const second = await captureError(market.createOrder(buyer.token, ['lst_seed_chair', 'lst_seed_lamp']));
    expect(second).toMatchObject({ status: 409 });
    // Neither item was touched by the failed order.
    expect((await market.listListings()).listings.some((item) => item.id === 'lst_seed_chair')).toBe(true);
    expect((await market.myOrders(buyer.token)).orders).toHaveLength(1);
  });
});

describe('demo market reset', () => {
  it('wipes accounts, listings, orders and sessions, then re-seeds on next use', async () => {
    const { storage, market } = makeMarket();
    const seller = await registerUser(market, 'Robin Vale', 'robin@example.com');
    await market.createListing(seller.token, newListing());
    await market.createOrder(seller.token, ['lst_seed_camera']);

    market.reset();
    expect(storage.getItem(DEMO_STATE_KEY)).toBeNull();
    expect((await captureError(market.me(seller.token))).status).toBe(401);

    const { listings } = await market.listListings();
    expect(listings).toHaveLength(SEED_LISTINGS.length);
    expect(listings.some((item) => item.id === 'lst_seed_camera')).toBe(true);
    await expect(market.login({ email: 'robin@example.com', password: PASSWORD })).rejects.toMatchObject({ status: 401 });
    await expect(market.login(DEMO_ACCOUNT)).resolves.toMatchObject({ user: { name: 'Maya Chen' } });
  });
});
