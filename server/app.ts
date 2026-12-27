import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import express, { type ErrorRequestHandler, type Request, type RequestHandler, type Response } from 'express';
import multer from 'multer';
import { ALLOWED_IMAGE_TYPES, isCategoryId, LISTING_LIMITS, type SortOption } from '../shared/catalog';
import type { AuthUser } from '../shared/types';
import { openDatabase, seedDatabase } from './db';
import {
  createListing,
  createOrder,
  createSession,
  createUser,
  deleteListing,
  deleteSession,
  DuplicateEmailError,
  findUserByEmail,
  findUserBySessionToken,
  getListingById,
  listActiveListings,
  listListingsForSeller,
  listOrdersForBuyer,
  updateListingStatus,
} from './repository';
import { hasValidImageSignature } from '../shared/images';
import { createSessionToken, hashPasswordSync, verifyPasswordSync } from './security';
import {
  UploadValidationError,
  validateListingInput,
  validateLoginInput,
  validateOrderInput,
  validateRegisterInput,
  type FieldErrors,
} from '../shared/validation';

type AuthedRequest = Request & { user?: AuthUser };

export interface AppOptions {
  dbPath?: string;
  uploadDir?: string;
  distDir?: string;
  seed?: boolean;
  serveStatic?: boolean;
}

export interface CreatedApp {
  app: express.Express;
  db: DatabaseSync;
  close: () => void;
}

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const SORT_WHITELIST: SortOption[] = ['newest', 'price-asc', 'price-desc'];

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function authUser(req: Request): AuthUser {
  const user = (req as AuthedRequest).user;
  if (!user) throw new Error('requireAuth middleware did not run');
  return user;
}

function bearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length >= 16 ? token : null;
}

function fail(res: Response, status: number, error: string, fields?: FieldErrors): void {
  res.status(status).json(fields ? { error, fields } : { error });
}

function routeParam(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function uploadedFiles(req: Request): Express.Multer.File[] {
  const files = req.files;
  if (!files) return [];
  return Array.isArray(files) ? files : Object.values(files).flat();
}

function safeUnlink(filePath: string): void {
  try {
    fs.unlinkSync(filePath);
  } catch {
    // The file may already be gone; cleanup is best-effort.
  }
}

function removeFiles(files: Express.Multer.File[]): void {
  for (const file of files) safeUnlink(file.path);
}

function cleanupUploadedUrls(urls: string[], uploadDir: string): void {
  for (const url of urls) {
    if (!url.startsWith('/uploads/')) continue;
    const filename = path.basename(url);
    if (filename && filename !== '.' && filename !== '..') safeUnlink(path.join(uploadDir, filename));
  }
}

function readImageHeader(filePath: string): Buffer {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

export function createApp(options: AppOptions = {}): CreatedApp {
  const cwd = process.cwd();
  const dbPath = options.dbPath ?? process.env.DATABASE_PATH ?? path.join(cwd, 'data', 'second-spin.db');
  const uploadDir = options.uploadDir ?? process.env.UPLOAD_DIR ?? path.join(cwd, 'uploads');
  const distDir = options.distDir ?? path.join(cwd, 'dist');
  const shouldSeed = options.seed ?? true;
  const shouldServeStatic = options.serveStatic ?? true;

  fs.mkdirSync(uploadDir, { recursive: true });
  const db = openDatabase(dbPath);
  if (shouldSeed) seedDatabase(db);

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '64kb' }));

  // Uploaded photos are content-addressed with random names and served read-only.
  app.use(
    '/uploads',
    express.static(uploadDir, {
      index: false,
      dotfiles: 'deny',
      fallthrough: true,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=86400');
      },
    }),
  );

  const storage = multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDir),
    filename: (_req, file, callback) => {
      const extension = MIME_EXTENSIONS[file.mimetype] ?? 'bin';
      callback(null, `${randomUUID()}.${extension}`);
    },
  });

  const upload = multer({
    storage,
    limits: {
      fileSize: LISTING_LIMITS.imageMaxBytes,
      files: LISTING_LIMITS.imagesMax,
      fields: 10,
      fieldSize: 20 * 1024,
      parts: 20,
    },
    fileFilter: (_req, file, callback) => {
      if ((ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.mimetype)) callback(null, true);
      else callback(new UploadValidationError('Photos must be JPG, PNG, WEBP or GIF files.'));
    },
  });

  const requireAuth: RequestHandler = (req, res, next) => {
    const token = bearerToken(req);
    if (!token) {
      fail(res, 401, 'Please sign in to continue.');
      return;
    }
    const user = findUserBySessionToken(db, token);
    if (!user) {
      fail(res, 401, 'Your session has expired. Please sign in again.');
      return;
    }
    (req as AuthedRequest).user = user;
    next();
  };

  // -------------------------------------------------------------------------
  // Health & auth
  // -------------------------------------------------------------------------

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/register', (req, res) => {
    const parsed = validateRegisterInput(asRecord(req.body));
    if (!parsed.ok) {
      fail(res, 422, 'Please fix the highlighted fields.', parsed.fields);
      return;
    }
    const { name, email, password } = parsed.value;
    if (findUserByEmail(db, email)) {
      fail(res, 409, 'An account with that email already exists.', {
        email: 'That email is already registered. Try signing in instead.',
      });
      return;
    }
    try {
      const user = createUser(db, { name, email, passwordHash: hashPasswordSync(password) });
      const token = createSessionToken();
      createSession(db, user.id, token);
      res.status(201).json({ token, user });
    } catch (error) {
      if (error instanceof DuplicateEmailError) {
        fail(res, 409, error.message, { email: 'That email is already registered. Try signing in instead.' });
        return;
      }
      throw error;
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const parsed = validateLoginInput(asRecord(req.body));
    if (!parsed.ok) {
      fail(res, 422, 'Please fix the highlighted fields.', parsed.fields);
      return;
    }
    const user = findUserByEmail(db, parsed.value.email);
    if (!user || !verifyPasswordSync(parsed.value.password, user.passwordHash)) {
      fail(res, 401, 'Email or password is incorrect.');
      return;
    }
    const token = createSessionToken();
    createSession(db, user.id, token);
    res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = bearerToken(req);
    if (token) deleteSession(db, token);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: authUser(req) });
  });

  // -------------------------------------------------------------------------
  // Listings
  // -------------------------------------------------------------------------

  app.get('/api/listings', (req, res) => {
    const { category, q, sort, limit } = req.query;
    if (category !== undefined && (typeof category !== 'string' || !isCategoryId(category))) {
      fail(res, 400, 'Unknown category.');
      return;
    }
    const sortValue = typeof sort === 'string' && (SORT_WHITELIST as string[]).includes(sort) ? (sort as SortOption) : 'newest';
    const limitValue = typeof limit === 'string' && /^\d+$/.test(limit) ? Number(limit) : undefined;
    const query = typeof q === 'string' ? q.trim().slice(0, 100) : undefined;

    const listings = listActiveListings(db, {
      category: category as (typeof category & string) | undefined,
      q: query || undefined,
      sort: sortValue,
      limit: limitValue,
    });
    res.json({ listings });
  });

  app.get('/api/listings/:id', (req, res) => {
    const listing = getListingById(db, routeParam(req, 'id'));
    if (!listing) {
      fail(res, 404, 'That listing could not be found.');
      return;
    }
    res.json({ listing });
  });

  app.get('/api/me/listings', requireAuth, (req, res) => {
    res.json({ listings: listListingsForSeller(db, authUser(req).id) });
  });

  app.post('/api/listings', requireAuth, upload.array('images', LISTING_LIMITS.imagesMax), (req, res) => {
    const files = uploadedFiles(req);
    const parsed = validateListingInput(asRecord(req.body));
    const fields: FieldErrors = parsed.ok ? {} : { ...parsed.fields };

    if (files.length < LISTING_LIMITS.imagesMin) {
      fields.images = 'Add at least one photo of your item.';
    } else if (files.length > LISTING_LIMITS.imagesMax) {
      fields.images = `You can upload up to ${LISTING_LIMITS.imagesMax} photos.`;
    }

    if (Object.keys(fields).length > 0 || !parsed.ok) {
      removeFiles(files);
      fail(res, 422, 'Please fix the highlighted fields.', fields);
      return;
    }

    const invalidFile = files.find((file) => !hasValidImageSignature(file.mimetype, readImageHeader(file.path)));
    if (invalidFile) {
      removeFiles(files);
      fail(res, 400, 'One of those photos does not look like a valid JPG, PNG, WEBP or GIF image.');
      return;
    }

    try {
      const listing = createListing(db, {
        sellerId: authUser(req).id,
        ...parsed.value,
        images: files.map((file) => `/uploads/${file.filename}`),
      });
      res.status(201).json({ listing });
    } catch (error) {
      removeFiles(files);
      throw error;
    }
  });

  app.patch('/api/listings/:id', requireAuth, (req, res) => {
    const { status } = asRecord(req.body);
    if (status !== 'active' && status !== 'sold') {
      fail(res, 422, 'Status must be either "active" or "sold".');
      return;
    }
    const result = updateListingStatus(db, routeParam(req, 'id'), authUser(req).id, status);
    if (!result.ok) {
      if (result.reason === 'not_found') fail(res, 404, 'That listing could not be found.');
      else if (result.reason === 'forbidden') fail(res, 403, 'You can only manage your own listings.');
      else if (result.reason === 'sold_via_order')
        fail(res, 409, 'This item was purchased through an order, so it needs to stay sold.');
      else fail(res, 409, 'That listing cannot change status right now.');
      return;
    }
    res.json({ listing: result.listing });
  });

  app.delete('/api/listings/:id', requireAuth, (req, res) => {
    const result = deleteListing(db, routeParam(req, 'id'), authUser(req).id);
    if (!result.ok) {
      if (result.reason === 'not_found') fail(res, 404, 'That listing could not be found.');
      else if (result.reason === 'forbidden') fail(res, 403, 'You can only remove your own listings.');
      else fail(res, 409, 'Listings that have been purchased are kept for order history and cannot be removed.');
      return;
    }
    cleanupUploadedUrls(result.imageUrls, uploadDir);
    res.json({ ok: true });
  });

  // -------------------------------------------------------------------------
  // Orders (demo checkout — no real payment is processed)
  // -------------------------------------------------------------------------

  app.post('/api/orders', requireAuth, (req, res) => {
    const parsed = validateOrderInput(asRecord(req.body));
    if (!parsed.ok) {
      fail(res, 422, 'Your bag looks empty.', parsed.fields);
      return;
    }
    const result = createOrder(db, authUser(req).id, parsed.value);
    if (!result.ok) {
      if (result.reason === 'unavailable') {
        fail(res, 409, 'One of these finds was just claimed. Refresh your bag and try again.');
      } else {
        fail(res, 400, 'You cannot buy your own listing. Remove it from your bag to continue.');
      }
      return;
    }
    res.status(201).json({ order: result.order });
  });

  app.get('/api/me/orders', requireAuth, (req, res) => {
    res.json({ orders: listOrdersForBuyer(db, authUser(req).id) });
  });

  // -------------------------------------------------------------------------
  // Static app + 404s + error handling
  // -------------------------------------------------------------------------

  const indexHtml = path.join(distDir, 'index.html');
  if (shouldServeStatic && fs.existsSync(indexHtml)) {
    app.use(express.static(distDir, { index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads') || path.extname(req.path)) {
        next();
        return;
      }
      res.sendFile(indexHtml);
    });
  }

  app.use((req, res) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      fail(res, 404, 'Not found.');
      return;
    }
    res.status(404).type('text/plain').send('Not found');
  });

  const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    removeFiles(uploadedFiles(req));

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') fail(res, 413, 'Each photo must be 5 MB or smaller.');
      else if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE')
        fail(res, 400, `You can upload up to ${LISTING_LIMITS.imagesMax} photos.`);
      else if (error.code === 'LIMIT_FIELD_VALUE') fail(res, 413, 'One of the text fields is too long.');
      else fail(res, 400, 'That upload could not be processed.');
      return;
    }
    if (error instanceof UploadValidationError) {
      fail(res, 400, error.message);
      return;
    }
    if (error instanceof SyntaxError && 'status' in error && (error as { status?: number }).status === 400) {
      fail(res, 400, 'The request body is not valid JSON.');
      return;
    }
    console.error('[second-spin] Unhandled error:', error);
    fail(res, 500, 'Something went wrong on our side. Please try again.');
  };
  app.use(errorHandler);

  return {
    app,
    db,
    close: () => db.close(),
  };
}
