import type { DatabaseSync } from 'node:sqlite';
import {
  getCategory,
  MEMENTOS,
  type CategoryId,
  type ConditionId,
  type MementoId,
  type SortOption,
} from '../shared/catalog';
import type { AuthUser, Listing, Order, OrderItem, PublicUser } from '../shared/types';
import { hashToken, randomId } from './security';

type SqlRow = Record<string, unknown>;

interface ListingRow {
  id: string;
  title: string;
  description: string;
  price_cents: number;
  category: CategoryId;
  condition: ConditionId;
  location: string;
  status: 'active' | 'sold';
  memento: string;
  created_at: string;
  sold_at: string | null;
  seller_id: number;
  seller_name: string;
}

const LISTING_SELECT = `
  SELECT l.id, l.title, l.description, l.price_cents, l.category, l.condition, l.location,
         l.status, l.memento, l.created_at, l.sold_at, u.id AS seller_id, u.name AS seller_name
  FROM listings l
  JOIN users u ON u.id = l.seller_id
`;

export class DuplicateEmailError extends Error {
  constructor() {
    super('An account with that email already exists.');
    this.name = 'DuplicateEmailError';
  }
}

function asListingRow(row: SqlRow): ListingRow {
  return row as unknown as ListingRow;
}

function toMemento(value: string, category: CategoryId): MementoId {
  return (MEMENTOS as readonly string[]).includes(value) ? (value as MementoId) : getCategory(category).memento;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function withTransaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function attachImagesAndExtras(db: DatabaseSync, rows: ListingRow[], includeSoldViaOrder = false): Listing[] {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const placeholders = ids.map(() => '?').join(', ');

  const imageRows = db
    .prepare(`SELECT listing_id, url FROM listing_images WHERE listing_id IN (${placeholders}) ORDER BY sort_order ASC, id ASC`)
    .all(...ids) as unknown as { listing_id: string; url: string }[];
  const imagesByListing = new Map<string, string[]>();
  for (const row of imageRows) {
    const list = imagesByListing.get(row.listing_id) ?? [];
    list.push(row.url);
    imagesByListing.set(row.listing_id, list);
  }

  const soldViaOrder = new Set<string>();
  if (includeSoldViaOrder) {
    const orderRows = db
      .prepare(`SELECT DISTINCT listing_id FROM order_items WHERE listing_id IN (${placeholders})`)
      .all(...ids) as unknown as { listing_id: string }[];
    for (const row of orderRows) soldViaOrder.add(row.listing_id);
  }

  return rows.map((row) => {
    const listing: Listing = {
      id: row.id,
      title: row.title,
      description: row.description,
      priceCents: row.price_cents,
      category: row.category,
      condition: row.condition,
      location: row.location,
      status: row.status,
      createdAt: row.created_at,
      soldAt: row.sold_at,
      images: imagesByListing.get(row.id) ?? [],
      seller: { id: row.seller_id, name: row.seller_name },
      memento: toMemento(row.memento, row.category),
    };
    if (includeSoldViaOrder) listing.soldViaOrder = row.status === 'sold' && soldViaOrder.has(row.id);
    return listing;
  });
}

// ---------------------------------------------------------------------------
// Users & sessions
// ---------------------------------------------------------------------------

export interface UserRow extends AuthUser {
  passwordHash: string;
}

export function findUserByEmail(db: DatabaseSync, email: string): UserRow | null {
  const row = db
    .prepare('SELECT id, name, email, password_hash FROM users WHERE email = ? COLLATE NOCASE')
    .get(email) as unknown as { id: number; name: string; email: string; password_hash: string } | undefined;
  if (!row) return null;
  return { id: row.id, name: row.name, email: row.email, passwordHash: row.password_hash };
}

export function createUser(db: DatabaseSync, input: { name: string; email: string; passwordHash: string }): AuthUser {
  try {
    const result = db
      .prepare('INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)')
      .run(input.name, input.email, input.passwordHash, new Date().toISOString());
    return { id: Number(result.lastInsertRowid), name: input.name, email: input.email };
  } catch (error) {
    if (error instanceof Error && /UNIQUE constraint failed/i.test(error.message)) throw new DuplicateEmailError();
    throw error;
  }
}

export function createSession(db: DatabaseSync, userId: number, token: string): void {
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at) VALUES (?, ?, ?)').run(
    hashToken(token),
    userId,
    new Date().toISOString(),
  );
}

export function findUserBySessionToken(db: DatabaseSync, token: string): AuthUser | null {
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .get(hashToken(token)) as unknown as AuthUser | undefined;
  return row ? { id: row.id, name: row.name, email: row.email } : null;
}

export function deleteSession(db: DatabaseSync, token: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
}

// ---------------------------------------------------------------------------
// Listings
// ---------------------------------------------------------------------------

export function listActiveListings(
  db: DatabaseSync,
  options: { category?: CategoryId; q?: string; sort?: SortOption; limit?: number } = {},
): Listing[] {
  const where = ["l.status = 'active'"];
  const params: (string | number)[] = [];

  if (options.category) {
    where.push('l.category = ?');
    params.push(options.category);
  }
  if (options.q) {
    where.push("lower(l.title || ' ' || l.description || ' ' || l.location || ' ' || l.category || ' ' || u.name) LIKE ? ESCAPE '\\'");
    params.push(`%${escapeLike(options.q.toLowerCase())}%`);
  }

  const orderBy =
    options.sort === 'price-asc'
      ? 'l.price_cents ASC, l.created_at DESC'
      : options.sort === 'price-desc'
        ? 'l.price_cents DESC, l.created_at DESC'
        : 'l.created_at DESC, l.rowid DESC';

  const limit = Math.min(Math.max(options.limit ?? 120, 1), 200);
  const rows = db
    .prepare(`${LISTING_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${orderBy} LIMIT ?`)
    .all(...params, limit) as unknown as SqlRow[];

  return attachImagesAndExtras(db, rows.map(asListingRow));
}

export function getListingById(db: DatabaseSync, id: string): Listing | null {
  const row = db.prepare(`${LISTING_SELECT} WHERE l.id = ?`).get(id) as unknown as SqlRow | undefined;
  if (!row) return null;
  return attachImagesAndExtras(db, [asListingRow(row)])[0] ?? null;
}

export function listListingsForSeller(db: DatabaseSync, sellerId: number): Listing[] {
  const rows = db
    .prepare(`${LISTING_SELECT} WHERE l.seller_id = ? ORDER BY l.created_at DESC, l.rowid DESC`)
    .all(sellerId) as unknown as SqlRow[];
  return attachImagesAndExtras(db, rows.map(asListingRow), true);
}

export interface NewListingInput {
  sellerId: number;
  title: string;
  description: string;
  priceCents: number;
  category: CategoryId;
  condition: ConditionId;
  location: string;
  images: string[];
}

export function createListing(db: DatabaseSync, input: NewListingInput): Listing {
  const id = randomId('lst');
  const now = new Date().toISOString();
  const memento = getCategory(input.category).memento;

  withTransaction(db, () => {
    db.prepare(
      `INSERT INTO listings
        (id, seller_id, title, description, price_cents, category, condition, location, status, memento, created_at, sold_at, manually_sold)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, NULL, 0)`,
    ).run(
      id,
      input.sellerId,
      input.title,
      input.description,
      input.priceCents,
      input.category,
      input.condition,
      input.location,
      memento,
      now,
    );
    const insertImage = db.prepare('INSERT INTO listing_images (listing_id, url, sort_order) VALUES (?, ?, ?)');
    input.images.forEach((url, index) => insertImage.run(id, url, index));
  });

  const created = getListingById(db, id);
  if (!created) throw new Error('Listing was not created');
  return created;
}

export type UpdateListingResult =
  | { ok: true; listing: Listing }
  | { ok: false; reason: 'not_found' | 'forbidden' | 'sold_via_order' | 'invalid_transition' };

export function updateListingStatus(
  db: DatabaseSync,
  listingId: string,
  sellerId: number,
  status: 'active' | 'sold',
): UpdateListingResult {
  const row = db
    .prepare('SELECT id, seller_id, status, manually_sold FROM listings WHERE id = ?')
    .get(listingId) as unknown as { id: string; seller_id: number; status: string; manually_sold: number } | undefined;
  if (!row) return { ok: false, reason: 'not_found' };
  if (row.seller_id !== sellerId) return { ok: false, reason: 'forbidden' };

  const soldViaOrder = db.prepare('SELECT 1 AS found FROM order_items WHERE listing_id = ? LIMIT 1').get(listingId) !== undefined;

  if (status === 'active') {
    if (soldViaOrder) return { ok: false, reason: 'sold_via_order' };
    if (row.status === 'sold' && !row.manually_sold) return { ok: false, reason: 'invalid_transition' };
    db.prepare("UPDATE listings SET status = 'active', sold_at = NULL, manually_sold = 0 WHERE id = ?").run(listingId);
  } else {
    if (row.status === 'sold') {
      return { ok: false, reason: 'invalid_transition' };
    }
    db.prepare("UPDATE listings SET status = 'sold', sold_at = ?, manually_sold = 1 WHERE id = ?").run(
      new Date().toISOString(),
      listingId,
    );
  }

  const listing = getListingById(db, listingId);
  if (!listing) return { ok: false, reason: 'not_found' };
  listing.soldViaOrder = soldViaOrder && status === 'sold';
  return { ok: true, listing };
}

export type DeleteListingResult =
  | { ok: true; imageUrls: string[] }
  | { ok: false; reason: 'not_found' | 'forbidden' | 'sold_via_order' };

export function deleteListing(db: DatabaseSync, listingId: string, sellerId: number): DeleteListingResult {
  const row = db.prepare('SELECT id, seller_id FROM listings WHERE id = ?').get(listingId) as unknown as
    | { id: string; seller_id: number }
    | undefined;
  if (!row) return { ok: false, reason: 'not_found' };
  if (row.seller_id !== sellerId) return { ok: false, reason: 'forbidden' };

  const hasOrder = db.prepare('SELECT 1 AS found FROM order_items WHERE listing_id = ? LIMIT 1').get(listingId) !== undefined;
  if (hasOrder) return { ok: false, reason: 'sold_via_order' };

  const imageUrls = (
    db.prepare('SELECT url FROM listing_images WHERE listing_id = ? ORDER BY sort_order').all(listingId) as unknown as {
      url: string;
    }[]
  ).map((image) => image.url);

  db.prepare('DELETE FROM listings WHERE id = ?').run(listingId);
  return { ok: true, imageUrls };
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export type CreateOrderResult =
  | { ok: true; order: Order }
  | { ok: false; reason: 'unavailable' | 'own_listing' };

export function getOrderById(db: DatabaseSync, orderId: string): Order | null {
  const order = db.prepare('SELECT id, total_cents, created_at FROM orders WHERE id = ?').get(orderId) as unknown as
    | { id: string; total_cents: number; created_at: string }
    | undefined;
  if (!order) return null;

  const itemRows = db
    .prepare('SELECT listing_id, title, price_cents, image_url FROM order_items WHERE order_id = ? ORDER BY id ASC')
    .all(orderId) as unknown as { listing_id: string; title: string; price_cents: number; image_url: string | null }[];

  const items: OrderItem[] = itemRows.map((row) => ({
    listingId: row.listing_id,
    title: row.title,
    priceCents: row.price_cents,
    image: row.image_url,
  }));

  return { id: order.id, totalCents: order.total_cents, createdAt: order.created_at, items };
}

export function createOrder(db: DatabaseSync, buyerId: number, listingIds: string[]): CreateOrderResult {
  return withTransaction(db, () => {
    const placeholders = listingIds.map(() => '?').join(', ');
    const rows = db
      .prepare(
        `SELECT l.id, l.seller_id, l.status, l.title, l.price_cents,
                (SELECT url FROM listing_images i WHERE i.listing_id = l.id ORDER BY i.sort_order ASC, i.id ASC LIMIT 1) AS image_url
         FROM listings l WHERE l.id IN (${placeholders})`,
      )
      .all(...listingIds) as unknown as {
      id: string;
      seller_id: number;
      status: string;
      title: string;
      price_cents: number;
      image_url: string | null;
    }[];

    if (rows.length !== listingIds.length || rows.some((row) => row.status !== 'active')) {
      return { ok: false, reason: 'unavailable' } as const;
    }
    if (rows.some((row) => row.seller_id === buyerId)) {
      return { ok: false, reason: 'own_listing' } as const;
    }

    const byId = new Map(rows.map((row) => [row.id, row]));
    const ordered = listingIds.map((id) => byId.get(id)!);
    const totalCents = ordered.reduce((sum, row) => sum + row.price_cents, 0);
    const orderId = randomId('ord');
    const now = new Date().toISOString();

    db.prepare('INSERT INTO orders (id, buyer_id, total_cents, created_at) VALUES (?, ?, ?, ?)').run(
      orderId,
      buyerId,
      totalCents,
      now,
    );
    const insertItem = db.prepare(
      'INSERT INTO order_items (order_id, listing_id, seller_id, title, price_cents, image_url) VALUES (?, ?, ?, ?, ?, ?)',
    );
    const markSold = db.prepare("UPDATE listings SET status = 'sold', sold_at = ?, manually_sold = 0 WHERE id = ?");
    for (const row of ordered) {
      insertItem.run(orderId, row.id, row.seller_id, row.title, row.price_cents, row.image_url);
      markSold.run(now, row.id);
    }

    const order = getOrderById(db, orderId);
    if (!order) throw new Error('Order was not created');
    return { ok: true, order } as const;
  });
}

export function listOrdersForBuyer(db: DatabaseSync, buyerId: number): Order[] {
  const ids = db
    .prepare('SELECT id FROM orders WHERE buyer_id = ? ORDER BY created_at DESC, rowid DESC')
    .all(buyerId) as unknown as { id: string }[];
  return ids.map((row) => getOrderById(db, row.id)).filter((order): order is Order => order !== null);
}

export function listSellers(db: DatabaseSync): PublicUser[] {
  const rows = db
    .prepare(
      `SELECT u.id, u.name FROM users u
       WHERE EXISTS (SELECT 1 FROM listings l WHERE l.seller_id = u.id AND l.status = 'active')
       ORDER BY u.id ASC`,
    )
    .all() as unknown as PublicUser[];
  return rows.map((row) => ({ id: row.id, name: row.name }));
}
