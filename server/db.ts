import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SEED_LISTINGS, SEED_USERS } from '../shared/seed';
import { hashPasswordSync } from './security';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS listings (
    id TEXT PRIMARY KEY,
    seller_id INTEGER NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    price_cents INTEGER NOT NULL CHECK (price_cents > 0),
    category TEXT NOT NULL,
    condition TEXT NOT NULL,
    location TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'sold')),
    memento TEXT NOT NULL,
    created_at TEXT NOT NULL,
    sold_at TEXT,
    manually_sold INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS listing_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    buyer_id INTEGER NOT NULL REFERENCES users(id),
    total_cents INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    listing_id TEXT NOT NULL REFERENCES listings(id),
    seller_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    price_cents INTEGER NOT NULL,
    image_url TEXT
  );

  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_listings_status_created ON listings (status, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_listings_seller ON listings (seller_id);
  CREATE INDEX IF NOT EXISTS idx_images_listing ON listing_images (listing_id, sort_order);
  CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders (buyer_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_order_items_listing ON order_items (listing_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
`;

export function openDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  return db;
}

export function seedDatabase(db: DatabaseSync): void {
  const alreadySeeded = db.prepare("SELECT value FROM meta WHERE key = 'seeded'").get();
  if (alreadySeeded) return;

  const now = Date.now();
  const hour = 60 * 60 * 1000;

  db.exec('BEGIN IMMEDIATE');
  try {
    const insertUser = db.prepare('INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)');
    const userIds = new Map<string, number>();
    SEED_USERS.forEach((user, index) => {
      const result = insertUser.run(user.name, user.email, hashPasswordSync(user.password), new Date(now - (10 - index) * 24 * hour).toISOString());
      userIds.set(user.email, Number(result.lastInsertRowid));
    });

    const insertListing = db.prepare(
      `INSERT INTO listings
        (id, seller_id, title, description, price_cents, category, condition, location, status, memento, created_at, sold_at, manually_sold)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, NULL, 0)`,
    );
    const insertImage = db.prepare('INSERT INTO listing_images (listing_id, url, sort_order) VALUES (?, ?, 0)');

    SEED_LISTINGS.forEach((listing, index) => {
      const sellerId = userIds.get(listing.sellerEmail);
      if (!sellerId) throw new Error(`Missing seed seller ${listing.sellerEmail}`);
      insertListing.run(
        listing.id,
        sellerId,
        listing.title,
        listing.description,
        listing.priceCents,
        listing.category,
        listing.condition,
        listing.location,
        listing.memento,
        new Date(now - (index + 1) * 2 * hour).toISOString(),
      );
      insertImage.run(listing.id, listing.image);
    });

    db.prepare("INSERT INTO meta (key, value) VALUES ('seeded', ?)").run(new Date(now).toISOString());
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
