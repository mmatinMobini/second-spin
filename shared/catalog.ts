export const CATEGORIES = [
  {
    id: 'furniture',
    label: 'Furniture',
    blurb: 'Chairs, tables & storage',
    accent: '#E8663C',
    soft: '#F7D8C8',
    memento: 'chair',
  },
  {
    id: 'electronics',
    label: 'Electronics',
    blurb: 'Cameras, audio & retro tech',
    accent: '#2F4BD8',
    soft: '#D9DFFB',
    memento: 'camera',
  },
  {
    id: 'home',
    label: 'Home',
    blurb: 'Lighting, ceramics & decor',
    accent: '#E2A72E',
    soft: '#F7E6BC',
    memento: 'lamp',
  },
  {
    id: 'fashion',
    label: 'Fashion',
    blurb: 'Vintage wear & sneakers',
    accent: '#6F8F6B',
    soft: '#DDE7D7',
    memento: 'sneaker',
  },
  {
    id: 'music',
    label: 'Music',
    blurb: 'Records, players & gear',
    accent: '#2F8B87',
    soft: '#CFE6E2',
    memento: 'turntable',
  },
  {
    id: 'collectibles',
    label: 'Collectibles',
    blurb: 'Rare finds & oddities',
    accent: '#9A5BC4',
    soft: '#E9DAF4',
    memento: 'comic',
  },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_IDS = CATEGORIES.map((category) => category.id) as CategoryId[];

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === 'string' && (CATEGORY_IDS as string[]).includes(value);
}

export function getCategory(id: CategoryId): Category {
  return CATEGORIES.find((category) => category.id === id) ?? CATEGORIES[0];
}

export const CONDITIONS = [
  { id: 'like-new', label: 'Like new', hint: 'Barely used, no visible wear' },
  { id: 'good', label: 'Good', hint: 'Gently used, minor marks' },
  { id: 'well-loved', label: 'Well loved', hint: 'Clear signs of use, lots of life left' },
] as const;

export type ConditionId = (typeof CONDITIONS)[number]['id'];
export const CONDITION_IDS = CONDITIONS.map((condition) => condition.id) as ConditionId[];

export function isConditionId(value: unknown): value is ConditionId {
  return typeof value === 'string' && (CONDITION_IDS as string[]).includes(value);
}

export function getCondition(id: ConditionId): (typeof CONDITIONS)[number] {
  return CONDITIONS.find((condition) => condition.id === id) ?? CONDITIONS[0];
}

export const MEMENTOS = [
  'chair',
  'camera',
  'lamp',
  'sneaker',
  'vase',
  'jacket',
  'turntable',
  'records',
  'comic',
] as const;

export type MementoId = (typeof MEMENTOS)[number];

/** Demo seller seeded on first run. Shown on the sign-in modal for quick exploring. */
export const DEMO_ACCOUNT = {
  email: 'demo@secondspin.app',
  password: 'demo1234',
} as const;

export const LISTING_LIMITS = {
  titleMin: 3,
  titleMax: 70,
  descriptionMin: 20,
  descriptionMax: 1200,
  locationMin: 2,
  locationMax: 60,
  priceMinCents: 100,
  priceMaxCents: 5_000_000,
  imagesMin: 1,
  imagesMax: 5,
  imageMaxBytes: 5 * 1024 * 1024,
  orderMaxItems: 10,
  showroomMaxItems: 12,
} as const;

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;

export type SortOption = 'newest' | 'price-asc' | 'price-desc';

export const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'newest', label: 'Newest first' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
];
