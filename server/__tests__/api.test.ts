import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEMO_ACCOUNT } from '../../shared/catalog';
import type { AuthResponse, Listing, Order } from '../../shared/types';
import { createApp, type CreatedApp } from '../app';

/** A real 1×1 transparent PNG so the magic-byte check passes. */
const PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000100e221bc330000000049454e44ae426082',
  'hex',
);

let ctx: CreatedApp;
let tempRoot: string;
let uploadDir: string;

beforeEach(() => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'second-spin-test-'));
  uploadDir = path.join(tempRoot, 'uploads');
  ctx = createApp({ dbPath: ':memory:', uploadDir, serveStatic: false });
});

afterEach(() => {
  ctx.close();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

function auth(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

async function register(name: string, email: string, password = 'password123'): Promise<AuthResponse> {
  const res = await request(ctx.app).post('/api/auth/register').send({ name, email, password });
  expect(res.status).toBe(201);
  return res.body as AuthResponse;
}

async function loginAsDemo(): Promise<AuthResponse> {
  const res = await request(ctx.app).post('/api/auth/login').send(DEMO_ACCOUNT);
  expect(res.status).toBe(200);
  return res.body as AuthResponse;
}

function listingFields(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    title: 'Oak side table',
    description: 'A sturdy little oak side table with one drawer and a few honest scratches.',
    priceCents: '4500',
    category: 'furniture',
    condition: 'good',
    location: 'Portland, OR',
    ...overrides,
  };
}

interface UploadFile {
  buffer: Buffer;
  filename: string;
  contentType: string;
}

function postListing(
  token: string,
  fields: Record<string, string> = listingFields(),
  files: UploadFile[] = [{ buffer: PNG_BYTES, filename: 'table.png', contentType: 'image/png' }],
) {
  const req = request(ctx.app).post('/api/listings').set(auth(token));
  for (const [key, value] of Object.entries(fields)) req.field(key, value);
  for (const file of files) req.attach('images', file.buffer, { filename: file.filename, contentType: file.contentType });
  return req;
}

function uploadedNames(): string[] {
  return fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir) : [];
}

// ---------------------------------------------------------------------------
// Health & public catalogue
// ---------------------------------------------------------------------------

describe('health & public listings', () => {
  it('reports health and sets baseline security headers', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('serves the nine seeded finds newest-first without private fields', async () => {
    const res = await request(ctx.app).get('/api/listings');
    expect(res.status).toBe(200);
    const listings = res.body.listings as Listing[];
    expect(listings).toHaveLength(9);
    expect(listings[0].id).toBe('lst_seed_chair');
    expect(listings.every((listing) => listing.status === 'active')).toBe(true);
    expect(listings.every((listing) => listing.images.length === 1 && listing.images[0].startsWith('/seed/'))).toBe(true);
    expect(listings.every((listing) => listing.memento.length > 0)).toBe(true);
    expect(listings[0].seller).toEqual({ id: expect.any(Number), name: 'Nina Okafor' });
    expect(listings[0]).not.toHaveProperty('soldViaOrder');
    expect(JSON.stringify(listings)).not.toContain('@secondspin.app');
  });

  it('filters by category, searches text and sorts by price', async () => {
    const home = await request(ctx.app).get('/api/listings?category=home');
    expect(home.body.listings.map((item: Listing) => item.id).sort()).toEqual(['lst_seed_lamp', 'lst_seed_vase']);

    const suede = await request(ctx.app).get('/api/listings?q=suede');
    expect(suede.body.listings.map((item: Listing) => item.id).sort()).toEqual(['lst_seed_jacket', 'lst_seed_sneakers']);

    const cheap = await request(ctx.app).get('/api/listings?sort=price-asc&limit=3');
    expect(cheap.body.listings.map((item: Listing) => item.priceCents)).toEqual([3400, 4200, 5200]);

    const pricey = await request(ctx.app).get('/api/listings?sort=price-desc&limit=1');
    expect(pricey.body.listings[0].id).toBe('lst_seed_chair');

    const bad = await request(ctx.app).get('/api/listings?category=spaceships');
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe('Unknown category.');
  });

  it('returns a single listing and 404 for unknown ids', async () => {
    const found = await request(ctx.app).get('/api/listings/lst_seed_lamp');
    expect(found.status).toBe(200);
    expect(found.body.listing.title).toBe('Orange mushroom table lamp');

    const missing = await request(ctx.app).get('/api/listings/lst_nope');
    expect(missing.status).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

describe('auth', () => {
  it('validates registration fields', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(422);
    expect(res.body.fields).toMatchObject({
      name: expect.any(String),
      email: expect.any(String),
      password: expect.any(String),
    });
  });

  it('registers a seller, returns a token and recognises it', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: '  Robin Vale ', email: 'Robin@Example.com', password: 'longenough' });
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({ id: expect.any(Number), name: 'Robin Vale', email: 'robin@example.com' });
    expect(res.body.user).not.toHaveProperty('password');
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const me = await request(ctx.app).get('/api/auth/me').set(auth(res.body.token));
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('robin@example.com');
  });

  it('rejects duplicate emails regardless of case', async () => {
    await register('Robin Vale', 'robin@example.com');
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ name: 'Robin Again', email: 'ROBIN@example.com', password: 'longenough' });
    expect(res.status).toBe(409);
    expect(res.body.fields.email).toEqual(expect.any(String));
  });

  it('logs in, rejects bad credentials and logs out', async () => {
    const demo = await loginAsDemo();
    expect(demo.user.name).toBe('Maya Chen');

    const wrong = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: DEMO_ACCOUNT.email, password: 'wrong-password' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error).toBe('Email or password is incorrect.');

    const unknown = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever1' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error).toBe(wrong.body.error);

    const out = await request(ctx.app).post('/api/auth/logout').set(auth(demo.token));
    expect(out.status).toBe(200);
    const me = await request(ctx.app).get('/api/auth/me').set(auth(demo.token));
    expect(me.status).toBe(401);
  });

  it('requires a bearer token for private routes', async () => {
    expect((await request(ctx.app).get('/api/auth/me')).status).toBe(401);
    expect((await request(ctx.app).get('/api/me/listings')).status).toBe(401);
    expect((await request(ctx.app).get('/api/me/orders')).status).toBe(401);
    expect((await request(ctx.app).post('/api/orders').send({ listingIds: ['lst_seed_chair'] })).status).toBe(401);
    expect((await request(ctx.app).get('/api/auth/me').set(auth('not-a-real-token-at-all'))).status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// Selling
// ---------------------------------------------------------------------------

describe('creating & managing listings', () => {
  it('creates a listing with photos and puts it first on the market', async () => {
    const seller = await register('Robin Vale', 'robin@example.com');
    const res = await postListing(seller.token, listingFields({ title: '  Walnut record console  ' }), [
      { buffer: PNG_BYTES, filename: 'front.png', contentType: 'image/png' },
      { buffer: PNG_BYTES, filename: 'detail.png', contentType: 'image/png' },
    ]);
    expect(res.status).toBe(201);
    const listing = res.body.listing as Listing;
    expect(listing.title).toBe('Walnut record console');
    expect(listing.priceCents).toBe(4500);
    expect(listing.status).toBe('active');
    expect(listing.memento).toBe('chair');
    expect(listing.seller).toEqual({ id: seller.user.id, name: 'Robin Vale' });
    expect(listing.images).toHaveLength(2);
    expect(listing.images.every((url) => /^\/uploads\/[\w-]+\.png$/.test(url))).toBe(true);
    expect(uploadedNames()).toHaveLength(2);

    const served = await request(ctx.app).get(listing.images[0]);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toContain('image/png');

    const publicList = await request(ctx.app).get('/api/listings');
    expect(publicList.body.listings).toHaveLength(10);
    expect(publicList.body.listings[0].id).toBe(listing.id);

    const mine = await request(ctx.app).get('/api/me/listings').set(auth(seller.token));
    expect(mine.status).toBe(200);
    expect(mine.body.listings.map((item: Listing) => item.id)).toEqual([listing.id]);
    expect(mine.body.listings[0].soldViaOrder).toBe(false);
  });

  it('returns field errors and cleans up uploaded files when the form is invalid', async () => {
    const seller = await register('Robin Vale', 'robin@example.com');
    const res = await postListing(
      seller.token,
      listingFields({ title: 'No', description: 'too short', priceCents: '99', category: 'spaceships', location: 'X' }),
    );
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.fields).sort()).toEqual(['category', 'description', 'location', 'price', 'title']);
    expect(uploadedNames()).toHaveLength(0);

    const noImage = await postListing(seller.token, listingFields(), []);
    expect(noImage.status).toBe(422);
    expect(noImage.body.fields.images).toEqual(expect.any(String));

    const badPrice = await postListing(seller.token, listingFields({ priceCents: '45.50' }));
    expect(badPrice.status).toBe(422);
    expect(badPrice.body.fields.price).toEqual(expect.any(String));

    const tooPricey = await postListing(seller.token, listingFields({ priceCents: '5000001' }));
    expect(tooPricey.body.fields.price).toMatch(/maximum/i);
    expect(uploadedNames()).toHaveLength(0);
  });

  it('rejects files whose bytes do not match an allowed image type', async () => {
    const seller = await register('Robin Vale', 'robin@example.com');

    const disguised = await postListing(seller.token, listingFields(), [
      { buffer: Buffer.from('this is not an image'), filename: 'fake.png', contentType: 'image/png' },
    ]);
    expect(disguised.status).toBe(400);
    expect(uploadedNames()).toHaveLength(0);

    const wrongType = await postListing(seller.token, listingFields(), [
      { buffer: Buffer.from('hello'), filename: 'notes.txt', contentType: 'text/plain' },
    ]);
    expect(wrongType.status).toBe(400);
    expect(uploadedNames()).toHaveLength(0);
  });

  it('lets owners mark sold, relist and remove listings, but nobody else', async () => {
    const seller = await register('Robin Vale', 'robin@example.com');
    const other = await register('Sam Other', 'sam@example.com');
    const created = await postListing(seller.token);
    expect(created.status).toBe(201);
    const listing = created.body.listing as Listing;

    const sold = await request(ctx.app).patch(`/api/listings/${listing.id}`).set(auth(seller.token)).send({ status: 'sold' });
    expect(sold.status).toBe(200);
    expect(sold.body.listing.status).toBe('sold');
    expect(sold.body.listing.soldAt).toEqual(expect.any(String));
    expect(sold.body.listing.soldViaOrder).toBe(false);

    const publicAfterSold = await request(ctx.app).get('/api/listings');
    expect(publicAfterSold.body.listings.some((item: Listing) => item.id === listing.id)).toBe(false);

    const mine = await request(ctx.app).get('/api/me/listings').set(auth(seller.token));
    expect(mine.body.listings.find((item: Listing) => item.id === listing.id).status).toBe('sold');

    const forbidden = await request(ctx.app).patch(`/api/listings/${listing.id}`).set(auth(other.token)).send({ status: 'active' });
    expect(forbidden.status).toBe(403);

    const invalid = await request(ctx.app).patch(`/api/listings/${listing.id}`).set(auth(seller.token)).send({ status: 'gone' });
    expect(invalid.status).toBe(422);

    const relisted = await request(ctx.app).patch(`/api/listings/${listing.id}`).set(auth(seller.token)).send({ status: 'active' });
    expect(relisted.status).toBe(200);
    expect(relisted.body.listing.status).toBe('active');
    expect(relisted.body.listing.soldAt).toBeNull();

    const publicAfterRelist = await request(ctx.app).get('/api/listings');
    expect(publicAfterRelist.body.listings[0].id).toBe(listing.id);

    const notOwnerDelete = await request(ctx.app).delete(`/api/listings/${listing.id}`).set(auth(other.token));
    expect(notOwnerDelete.status).toBe(403);

    const removed = await request(ctx.app).delete(`/api/listings/${listing.id}`).set(auth(seller.token));
    expect(removed.status).toBe(200);
    expect(uploadedNames()).toHaveLength(0);
    expect((await request(ctx.app).delete(`/api/listings/${listing.id}`).set(auth(seller.token))).status).toBe(404);
    expect((await request(ctx.app).patch('/api/listings/lst_nope').set(auth(seller.token)).send({ status: 'sold' })).status).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// Orders & purchases
// ---------------------------------------------------------------------------

describe('demo orders', () => {
  it('checks out several finds, marks them sold and records both sides', async () => {
    const buyer = await register('Casey Buyer', 'casey@example.com');
    const res = await request(ctx.app)
      .post('/api/orders')
      .set(auth(buyer.token))
      .send({ listingIds: ['lst_seed_chair', 'lst_seed_camera'] });
    expect(res.status).toBe(201);
    const order = res.body.order as Order;
    expect(order.id).toMatch(/^ord_/);
    expect(order.totalCents).toBe(24000 + 13500);
    expect(order.items.map((item) => item.listingId)).toEqual(['lst_seed_chair', 'lst_seed_camera']);
    expect(order.items[0]).toMatchObject({
      title: 'Walnut & mustard bouclé lounge chair',
      priceCents: 24000,
      image: '/seed/chair.svg',
    });

    const publicList = await request(ctx.app).get('/api/listings');
    expect(publicList.body.listings).toHaveLength(7);
    const ids = publicList.body.listings.map((item: Listing) => item.id);
    expect(ids).not.toContain('lst_seed_chair');
    expect(ids).not.toContain('lst_seed_camera');

    const mine = await request(ctx.app).get('/api/me/orders').set(auth(buyer.token));
    expect(mine.body.orders).toHaveLength(1);
    expect(mine.body.orders[0].id).toBe(order.id);

    // The seller keeps both finds in their stall, flagged as sold through an order.
    const nina = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'nina@secondspin.app', password: 'nina-secondspin-2026' });
    const stall = await request(ctx.app).get('/api/me/listings').set(auth(nina.body.token));
    const chair = stall.body.listings.find((item: Listing) => item.id === 'lst_seed_chair') as Listing;
    expect(chair.status).toBe('sold');
    expect(chair.soldViaOrder).toBe(true);
    const vase = stall.body.listings.find((item: Listing) => item.id === 'lst_seed_vase') as Listing;
    expect(vase.status).toBe('active');
    expect(vase.soldViaOrder).toBe(false);

    // Order-backed listings are locked: no relisting or deleting.
    const relist = await request(ctx.app)
      .patch('/api/listings/lst_seed_chair')
      .set(auth(nina.body.token))
      .send({ status: 'active' });
    expect(relist.status).toBe(409);
    const remove = await request(ctx.app).delete('/api/listings/lst_seed_chair').set(auth(nina.body.token));
    expect(remove.status).toBe(409);
  });

  it('rejects empty, own, missing and already-sold orders', async () => {
    const empty = await request(ctx.app).post('/api/orders').set(auth((await loginAsDemo()).token)).send({ listingIds: [] });
    expect(empty.status).toBe(422);

    const seller = await register('Robin Vale', 'robin@example.com');
    const created = await postListing(seller.token);
    const ownListingId = created.body.listing.id as string;

    const own = await request(ctx.app).post('/api/orders').set(auth(seller.token)).send({ listingIds: [ownListingId] });
    expect(own.status).toBe(400);

    const mixed = await request(ctx.app)
      .post('/api/orders')
      .set(auth(seller.token))
      .send({ listingIds: ['lst_seed_lamp', ownListingId] });
    expect(mixed.status).toBe(400);
    // Nothing should have been sold by the rejected mixed order.
    const lamp = await request(ctx.app).get('/api/listings/lst_seed_lamp');
    expect(lamp.body.listing.status).toBe('active');

    const buyer = await register('Casey Buyer', 'casey@example.com');
    const missing = await request(ctx.app)
      .post('/api/orders')
      .set(auth(buyer.token))
      .send({ listingIds: ['lst_seed_lamp', 'lst_missing'] });
    expect(missing.status).toBe(409);

    const first = await request(ctx.app).post('/api/orders').set(auth(buyer.token)).send({ listingIds: [ownListingId] });
    expect(first.status).toBe(201);

    const second = await request(ctx.app).post('/api/orders').set(auth(buyer.token)).send({ listingIds: [ownListingId] });
    expect(second.status).toBe(409);
    expect(second.body.error).toMatch(/just claimed/i);

    // The upload-backed listing now carries soldViaOrder for its seller too.
    const stall = await request(ctx.app).get('/api/me/listings').set(auth(seller.token));
    expect(stall.body.listings[0]).toMatchObject({ id: ownListingId, status: 'sold', soldViaOrder: true });
    expect((await request(ctx.app).delete(`/api/listings/${ownListingId}`).set(auth(seller.token))).status).toBe(409);
    expect(uploadedNames()).toHaveLength(1);
  });

  it('returns 404 JSON for unknown API routes', async () => {
    const res = await request(ctx.app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found.' });
  });
});
