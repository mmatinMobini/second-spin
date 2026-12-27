import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DEMO_ACCOUNT, type CategoryId, type ConditionId, type MementoId } from '../shared/catalog';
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

interface SeedUser {
  name: string;
  email: string;
  password: string;
}

const SEED_USERS: SeedUser[] = [
  { name: 'Maya Chen', email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password },
  { name: 'Nina Okafor', email: 'nina@secondspin.app', password: 'nina-secondspin-2026' },
  { name: 'Theo Martins', email: 'theo@secondspin.app', password: 'theo-secondspin-2026' },
  { name: 'June Park', email: 'june@secondspin.app', password: 'june-secondspin-2026' },
];

interface SeedListing {
  id: string;
  sellerEmail: string;
  title: string;
  description: string;
  priceCents: number;
  category: CategoryId;
  condition: ConditionId;
  location: string;
  memento: MementoId;
  image: string;
}

/** Newest first — this order also drives the opening ring of the 3D showroom. */
const SEED_LISTINGS: SeedListing[] = [
  {
    id: 'lst_seed_chair',
    sellerEmail: 'nina@secondspin.app',
    title: 'Walnut & mustard bouclé lounge chair',
    description:
      'A mid-century lounge chair I restored last winter: solid walnut frame, new mustard bouclé upholstery and fresh foam. One small rub on the rear left leg (see photos). Ridiculously comfortable — selling only because we are moving to a smaller flat.',
    priceCents: 24000,
    category: 'furniture',
    condition: 'good',
    location: 'Eastwood, Portland',
    memento: 'chair',
    image: '/seed/chair.svg',
  },
  {
    id: 'lst_seed_camera',
    sellerEmail: 'theo@secondspin.app',
    title: '1970s rangefinder film camera',
    description:
      'Fully working 35mm rangefinder with a bright viewfinder and smooth focus ring. Light meter is accurate and the shutter sounds crisp at every speed. Brassing on the top plate and a little dust in the corners — all part of its charm. Comes with the original leather strap.',
    priceCents: 13500,
    category: 'electronics',
    condition: 'well-loved',
    location: 'Brooklyn, NY',
    memento: 'camera',
    image: '/seed/camera.svg',
  },
  {
    id: 'lst_seed_lamp',
    sellerEmail: 'demo@secondspin.app',
    title: 'Orange mushroom table lamp',
    description:
      'A space-age mushroom lamp with a warm amber glass shade and chrome base. Rewired with a new cord and inline switch last month. Casts the cosiest glow on a bedside table or shelf. Barely a mark on it.',
    priceCents: 6800,
    category: 'home',
    condition: 'like-new',
    location: 'Austin, TX',
    memento: 'lamp',
    image: '/seed/lamp.svg',
  },
  {
    id: 'lst_seed_sneakers',
    sellerEmail: 'theo@secondspin.app',
    title: 'Suede trail runners · size 42',
    description:
      'Retro suede runners in cream, rust and sage. Worn on a handful of city walks, so the soles still have plenty of grip. Freshly cleaned and deodorised; the lace tips are a little frayed but they are ready to go again.',
    priceCents: 5200,
    category: 'fashion',
    condition: 'good',
    location: 'Brooklyn, NY',
    memento: 'sneaker',
    image: '/seed/sneakers.svg',
  },
  {
    id: 'lst_seed_records',
    sellerEmail: 'demo@secondspin.app',
    title: 'Mystery stack of 12 vintage LPs',
    description:
      'Twelve hand-picked records from my collection — expect jazz, soft rock, disco and a couple of surprises from the 70s and 80s. All sleeves are intact with light shelf wear and every record has been play-tested. No duplicates and no filler.',
    priceCents: 4200,
    category: 'music',
    condition: 'good',
    location: 'Austin, TX',
    memento: 'records',
    image: '/seed/records.svg',
  },
  {
    id: 'lst_seed_jacket',
    sellerEmail: 'nina@secondspin.app',
    title: 'Caramel suede chore jacket',
    description:
      'Classic 80s chore jacket in soft caramel suede, tagged a relaxed medium. Beautiful honey-coloured patina at the cuffs and collar, all buttons intact, two deep patch pockets. A forever piece that is only getting better with age.',
    priceCents: 11000,
    category: 'fashion',
    condition: 'well-loved',
    location: 'Eastwood, Portland',
    memento: 'jacket',
    image: '/seed/jacket.svg',
  },
  {
    id: 'lst_seed_turntable',
    sellerEmail: 'june@secondspin.app',
    title: 'Teal suitcase turntable + 3 records',
    description:
      'Portable suitcase-style turntable in deep teal with brass latches and a built-in speaker. Belt replaced and stylus checked in November; spins at 33 and 45 RPM. Includes three favourite records to get you started. A small scuff on the lid corner.',
    priceCents: 8900,
    category: 'music',
    condition: 'good',
    location: 'Chicago, IL',
    memento: 'turntable',
    image: '/seed/turntable.svg',
  },
  {
    id: 'lst_seed_vase',
    sellerEmail: 'nina@secondspin.app',
    title: 'Speckled terracotta vase with pampas',
    description:
      'Hand-thrown stoneware vase with a speckled clay body and a cream glaze dip. Watertight and lovely with dried stems (the pampas in the photo is included). A tiny glaze crawl near the base, purely cosmetic.',
    priceCents: 3400,
    category: 'home',
    condition: 'like-new',
    location: 'Eastwood, Portland',
    memento: 'vase',
    image: '/seed/vase.svg',
  },
  {
    id: 'lst_seed_comics',
    sellerEmail: 'june@secondspin.app',
    title: 'Bundle of six bronze-age comics',
    description:
      'Six reader-copy comics from the late 70s and early 80s — superheroes, sci-fi and one slightly obscure horror title. Complete stories, no coupons cut out, moderate spine ticks and warm page tones. Perfect for a cosy reread or for framing.',
    priceCents: 7500,
    category: 'collectibles',
    condition: 'good',
    location: 'Chicago, IL',
    memento: 'comic',
    image: '/seed/comics.svg',
  },
];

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
