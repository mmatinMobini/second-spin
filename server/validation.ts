import {
  isCategoryId,
  isConditionId,
  LISTING_LIMITS,
  type CategoryId,
  type ConditionId,
} from '../shared/catalog';

export type FieldErrors = Record<string, string>;

export interface ListingInput {
  title: string;
  description: string;
  priceCents: number;
  category: CategoryId;
  condition: ConditionId;
  location: string;
}

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; fields: FieldErrors };

export class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadValidationError';
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function field(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  return typeof value === 'string' ? value.trim() : '';
}

export function validateListingInput(body: Record<string, unknown>): ValidationResult<ListingInput> {
  const errors: FieldErrors = {};

  const title = field(body, 'title');
  if (title.length < LISTING_LIMITS.titleMin) errors.title = 'Give your listing a title (at least 3 characters).';
  else if (title.length > LISTING_LIMITS.titleMax)
    errors.title = `Keep the title under ${LISTING_LIMITS.titleMax} characters.`;

  const description = field(body, 'description');
  if (description.length < LISTING_LIMITS.descriptionMin)
    errors.description = `Tell buyers a little more — at least ${LISTING_LIMITS.descriptionMin} characters.`;
  else if (description.length > LISTING_LIMITS.descriptionMax)
    errors.description = `Keep the description under ${LISTING_LIMITS.descriptionMax} characters.`;

  const location = field(body, 'location');
  if (location.length < LISTING_LIMITS.locationMin) errors.location = 'Where is the item located?';
  else if (location.length > LISTING_LIMITS.locationMax)
    errors.location = `Keep the location under ${LISTING_LIMITS.locationMax} characters.`;

  const category = field(body, 'category');
  if (!isCategoryId(category)) errors.category = 'Choose a category.';

  const condition = field(body, 'condition');
  if (!isConditionId(condition)) errors.condition = 'Choose the item’s condition.';

  const rawPrice = field(body, 'priceCents');
  let priceCents = 0;
  if (!/^\d+$/.test(rawPrice)) {
    errors.price = 'Enter a price in whole cents.';
  } else {
    priceCents = Number(rawPrice);
    if (!Number.isSafeInteger(priceCents)) errors.price = 'That price is too large.';
    else if (priceCents < LISTING_LIMITS.priceMinCents)
      errors.price = 'The minimum price is $1.00.';
    else if (priceCents > LISTING_LIMITS.priceMaxCents)
      errors.price = 'The maximum price is $50,000.00.';
  }

  if (Object.keys(errors).length > 0) return { ok: false, fields: errors };
  return {
    ok: true,
    value: {
      title,
      description,
      priceCents,
      category: category as CategoryId,
      condition: condition as ConditionId,
      location,
    },
  };
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export function validateRegisterInput(body: Record<string, unknown>): ValidationResult<RegisterInput> {
  const errors: FieldErrors = {};
  const name = field(body, 'name');
  const email = field(body, 'email').toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2) errors.name = 'Tell us what to call you (at least 2 characters).';
  else if (name.length > 50) errors.name = 'Keep your name under 50 characters.';
  if (!EMAIL_PATTERN.test(email) || email.length > 254) errors.email = 'Enter a valid email address.';
  if (password.length < 8) errors.password = 'Passwords need at least 8 characters.';
  else if (password.length > 128) errors.password = 'Keep your password under 128 characters.';

  if (Object.keys(errors).length > 0) return { ok: false, fields: errors };
  return { ok: true, value: { name, email, password } };
}

export function validateLoginInput(body: Record<string, unknown>): ValidationResult<{ email: string; password: string }> {
  const errors: FieldErrors = {};
  const email = field(body, 'email').toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email) errors.email = 'Enter your email address.';
  if (!password) errors.password = 'Enter your password.';
  if (Object.keys(errors).length > 0) return { ok: false, fields: errors };
  return { ok: true, value: { email, password } };
}

export function validateOrderInput(body: Record<string, unknown>): ValidationResult<string[]> {
  const raw = body.listingIds;
  if (!Array.isArray(raw)) return { ok: false, fields: { listingIds: 'Your bag looks empty.' } };

  const ids = [...new Set(raw.filter((value): value is string => typeof value === 'string').map((value) => value.trim()))].filter(
    Boolean,
  );

  if (ids.length === 0) return { ok: false, fields: { listingIds: 'Your bag looks empty.' } };
  if (ids.length > LISTING_LIMITS.orderMaxItems)
    return { ok: false, fields: { listingIds: `You can check out up to ${LISTING_LIMITS.orderMaxItems} items at once.` } };

  return { ok: true, value: ids };
}
