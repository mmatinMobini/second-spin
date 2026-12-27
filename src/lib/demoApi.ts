/**
 * Browser-only implementation of the market API, selected when Vite runs in
 * `demo` mode (`npm run build:demo`, used for the GitHub Pages deployment).
 * It mirrors the Express routes' validation and error messages, keeps all
 * data in the visitor's own browser and stores uploaded photos as compressed
 * JPEG data URLs so they survive reloads without a server.
 */
import { ALLOWED_IMAGE_TYPES, LISTING_LIMITS } from '../../shared/catalog';
import { hasValidImageSignature } from '../../shared/images';
import { validateListingInput } from '../../shared/validation';
import { ApiError } from './api-error';
import type { ApiClient } from './api-contract';
import { createDemoMarket, createMemoryStorage, type StorageLike } from './demoMarket';
import { getStoredToken } from './token';

/** Uploaded photos are downscaled to this longest edge before being stored. */
const IMAGE_MAX_EDGE = 800;
const JPEG_QUALITY = 0.78;

export interface DemoApi extends ApiClient {
  /** Forgets every account, listing and order stored by the demo in this browser. */
  reset(): void;
}

export interface DemoApiOptions {
  storage?: StorageLike;
  baseUrl?: string;
  now?: () => Date;
}

function defaultStorage(): StorageLike {
  try {
    if (typeof window === 'undefined') return createMemoryStorage();
    const storage = window.localStorage;
    const probe = '__secondspin_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    // Storage can be blocked (private mode, embedded webviews). The demo still
    // works for this visit using in-memory storage.
    return createMemoryStorage();
  }
}

const LISTING_TEXT_FIELDS = ['title', 'description', 'location', 'category', 'condition', 'priceCents'] as const;

function readListingFields(formData: FormData): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const key of LISTING_TEXT_FIELDS) {
    const value = formData.get(key);
    if (typeof value === 'string') body[key] = value;
  }
  return body;
}

function formFiles(formData: FormData): File[] {
  return formData
    .getAll('images')
    .filter((entry): entry is File => typeof File !== 'undefined' && entry instanceof File);
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Image could not be decoded.'));
    image.src = url;
  });
}

async function imageFileToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImageElement(objectUrl);
    const naturalWidth = image.naturalWidth || image.width;
    const naturalHeight = image.naturalHeight || image.height;
    if (naturalWidth <= 0 || naturalHeight <= 0) throw new Error('Image has no dimensions.');

    const scale = Math.min(1, IMAGE_MAX_EDGE / Math.max(naturalWidth, naturalHeight));
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');

    // JPEG has no alpha channel, so transparent areas are flattened onto paper.
    context.fillStyle = '#fffbf4';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    if (!dataUrl.startsWith('data:image/jpeg')) throw new Error('Image could not be encoded.');
    return dataUrl;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'One of those photos could not be read. Try a different JPG, PNG, WEBP or GIF image.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function createDemoApi(options: DemoApiOptions = {}): DemoApi {
  const market = createDemoMarket({
    storage: options.storage ?? defaultStorage(),
    baseUrl: options.baseUrl ?? import.meta.env.BASE_URL,
    now: options.now,
  });

  return {
    login(email, password) {
      return market.login({ email, password });
    },
    register(name, email, password) {
      return market.register({ name, email, password });
    },
    logout() {
      return market.logout(getStoredToken());
    },
    me() {
      return market.me(getStoredToken());
    },
    listListings() {
      return market.listListings();
    },
    async createListing(formData) {
      const token = getStoredToken();
      // Mirror the server: auth runs before the upload is even parsed.
      await market.assertSignedIn(token);

      const files = formFiles(formData);
      // Mirror Multer's limits: rejected before the text fields are validated.
      if (files.length > LISTING_LIMITS.imagesMax) {
        throw new ApiError(400, `You can upload up to ${LISTING_LIMITS.imagesMax} photos.`);
      }
      for (const file of files) {
        if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
          throw new ApiError(400, 'Photos must be JPG, PNG, WEBP or GIF files.');
        }
        if (file.size > LISTING_LIMITS.imageMaxBytes) {
          throw new ApiError(413, 'Each photo must be 5 MB or smaller.');
        }
      }

      const parsed = validateListingInput(readListingFields(formData));
      const fields: Record<string, string> = parsed.ok ? {} : { ...parsed.fields };
      if (files.length < LISTING_LIMITS.imagesMin) {
        fields.images = 'Add at least one photo of your item.';
      }
      if (!parsed.ok || Object.keys(fields).length > 0) {
        throw new ApiError(422, 'Please fix the highlighted fields.', fields);
      }

      for (const file of files) {
        const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
        if (!hasValidImageSignature(file.type, header)) {
          throw new ApiError(400, 'One of those photos does not look like a valid JPG, PNG, WEBP or GIF image.');
        }
      }

      const images: string[] = [];
      for (const file of files) images.push(await imageFileToDataUrl(file));
      return market.createListing(token, { ...parsed.value, images });
    },
    updateListingStatus(id, status) {
      return market.updateListingStatus(getStoredToken(), id, status);
    },
    deleteListing(id) {
      return market.deleteListing(getStoredToken(), id);
    },
    createOrder(listingIds) {
      return market.createOrder(getStoredToken(), listingIds);
    },
    myListings() {
      return market.myListings(getStoredToken());
    },
    myOrders() {
      return market.myOrders(getStoredToken());
    },
    reset() {
      market.reset();
    },
  };
}
