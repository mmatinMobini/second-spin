import { DEMO_ACCOUNT, type CategoryId, type ConditionId, type MementoId } from './catalog';

export interface SeedUser {
  name: string;
  email: string;
  password: string;
}

/** Seed accounts. The first one is the public "Just exploring?" demo login. */
export const SEED_USERS: SeedUser[] = [
  { name: 'Maya Chen', email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password },
  { name: 'Nina Okafor', email: 'nina@secondspin.app', password: 'nina-secondspin-2026' },
  { name: 'Theo Martins', email: 'theo@secondspin.app', password: 'theo-secondspin-2026' },
  { name: 'June Park', email: 'june@secondspin.app', password: 'june-secondspin-2026' },
];

export interface SeedListing {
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
export const SEED_LISTINGS: SeedListing[] = [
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
