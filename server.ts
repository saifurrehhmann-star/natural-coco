import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import bcrypt from 'bcryptjs';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

import { CATEGORIES, BRAND, PICKUP_LOCATIONS, CITIES } from './src/data.ts';
import type {
  BlogPost,
  CityId,
  OrderDetails,
  OrderRequest,
  PaymentMethodSetting,
  Product,
  StoreSettings,
} from './src/types.ts';
import { DEFAULT_PAYMENT_METHODS } from './src/paymentMethods.ts';
import {
  OrderValidationError,
  buildOrderItems,
  cartItemLineTotal,
  cartTotal,
  computePricing,
  enabledPaymentMethods,
  isProductVisibleInLocation,
  resolvePaymentMethods,
} from './src/pricing.ts';
import { INITIAL_PRODUCTS } from './src/seedData.ts';
import { PROMISE_STRIP_MAX_LENGTH, PROMISE_STRIP_SIZE } from './src/utils/promiseStrip.ts';
import { isStoreOpen, isValidTime, storeClosedMessage } from './src/utils/storeHours.ts';
import { ImageUploadError, saveImageDataUrl } from './server/images.ts';
import connectDB from './server/db.ts';
import ProductModel from './server/models/Product.ts';
import CategoryModel from './server/models/Category.ts';
import BannerModel from './server/models/Banner.ts';
import CustomerModel, { type CustomerDocument } from './server/models/Customer.ts';
import OrderModel from './server/models/Order.ts';
import AdminModel from './server/models/Admin.ts';
import SettingsModel from './server/models/Settings.ts';
import ImageModel from './server/models/Image.ts';
import RateLimitModel from './server/models/RateLimit.ts';
import PasswordResetModel from './server/models/PasswordReset.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnvironmentFile() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

loadEnvironmentFile();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;

app.disable('x-powered-by');
// Vercel and most hosts sit behind one proxy; this makes req.ip the real client IP.
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Images are optimised in the browser before upload; Vercel caps bodies at 4.5 MB anyway.
app.use(express.json({ limit: '10mb' }));
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// Public catalog reads are kept at Vercel's edge for 10 seconds and then served "stale"
// while a fresh copy loads in the background, so shoppers never wait for a cold server
// start. Browsers still ask every time (no-store above). Requests that carry a sign-in
// token (the admin panel) always skip the edge copy.
const EDGE_CACHED_PATHS = new Set(['/products', '/categories', '/banners', '/settings']);
app.use('/api', (req, res, next) => {
  if (req.method === 'GET' && EDGE_CACHED_PATHS.has(req.path) && !req.get('authorization')) {
    res.setHeader('Vercel-CDN-Cache-Control', 'max-age=10, stale-while-revalidate=86400');
  }
  next();
});

// Legacy uploads written to disk before images moved to MongoDB.
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads'), { maxAge: '1y', immutable: true }));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Body = Record<string, unknown>;

function bodyOf(req: express.Request): Body {
  return req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? (req.body as Body) : {};
}

function text(value: unknown, maxLength = 500): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim().slice(0, maxLength) : '';
}

function digitsOf(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '');
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone: string): boolean {
  const digits = digitsOf(phone);
  return digits.length >= 10 && digits.length <= 15;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Regex that matches a stored phone number ending in the same last 10 digits, ignoring spaces/dashes. */
function phoneSuffixRegex(digits: string): RegExp {
  return new RegExp(digits.slice(-10).split('').map(escapeRegex).join('\\D*') + '\\D*$');
}

function pick<T extends string>(source: Body, fields: readonly T[]): Partial<Record<T, unknown>> {
  const result: Partial<Record<T, unknown>> = {};
  for (const field of fields) {
    if (field in source) result[field] = source[field];
  }
  return result;
}

/** Splits an update into $set / $unset so that `null` clears an optional field. */
function toMongoUpdate(fields: Record<string, unknown>) {
  const $set: Record<string, unknown> = {};
  const $unset: Record<string, ''> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === null || value === undefined) $unset[key] = '';
    else $set[key] = value;
  }
  return { ...(Object.keys($set).length ? { $set } : {}), ...(Object.keys($unset).length ? { $unset } : {}) };
}

function clientIp(req: express.Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function karachiDateTime(): string {
  return new Date().toLocaleString('en-PK', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Karachi',
  });
}

function karachiDate(): string {
  return new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Karachi',
  });
}

const DEFAULT_SETTINGS: StoreSettings = {
  name: BRAND.name,
  logo: BRAND.logo || '/logo.png',
  phone: BRAND.phone,
  whatsapp: BRAND.whatsapp,
  email: BRAND.email,
  about: BRAND.about,
  address: PICKUP_LOCATIONS[0].address,
  freeShippingThreshold: 3000,
  paymentMethods: DEFAULT_PAYMENT_METHODS,
  googleAnalyticsId: '',
  googleTagManagerId: '',
  googleSiteVerification: '',
  metaPixelId: '',
  tiktokPixelId: '',
  customHeadScript: '',
  trackingEnabled: true,
};

// ---------------------------------------------------------------------------
// Rate limiting (stored in MongoDB so it works across serverless instances)
// ---------------------------------------------------------------------------

async function isRateLimited(key: string, limit: number): Promise<boolean> {
  const entry = await RateLimitModel.findOne({ key, resetAt: { $gt: new Date() } }).lean();
  return !!entry && entry.count >= limit;
}

async function recordHit(key: string, windowMs: number): Promise<number> {
  const now = new Date();
  const active = await RateLimitModel.findOneAndUpdate(
    { key, resetAt: { $gt: now } },
    { $inc: { count: 1 } },
    { returnDocument: 'after' }
  ).lean();
  if (active) return active.count;
  try {
    const fresh = await RateLimitModel.findOneAndUpdate(
      { key },
      { $set: { count: 1, resetAt: new Date(now.getTime() + windowMs) } },
      { upsert: true, returnDocument: 'after' }
    ).lean();
    return fresh?.count ?? 1;
  } catch {
    // Two requests created the counter at the same time; count this one on the existing entry.
    return recordHit(key, windowMs);
  }
}

async function clearHits(key: string): Promise<void> {
  await RateLimitModel.deleteOne({ key });
}

/** Counts this request and rejects it once `limit` requests happened inside the window. */
async function enforceRateLimit(key: string, limit: number, windowMs: number, message: string) {
  const count = await recordHit(key, windowMs);
  if (count > limit) throw new HttpError(429, message);
}

// ---------------------------------------------------------------------------
// Signed session tokens (admin and customer use different keys)
// ---------------------------------------------------------------------------

if (!process.env.ADMIN_TOKEN_SECRET) {
  console.warn(
    'ADMIN_TOKEN_SECRET is not set. A temporary key is used, so sign-ins reset on every restart. ' +
      'Set a long random ADMIN_TOKEN_SECRET in the environment.'
  );
}
const tokenSecret = process.env.ADMIN_TOKEN_SECRET || randomBytes(48).toString('base64url');
const adminKey = createHmac('sha256', tokenSecret).update('admin-session').digest();
const customerKey = createHmac('sha256', tokenSecret).update('customer-session').digest();
// Tokens issued before this change were signed with the raw secret; keep accepting them.
const legacyAdminKey = Buffer.from(tokenSecret);

interface SessionPayload {
  sub: string;
  email: string;
  exp: number;
  ver: number;
}

function signToken(payload: SessionPayload, key: Buffer): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', key).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyToken(token: string, keys: Buffer[]): SessionPayload | null {
  const [encoded, suppliedSignature, extra] = token.split('.');
  if (!encoded || !suppliedSignature || extra) return null;

  const actual = Buffer.from(suppliedSignature, 'base64url');
  const valid = keys.some((key) => {
    const expected = createHmac('sha256', key).update(encoded).digest();
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  });
  if (!valid) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (
      !payload.sub ||
      !payload.email ||
      !Number.isFinite(payload.exp) ||
      !Number.isFinite(payload.ver) ||
      payload.exp <= Date.now() / 1000
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function bearerToken(req: express.Request): string {
  const authorization = req.get('authorization') || '';
  return authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
}

function issueAdminToken(admin: { id: string; email: string; tokenVersion?: number }) {
  const now = Math.floor(Date.now() / 1000);
  return signToken({ sub: admin.id, email: admin.email, exp: now + 12 * 60 * 60, ver: admin.tokenVersion || 0 }, adminKey);
}

function issueCustomerToken(customer: { id: string; email: string; tokenVersion?: number }) {
  const now = Math.floor(Date.now() / 1000);
  return signToken({ sub: customer.id, email: customer.email, exp: now + 30 * 24 * 60 * 60, ver: customer.tokenVersion || 0 }, customerKey);
}

async function findAdminForRequest(req: express.Request) {
  const session = verifyToken(bearerToken(req), [adminKey, legacyAdminKey]);
  if (!session) return null;
  const admin = await AdminModel.findOne({ id: session.sub, email: session.email })
    .select('id name email tokenVersion')
    .lean();
  if (!admin || (admin.tokenVersion || 0) !== session.ver) return null;
  return admin;
}

async function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const admin = await findAdminForRequest(req);
  if (!admin) {
    return res.status(401).json({ error: 'Admin sign-in required. Please sign in again.' });
  }
  res.locals.admin = admin;
  return next();
}

const CUSTOMER_PUBLIC_FIELDS = '-_id -__v -passwordHash -tokenVersion';

function publicCustomer(customer: object) {
  const { _id, __v, passwordHash, tokenVersion, ...rest } = customer as Partial<CustomerDocument> & Record<string, unknown>;
  void _id; void __v; void passwordHash; void tokenVersion;
  return rest;
}

async function findCustomerForRequest(req: express.Request) {
  const session = verifyToken(bearerToken(req), [customerKey]);
  if (!session) return null;
  const customer = await CustomerModel.findOne({ id: session.sub }).lean();
  if (
    !customer ||
    customer.status === 'blocked' ||
    customer.email !== session.email ||
    (customer.tokenVersion || 0) !== session.ver
  ) {
    return null;
  }
  return customer;
}

// ---------------------------------------------------------------------------
// Database bootstrap
// ---------------------------------------------------------------------------

async function ensureAdminSetup(): Promise<void> {
  const existingAdmin = await AdminModel.findOne().select('_id').lean();
  if (existingAdmin) return;

  const email = (process.env.ADMIN_EMAIL || 'admin@naturacoco.pk').trim().toLowerCase();
  const generatedPassword = !process.env.ADMIN_INITIAL_PASSWORD;

  if (generatedPassword && IS_PRODUCTION) {
    throw new Error('Set ADMIN_INITIAL_PASSWORD before starting production for the first time.');
  }
  if (!generatedPassword && process.env.ADMIN_INITIAL_PASSWORD!.length < 14) {
    throw new Error('ADMIN_INITIAL_PASSWORD must be at least 14 characters.');
  }

  const password = process.env.ADMIN_INITIAL_PASSWORD || randomBytes(24).toString('base64url');
  await AdminModel.create({
    id: 'admin-' + randomBytes(8).toString('hex'),
    name: 'Store Admin',
    email,
    passwordHash: await bcrypt.hash(password, 12),
    createdAt: new Date().toISOString(),
    tokenVersion: 0,
  });

  if (generatedPassword) {
    console.log(`Initial admin account: ${email}`);
    console.log(`One-time initial admin password: ${password}`);
    console.log('Save this password securely. It will not be shown again.');
  }
}

let databaseReady: Promise<void> | null = null;

function initDatabase(): Promise<void> {
  if (!databaseReady) {
    databaseReady = (async () => {
      await connectDB();
      await ensureAdminSetup();
    })().catch((error) => {
      databaseReady = null;
      throw error;
    });
  }
  return databaseReady;
}

app.use('/api', async (_req, res, next) => {
  try {
    await initDatabase();
    next();
  } catch (error) {
    console.error('API database initialization failed:', error);
    res.removeHeader('Vercel-CDN-Cache-Control');
    res.status(503).json({ error: 'Database connection unavailable. Please try again shortly.' });
  }
});

// ---------------------------------------------------------------------------
// Health & images
// ---------------------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, database: 'connected', timestamp: Date.now() });
});

app.get('/api/images/:file', async (req, res) => {
  const match = /^([a-f0-9]{64})\.[a-z0-9]+$/.exec(String(req.params.file));
  if (!match) return res.status(404).json({ error: 'Image not found.' });

  const image = await ImageModel.findById(match[1]);
  if (!image) return res.status(404).json({ error: 'Image not found.' });

  res.removeHeader('Pragma');
  res.removeHeader('Expires');
  res.setHeader('Content-Type', image.mime);
  res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
  // Images never run scripts, even SVGs opened directly in a tab.
  res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  return res.send(image.data);
});

app.post('/api/uploads', requireAdmin, async (req, res) => {
  const dataUrl = text(bodyOf(req).dataUrl, 20_000_000);
  if (!dataUrl.startsWith('data:')) {
    return res.status(400).json({ error: 'Please upload an image file.' });
  }
  const url = await saveImageDataUrl(dataUrl);
  return res.status(201).json({ url });
});

// ---------------------------------------------------------------------------
// Admin authentication
// ---------------------------------------------------------------------------

app.post('/api/auth/admin-login', async (req, res) => {
  const limitKey = `admin-login:${clientIp(req)}`;
  if (await isRateLimited(limitKey, 10)) {
    return res.status(429).json({ error: 'Too many sign-in attempts. Try again in 15 minutes.' });
  }

  const body = bodyOf(req);
  const login = text(body.email, 200).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  const adminCount = await AdminModel.countDocuments();
  const admin =
    login === 'admin' && adminCount === 1
      ? await AdminModel.findOne().select('+passwordHash').lean()
      : await AdminModel.findOne({ email: login }).select('+passwordHash').lean();

  if (!admin || !password || !(await bcrypt.compare(password, admin.passwordHash))) {
    await recordHit(limitKey, 15 * 60 * 1000);
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }

  await clearHits(limitKey);
  return res.json({
    success: true,
    token: issueAdminToken(admin),
    admin: { id: admin.id, name: admin.name, email: admin.email },
  });
});

app.get('/api/auth/admin-session', requireAdmin, (_req, res) => {
  const admin = res.locals.admin as { id: string; name: string; email: string };
  res.json({ valid: true, admin: { id: admin.id, name: admin.name, email: admin.email } });
});

app.get('/api/admins', requireAdmin, async (_req, res) => {
  const admins = await AdminModel.find().select('id name email createdAt').lean();
  res.json(admins.map(({ id, name, email, createdAt }) => ({ id, name, email, createdAt })));
});

app.post('/api/admins', requireAdmin, async (req, res) => {
  const body = bodyOf(req);
  const email = text(body.email, 200).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const name = text(body.name, 100) || 'Store Admin';

  if (!isValidEmail(email) || password.length < 14) {
    return res.status(400).json({ error: 'Provide a valid email and a password of at least 14 characters.' });
  }
  if (await AdminModel.exists({ email })) {
    return res.status(409).json({ error: 'An admin account already exists for this email.' });
  }

  const admin = {
    id: 'admin-' + randomBytes(8).toString('hex'),
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    createdAt: new Date().toISOString(),
    tokenVersion: 0,
  };
  await AdminModel.create(admin);
  return res.status(201).json({ id: admin.id, name: admin.name, email: admin.email, createdAt: admin.createdAt });
});

// ---------------------------------------------------------------------------
// Store settings
// ---------------------------------------------------------------------------

const SETTINGS_TEXT_FIELDS = [
  'name',
  'phone',
  'whatsapp',
  'email',
  'about',
  'address',
  'googleAnalyticsId',
  'googleTagManagerId',
  'googleSiteVerification',
  'metaPixelId',
  'tiktokPixelId',
] as const;

function withSettingDefaults(settings: Partial<StoreSettings> | null): StoreSettings {
  const merged = { ...DEFAULT_SETTINGS, ...(settings || {}) } as StoreSettings;
  merged.paymentMethods = resolvePaymentMethods(merged);
  return merged;
}

function sanitizePaymentMethods(value: unknown): PaymentMethodSetting[] {
  if (!Array.isArray(value)) throw new HttpError(400, 'Payment methods must be a list.');
  return value.slice(0, 20).map((raw, index) => {
    const method = (raw && typeof raw === 'object' ? raw : {}) as Body;
    const fee = method.deliveryFee;
    return {
      id: text(method.id, 60) || `method-${index + 1}`,
      title: text(method.title, 120) || `Payment method ${index + 1}`,
      label: text(method.label, 120),
      details: Array.isArray(method.details)
        ? method.details.map((d) => text(d, 300)).filter(Boolean).slice(0, 20)
        : [],
      extraTitle: text(method.extraTitle, 120) || undefined,
      extraDetails: Array.isArray(method.extraDetails)
        ? method.extraDetails.map((d) => text(d, 300)).filter(Boolean).slice(0, 20)
        : undefined,
      deliveryFee: fee === null ? null : Math.max(0, Number(fee) || 0),
      paymentStatus: text(method.paymentStatus, 120) || 'Pending',
      orderMethod: text(method.orderMethod, 200) || undefined,
      orderMethodKarachi: text(method.orderMethodKarachi, 200) || undefined,
      orderMethodNationwide: text(method.orderMethodNationwide, 200) || undefined,
      etaKarachi: text(method.etaKarachi, 120) || undefined,
      etaNationwide: text(method.etaNationwide, 120) || undefined,
      enabled: method.enabled !== false,
    };
  });
}

app.get('/api/settings', async (req, res) => {
  let settings = await SettingsModel.findOne().select('-_id -__v -createdAt -updatedAt').lean();
  if (!settings) {
    const created = await SettingsModel.create(DEFAULT_SETTINGS);
    settings = created.toObject();
  }
  const result = withSettingDefaults(settings);
  // The order-notification inbox is only shown to the admin.
  const isAdmin = req.get('authorization') ? !!(await findAdminForRequest(req)) : false;
  if (!isAdmin) delete result.orderNotifyEmail;
  res.json(result);
});

async function sanitizeBlogPosts(value: unknown): Promise<BlogPost[]> {
  if (!Array.isArray(value)) throw new HttpError(400, 'Blog posts must be a list.');
  const posts: BlogPost[] = [];
  for (const [index, raw] of value.slice(0, 30).entries()) {
    const post = (raw && typeof raw === 'object' ? raw : {}) as Body;
    const title = text(post.title, 160);
    if (!title) throw new HttpError(400, `Blog post #${index + 1}: please add a title.`);
    const image = await saveImageDataUrl(text(post.image, 20_000_000));
    if (!image) throw new HttpError(400, `Blog post "${title}": please add a picture.`);
    posts.push({
      id: text(post.id, 60) || `post-${Date.now()}-${index}`,
      title,
      excerpt: text(post.excerpt, 400),
      image,
      category: text(post.category, 60) || 'Wellness',
      readTime: text(post.readTime, 30) || '3 min read',
      content: Array.isArray(post.content)
        ? post.content.map((paragraph) => text(paragraph, 4000)).filter(Boolean).slice(0, 40)
        : [],
    });
  }
  return posts;
}

app.put('/api/settings', requireAdmin, async (req, res) => {
  const body = bodyOf(req);
  const updates: Partial<StoreSettings> = {};

  for (const field of SETTINGS_TEXT_FIELDS) {
    if (field in body) updates[field] = text(body[field], field === 'about' ? 2000 : 300);
  }
  if ('name' in updates && !updates.name) updates.name = DEFAULT_SETTINGS.name;
  if ('logo' in body) updates.logo = await saveImageDataUrl(text(body.logo, 20_000_000)) || '/logo.png';
  if ('customHeadScript' in body) updates.customHeadScript = text(body.customHeadScript, 20_000);
  if ('trackingEnabled' in body) updates.trackingEnabled = body.trackingEnabled !== false;
  if ('quickAddEnabled' in body) updates.quickAddEnabled = body.quickAddEnabled !== false;
  if ('storeHours' in body) {
    const raw = (body.storeHours && typeof body.storeHours === 'object' ? body.storeHours : {}) as Body;
    if (!isValidTime(raw.open) || !isValidTime(raw.close)) {
      return res.status(400).json({ error: 'Please choose a valid opening and closing time.' });
    }
    updates.storeHours = {
      enabled: raw.enabled === true,
      open: raw.open,
      close: raw.close,
      closedNow: raw.closedNow === true,
      closedMessage: text(raw.closedMessage, 200),
    };
  }
  if ('freeShippingThreshold' in body) {
    const threshold = Number(body.freeShippingThreshold);
    if (!Number.isFinite(threshold) || threshold < 0) {
      return res.status(400).json({ error: 'Free shipping threshold must be a positive number.' });
    }
    updates.freeShippingThreshold = threshold;
  }
  if ('paymentMethods' in body) updates.paymentMethods = sanitizePaymentMethods(body.paymentMethods);
  for (const field of ['facebookUrl', 'instagramUrl', 'twitterUrl'] as const) {
    if (!(field in body)) continue;
    const url = text(body[field], 300);
    if (url && !/^https?:\/\/\S+$/i.test(url)) {
      return res.status(400).json({ error: 'Social media links must be full links starting with https://' });
    }
    updates[field] = url;
  }
  if ('addressMapUrl' in body) {
    const url = text(body.addressMapUrl, 500);
    if (url && !/^https:\/\/\S+$/i.test(url)) {
      return res.status(400).json({ error: 'The Google Maps link must be a full link starting with https://' });
    }
    updates.addressMapUrl = url;
  }
  if ('promiseStrip' in body) {
    if (!Array.isArray(body.promiseStrip)) {
      return res.status(400).json({ error: 'The banner strip must be a list of lines.' });
    }
    const lines = body.promiseStrip.slice(0, PROMISE_STRIP_SIZE).map((line: unknown) => text(line, PROMISE_STRIP_MAX_LENGTH));
    while (lines.length < PROMISE_STRIP_SIZE) lines.push('');
    updates.promiseStrip = lines;
  }
  if ('orderNotifyEmail' in body) {
    const email = text(body.orderNotifyEmail, 200).toLowerCase();
    if (email && !isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address for new-order notifications.' });
    }
    updates.orderNotifyEmail = email;
  }
  if ('blogPosts' in body) updates.blogPosts = await sanitizeBlogPosts(body.blogPosts);

  const settings = await SettingsModel.findOneAndUpdate(
    {},
    { $set: updates },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true }
  )
    .select('-_id -__v -createdAt -updatedAt')
    .lean();

  return res.json(withSettingDefaults(settings));
});

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

const CATEGORY_FIELDS = ['name', 'tagline', 'nationwide', 'emoji'] as const;

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function sanitizeCategory(body: Body) {
  const fields = pick(body, CATEGORY_FIELDS);
  const result: Record<string, unknown> = {};
  if ('name' in fields) result.name = text(fields.name, 80);
  if ('tagline' in fields) result.tagline = text(fields.tagline, 200) || 'Fresh and 100% natural';
  if ('nationwide' in fields) result.nationwide = fields.nationwide !== false;
  if ('emoji' in fields) result.emoji = (await saveImageDataUrl(text(fields.emoji, 20_000_000))) || 'coconut';
  return result;
}

function listCategories() {
  return CategoryModel.find().sort({ sortOrder: 1, createdAt: 1 }).select('-_id -__v').lean();
}

app.get('/api/categories', async (_req, res) => {
  res.json(await listCategories());
});

app.post('/api/categories', requireAdmin, async (req, res) => {
  const body = bodyOf(req);
  const category = await sanitizeCategory({ tagline: '', nationwide: true, emoji: 'coconut', ...body });
  if (!category.name) return res.status(400).json({ error: 'Please provide a category name.' });

  let id = slugify(text(body.id, 80)) || slugify(String(category.name)) || `cat-${Date.now()}`;
  if (await CategoryModel.exists({ id })) id = `${id}-${Date.now().toString().slice(-4)}`;

  const last = await CategoryModel.findOne().sort({ sortOrder: -1 }).select('sortOrder').lean();
  const saved = await CategoryModel.create({ ...category, id, sortOrder: (last?.sortOrder ?? -1) + 1 });
  const { _id, __v, ...response } = saved.toObject();
  void _id; void __v;
  res.status(201).json(response);
});

// Saves the full category list (used for reordering).
app.put('/api/categories', requireAdmin, async (req, res) => {
  if (!Array.isArray(req.body)) return res.status(400).json({ error: 'Expected a list of categories.' });

  const operations = [];
  for (const [index, raw] of (req.body as Body[]).entries()) {
    const id = text(raw?.id, 80);
    if (!id) continue;
    const category = await sanitizeCategory(raw);
    operations.push({
      updateOne: {
        filter: { id },
        update: { $set: { ...category, id, sortOrder: index } },
        upsert: true,
      },
    });
  }
  if (operations.length) await CategoryModel.bulkWrite(operations);
  res.json(await listCategories());
});

app.put('/api/categories/:id', requireAdmin, async (req, res) => {
  const updates = await sanitizeCategory(bodyOf(req));
  if ('name' in updates && !updates.name) return res.status(400).json({ error: 'Please provide a category name.' });

  const updated = await CategoryModel.findOneAndUpdate(
    { id: req.params.id },
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  )
    .select('-_id -__v')
    .lean();

  if (!updated) return res.status(404).json({ error: 'Category not found.' });
  return res.json(updated);
});

app.delete('/api/categories/:id', requireAdmin, async (req, res) => {
  const id = req.params.id;
  const deleted = await CategoryModel.findOneAndDelete({ id });
  if (!deleted) return res.status(404).json({ error: 'Category not found.' });

  const result = await ProductModel.updateMany({ categoryId: id }, { $set: { categoryId: 'no-category' } });
  return res.json({ success: true, id, reassignedCount: result.modifiedCount });
});

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

const PRODUCT_FIELDS = [
  'categoryId',
  'name',
  'image',
  'price',
  'originalPrice',
  'unit',
  'badge',
  'description',
  'size',
  'howToUse',
  'benefits',
  'faqs',
  'cityVisibility',
  'allowedCityIds',
  'inStock',
  'variations',
] as const;

const CITY_IDS = new Set<string>(CITIES.map((city) => city.id));

/** Product options (e.g. Size: 500ml / 1 Litre) in a safe, known shape. */
function sanitizeVariations(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 10).flatMap((raw, gi) => {
    const group = (raw && typeof raw === 'object' ? raw : {}) as Body;
    const name = text(group.name, 60);
    const options = (Array.isArray(group.options) ? group.options : []).slice(0, 30).flatMap((rawOption, oi) => {
      const option = (rawOption && typeof rawOption === 'object' ? rawOption : {}) as Body;
      const label = text(option.label, 80);
      if (!label) return [];
      const priceDelta = Math.max(0, Math.round(Number(option.priceDelta) || 0));
      return [{ id: text(option.id, 60) || `o${gi}-${oi}`, label, priceDelta }];
    });
    if (!name || options.length === 0) return [];
    return [{
      id: text(group.id, 60) || `g${gi}`,
      name,
      type: group.type === 'multi' ? 'multi' : 'single',
      required: group.required === true,
      options,
    }];
  });
}

async function sanitizeProduct(body: Body): Promise<Record<string, unknown>> {
  const fields = pick(body, PRODUCT_FIELDS);
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(fields)) {
    if (value === null || value === undefined) {
      result[key] = null; // cleared by the admin
      continue;
    }
    switch (key) {
      case 'price':
      case 'originalPrice': {
        const amount = Number(value);
        if (!Number.isFinite(amount) || amount < 0) throw new HttpError(400, 'Prices must be positive numbers.');
        result[key] = amount;
        break;
      }
      case 'image':
        result.image = await saveImageDataUrl(text(value, 20_000_000));
        break;
      case 'description':
      case 'howToUse':
        result[key] = text(value, 5000);
        break;
      case 'benefits':
        result.benefits = Array.isArray(value) ? value.map((b) => text(b, 300)).filter(Boolean).slice(0, 30) : [];
        break;
      case 'faqs':
        result.faqs = Array.isArray(value)
          ? value
              .map((f) => ({ question: text((f as Body)?.question, 300), answer: text((f as Body)?.answer, 2000) }))
              .filter((f) => f.question && f.answer)
              .slice(0, 30)
          : [];
        break;
      case 'allowedCityIds':
        result.allowedCityIds = Array.isArray(value) ? value.map(String).filter((id) => CITY_IDS.has(id)) : [];
        break;
      case 'cityVisibility':
        if (!['nationwide', 'karachi_only', 'custom'].includes(String(value))) {
          throw new HttpError(400, 'Invalid city visibility option.');
        }
        result.cityVisibility = value;
        break;
      case 'inStock':
        result.inStock = value !== false;
        break;
      case 'variations':
        result.variations = sanitizeVariations(value);
        break;
      default:
        result[key] = text(value, 300);
    }
  }
  return result;
}

app.get('/api/products', async (_req, res) => {
  // Newest products first, so a product the admin just added shows at the top;
  // products added at the same moment keep their original order.
  res.json(await ProductModel.find().sort({ createdAt: -1, _id: 1 }).select('-_id -__v').lean());
});

app.post('/api/products', requireAdmin, async (req, res) => {
  const body = bodyOf(req);
  const product = await sanitizeProduct(body);
  for (const key of Object.keys(product)) if (product[key] === null) delete product[key];

  if (!product.name) return res.status(400).json({ error: 'Please enter a product name.' });
  if (product.price === undefined) return res.status(400).json({ error: 'Please enter a product price.' });
  if (!product.image) return res.status(400).json({ error: 'Please add a product image.' });

  let id = text(body.id, 80) || `p-${Date.now()}`;
  if (await ProductModel.exists({ id })) id = `p-${Date.now()}-${randomBytes(2).toString('hex')}`;

  const saved = await ProductModel.create({
    benefits: [],
    faqs: [],
    cityVisibility: 'karachi_only',
    inStock: true,
    description: '',
    categoryId: 'no-category',
    ...product,
    id,
  });
  const { _id, __v, ...response } = saved.toObject();
  void _id; void __v;
  res.status(201).json(response);
});

app.put('/api/products/:id', requireAdmin, async (req, res) => {
  const updates = await sanitizeProduct(bodyOf(req));
  if ('name' in updates && !updates.name) return res.status(400).json({ error: 'Please enter a product name.' });
  if ('price' in updates && updates.price === null) return res.status(400).json({ error: 'Please enter a product price.' });
  if ('image' in updates && !updates.image) return res.status(400).json({ error: 'Please add a product image.' });

  const updated = await ProductModel.findOneAndUpdate({ id: req.params.id }, toMongoUpdate(updates), {
    returnDocument: 'after',
    runValidators: true,
  })
    .select('-_id -__v')
    .lean();

  if (!updated) return res.status(404).json({ error: 'Product not found.' });
  return res.json(updated);
});

app.delete('/api/products/:id', requireAdmin, async (req, res) => {
  const deleted = await ProductModel.findOneAndDelete({ id: req.params.id });
  if (!deleted) return res.status(404).json({ error: 'Product not found.' });
  return res.json({ success: true, id: req.params.id });
});

// ---------------------------------------------------------------------------
// Hero banners
// ---------------------------------------------------------------------------

const BANNER_FIELDS = ['eyebrow', 'title', 'subtitle', 'price', 'cta', 'ctaCategoryId', 'image', 'align', 'tone'] as const;

async function sanitizeBanner(body: Body) {
  const fields = pick(body, BANNER_FIELDS);
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (key === 'image') result.image = await saveImageDataUrl(text(value, 20_000_000));
    else if (key === 'align') result.align = value === 'left' ? 'left' : 'right';
    else if (key === 'tone') result.tone = ['palm', 'cream', 'coral'].includes(String(value)) ? value : 'palm';
    else if (key === 'ctaCategoryId') {
      // Only an existing category can be linked; anything else falls back to the shop section.
      const categoryId = text(value, 80);
      result.ctaCategoryId = categoryId && (await CategoryModel.exists({ id: categoryId })) ? categoryId : '';
    }
    else result[key] = text(value, 300);
  }
  return result;
}

function listBanners() {
  return BannerModel.find().sort({ sortOrder: 1, createdAt: 1 }).select('-_id -__v').lean();
}

app.get('/api/banners', async (_req, res) => {
  res.json(await listBanners());
});

// Saves the full slider (adds, edits, deletes and order in one call).
app.put('/api/banners', requireAdmin, async (req, res) => {
  if (!Array.isArray(req.body) || req.body.length === 0) {
    return res.status(400).json({ error: 'At least one hero banner is required.' });
  }

  const slides = [];
  for (const [index, raw] of (req.body as Body[]).entries()) {
    const id = text(raw?.id, 80) || `h-${Date.now()}-${index}`;
    const slide = await sanitizeBanner(raw);
    // The price tag is optional (Natura Coco banners may show no price).
    for (const field of ['eyebrow', 'title', 'subtitle', 'cta', 'image'] as const) {
      if (!slide[field]) {
        return res.status(400).json({ error: `Banner #${index + 1}: please fill in the ${field} field.` });
      }
    }
    slides.push({ ...slide, id, sortOrder: index });
  }

  await BannerModel.bulkWrite(
    slides.map((slide) => ({ updateOne: { filter: { id: slide.id }, update: { $set: slide }, upsert: true } }))
  );
  await BannerModel.deleteMany({ id: { $nin: slides.map((slide) => slide.id) } });
  return res.json(await listBanners());
});

app.put('/api/banners/:id', requireAdmin, async (req, res) => {
  const updated = await BannerModel.findOneAndUpdate(
    { id: req.params.id },
    { $set: await sanitizeBanner(bodyOf(req)) },
    { returnDocument: 'after', runValidators: true }
  )
    .select('-_id -__v')
    .lean();

  if (!updated) return res.status(404).json({ error: 'Banner not found.' });
  return res.json(updated);
});

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

const ORDER_STAGES = ['placed', 'prep', 'transit', 'delivered'] as const;

app.get('/api/orders', requireAdmin, async (_req, res) => {
  res.json(await OrderModel.find().select('-_id -__v').sort({ createdAt: -1 }).lean());
});

// Public order status for the customer's confirmation screen (needs the order phone number).
app.get('/api/orders/track/:ref', async (req, res) => {
  const phone = digitsOf(req.query.phone);
  const order = await OrderModel.findOne({ ref: req.params.ref })
    .select('ref stage paymentStatus deliveryFee total eta phone')
    .lean();

  const orderPhone = digitsOf(order?.phone);
  if (!order || phone.length < 7 || orderPhone.slice(-7) !== phone.slice(-7)) {
    return res.status(404).json({ error: 'Order not found.' });
  }
  return res.json({
    ref: order.ref,
    stage: order.stage || 'placed',
    paymentStatus: order.paymentStatus,
    deliveryFee: order.deliveryFee,
    total: order.total,
    eta: order.eta,
  });
});

app.get('/api/orders/:ref', requireAdmin, async (req, res) => {
  const order = await OrderModel.findOne({ ref: req.params.ref }).select('-_id -__v').lean();
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  return res.json(order);
});

async function createOrderWithUniqueRef(order: Omit<OrderDetails, 'ref'>) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const digits = attempt < 4 ? 6 : 8;
    const ref = `NC-${randomInt(10 ** (digits - 1), 10 ** digits)}`;
    try {
      return await OrderModel.create({ ...order, ref });
    } catch (error) {
      if ((error as { code?: number })?.code !== 11000) throw error;
    }
  }
  throw new Error('Could not generate a unique order reference.');
}

app.post('/api/orders', async (req, res) => {
  await enforceRateLimit(
    `orders:${clientIp(req)}`,
    30,
    60 * 60 * 1000,
    'Too many orders from this connection. Please contact the store on WhatsApp.'
  );

  const body = bodyOf(req) as Partial<OrderRequest> & Body;
  const mode = body.mode === 'pickup' ? 'pickup' : 'delivery';
  const pickup = mode === 'pickup' ? PICKUP_LOCATIONS.find((p) => p.id === body.pickupId) ?? PICKUP_LOCATIONS[0] : null;
  // Natura Coco delivers in Karachi only, so every delivery order is a Karachi order.
  const coverage = 'karachi' as const;
  const cityId: CityId | null = mode === 'pickup' ? null : 'karachi';
  const location = { mode, coverage, cityId } as const;

  const customerName = text(body.customerName, 100);
  const phone = text(body.phone, 30);
  const deliveryArea = text(body.deliveryArea, 120);
  const notes = text(body.notes, 1000);
  const address = mode === 'pickup' ? pickup?.address ?? '' : text(body.address, 600);

  if (!customerName) throw new OrderValidationError('Please enter your name.');
  if (!isValidPhone(phone)) throw new OrderValidationError('Please enter a valid phone number (e.g. 03XX XXX XXXX).');
  if (mode === 'delivery' && address.length < 5) throw new OrderValidationError('Please enter your complete delivery address.');
  if (mode === 'delivery' && !deliveryArea) throw new OrderValidationError('Please select your Karachi delivery area.');

  const requestedItems = Array.isArray(body.items) ? body.items : [];
  const productIds = requestedItems.map((item) => String(item?.productId));
  const products = (await ProductModel.find({ id: { $in: productIds } }).lean()) as Product[];
  const items = buildOrderItems(requestedItems, products);

  for (const item of items) {
    const product = products.find((p) => p.id === item.productId)!;
    if (!isProductVisibleInLocation(product, location)) {
      throw new OrderValidationError(`"${product.name}" is not available for your delivery location.`);
    }
  }

  const settings = withSettingDefaults(await SettingsModel.findOne().lean());
  // Outside the store's ordering hours (Pakistan time), no order is accepted.
  if (!isStoreOpen(settings.storeHours)) throw new HttpError(403, storeClosedMessage(settings.storeHours));
  const method = enabledPaymentMethods(settings).find((m) => m.id === body.paymentMethodId);
  if (!method) throw new OrderValidationError('Please choose an available payment method.');

  const isPickup = mode === 'pickup';
  const pricing = computePricing({
    subtotal: cartTotal(items),
    method,
    isPickup,
    freeShippingThreshold: settings.freeShippingThreshold,
    voucherCode: typeof body.voucherCode === 'string' ? body.voucherCode : null,
  });

  const customer = await findCustomerForRequest(req);

  const saved = await createOrderWithUniqueRef({
    mode,
    cityId,
    deliveryArea: deliveryArea || undefined,
    pickup,
    address,
    phone,
    customerName,
    customerEmail: customer?.email || '',
    customerId: customer?.id,
    items,
    itemsTotal: pricing.subtotal,
    discount: pricing.discount,
    voucherCode: pricing.voucherCode || undefined,
    tax: pricing.tax,
    deliveryFee: pricing.deliveryFee,
    total: pricing.total,
    paymentMethod:
      method.orderMethodKarachi ||
      method.orderMethod ||
      method.title ||
      'Payment method',
    paymentMethodId: method.id,
    paymentStatus: method.paymentStatus || 'Pending',
    notes: notes || undefined,
    placedAt: karachiDateTime(),
    eta: isPickup ? pickup?.readyIn || '20–30 min' : method.etaKarachi || 'To be confirmed',
    stage: 'placed',
  });

  if (customer) {
    await CustomerModel.updateOne(
      { id: customer.id },
      {
        $inc: { totalOrders: 1, totalSpent: pricing.total },
        ...(!customer.address && mode === 'delivery' ? { $set: { address } } : {}),
      }
    );
  }

  const { _id, __v, ...response } = saved.toObject();
  void _id; void __v;
  await notifyNewOrder(response as OrderDetails, settings, method);
  return res.status(201).json(response);
});

const ORDER_EDIT_FIELDS = ['stage', 'phone', 'address', 'paymentMethod', 'paymentStatus', 'notes', 'customerName'] as const;

app.put('/api/orders/:ref', requireAdmin, async (req, res) => {
  const fields = pick(bodyOf(req), ORDER_EDIT_FIELDS);
  const updates: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) updates[key] = text(value, key === 'notes' ? 1000 : 600);
  if ('stage' in updates && !ORDER_STAGES.includes(updates.stage as (typeof ORDER_STAGES)[number])) {
    return res.status(400).json({ error: 'Invalid order stage.' });
  }
  if ('phone' in updates && !updates.phone) return res.status(400).json({ error: 'Phone number is required.' });
  if ('address' in updates && !updates.address) return res.status(400).json({ error: 'Address is required.' });

  const updated = await OrderModel.findOneAndUpdate(
    { ref: req.params.ref },
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  )
    .select('-_id -__v')
    .lean();

  if (!updated) return res.status(404).json({ error: 'Order not found.' });
  return res.json(updated);
});

app.put('/api/orders/:ref/status', requireAdmin, async (req, res) => {
  const stage = bodyOf(req).stage;
  if (!ORDER_STAGES.includes(stage as (typeof ORDER_STAGES)[number])) {
    return res.status(400).json({ error: 'Invalid order stage.' });
  }
  const updated = await OrderModel.findOneAndUpdate(
    { ref: req.params.ref },
    { $set: { stage } },
    { returnDocument: 'after', runValidators: true }
  )
    .select('-_id -__v')
    .lean();

  if (!updated) return res.status(404).json({ error: 'Order not found.' });
  return res.json(updated);
});

app.delete('/api/orders/:ref', requireAdmin, async (req, res) => {
  const deleted = await OrderModel.findOneAndDelete({ ref: req.params.ref });
  if (!deleted) return res.status(404).json({ error: 'Order not found.' });
  return res.json({ success: true, ref: req.params.ref });
});

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

const MIN_CUSTOMER_PASSWORD = 6;
const MIN_ADMIN_PASSWORD = 14;

app.get('/api/customers', requireAdmin, async (_req, res) => {
  res.json(await CustomerModel.find().select(CUSTOMER_PUBLIC_FIELDS).sort({ createdAt: -1 }).lean());
});

// Public sign-up, or account creation by an admin (admins may also set status and notes).
app.post('/api/customers', async (req, res) => {
  const isAdmin = !!(await findAdminForRequest(req));
  if (!isAdmin) {
    await enforceRateLimit(
      `signup:${clientIp(req)}`,
      10,
      60 * 60 * 1000,
      'Too many accounts created from this connection. Please try again later.'
    );
  }

  const body = bodyOf(req);
  const name = text(body.name, 100);
  const email = text(body.email, 200).toLowerCase();
  const phone = text(body.phone, 30);
  const password = typeof body.password === 'string' ? body.password.trim() : '';

  if (!name) return res.status(400).json({ error: 'Please enter your full name.' });
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Please provide a valid email address.' });
  if (!isValidPhone(phone)) return res.status(400).json({ error: 'Please provide a valid mobile number (e.g. 03XX XXX XXXX).' });
  if (password.length < MIN_CUSTOMER_PASSWORD) {
    return res.status(400).json({ error: `Password must be at least ${MIN_CUSTOMER_PASSWORD} characters.` });
  }
  if (await CustomerModel.exists({ email })) {
    return res.status(409).json({ error: 'This email is already registered. Please sign in instead.' });
  }

  const saved = await CustomerModel.create({
    id: `cust-${Date.now()}-${randomBytes(2).toString('hex')}`,
    name,
    email,
    phone,
    passwordHash: await bcrypt.hash(password, 12),
    city: text(body.city, 60) || undefined,
    address: text(body.address, 600) || undefined,
    registeredAt: karachiDate(),
    totalOrders: 0,
    totalSpent: 0,
    status: isAdmin && body.status === 'blocked' ? 'blocked' : 'active',
    notes: isAdmin ? text(body.notes, 1000) || undefined : undefined,
    tokenVersion: 0,
  });

  const customer = publicCustomer(saved.toObject());
  if (isAdmin) return res.status(201).json(customer);
  return res.status(201).json({ success: true, customer, token: issueCustomerToken(saved) });
});

app.put('/api/customers/:id', requireAdmin, async (req, res) => {
  const id = req.params.id;
  const body = bodyOf(req);
  const existing = await CustomerModel.findOne({ id }).lean();
  if (!existing) return res.status(404).json({ error: 'Customer not found.' });

  const $set: Record<string, unknown> = {};
  const $inc: Record<string, number> = {};

  if ('name' in body) {
    $set.name = text(body.name, 100);
    if (!$set.name) return res.status(400).json({ error: 'Customer name is required.' });
  }
  if ('email' in body) {
    const email = text(body.email, 200).toLowerCase();
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Please provide a valid email address.' });
    if (await CustomerModel.exists({ email, id: { $ne: id } })) {
      return res.status(409).json({ error: 'This email is already registered.' });
    }
    $set.email = email;
  }
  if ('phone' in body) {
    const phone = text(body.phone, 30);
    if (!isValidPhone(phone)) return res.status(400).json({ error: 'Please provide a valid mobile number.' });
    $set.phone = phone;
  }
  for (const field of ['city', 'address', 'notes'] as const) {
    if (field in body) $set[field] = text(body[field], field === 'notes' ? 1000 : 600);
  }
  if ('status' in body) {
    $set.status = body.status === 'blocked' ? 'blocked' : 'active';
    if ($set.status === 'blocked' && existing.status !== 'blocked') $inc.tokenVersion = 1;
  }
  const password = typeof body.password === 'string' ? body.password.trim() : '';
  if (password) {
    if (password.length < MIN_CUSTOMER_PASSWORD) {
      return res.status(400).json({ error: `Password must be at least ${MIN_CUSTOMER_PASSWORD} characters.` });
    }
    $set.passwordHash = await bcrypt.hash(password, 12);
    $inc.tokenVersion = 1;
  }

  const updated = await CustomerModel.findOneAndUpdate(
    { id },
    { ...(Object.keys($set).length ? { $set } : {}), ...(Object.keys($inc).length ? { $inc } : {}) },
    { returnDocument: 'after', runValidators: true }
  )
    .select(CUSTOMER_PUBLIC_FIELDS)
    .lean();

  return res.json(updated);
});

app.delete('/api/customers/:id', requireAdmin, async (req, res) => {
  const deleted = await CustomerModel.findOneAndDelete({ id: req.params.id });
  if (!deleted) return res.status(404).json({ error: 'Customer not found.' });
  return res.json({ success: true, id: req.params.id });
});

// ---------------------------------------------------------------------------
// Customer authentication (email or mobile number + password)
// ---------------------------------------------------------------------------

app.post('/api/auth/customer-login', async (req, res) => {
  const limitKey = `customer-login:${clientIp(req)}`;
  if (await isRateLimited(limitKey, 20)) {
    return res.status(429).json({ error: 'Too many sign-in attempts. Please try again in 15 minutes.' });
  }

  const body = bodyOf(req);
  const login = text(body.email, 200);
  const password = typeof body.password === 'string' ? body.password.trim() : '';
  if (!login || !password) {
    return res.status(400).json({ error: 'Please enter your email/mobile number and your password.' });
  }

  const digits = digitsOf(login);
  const customer = await CustomerModel.findOne({
    $or: [
      { email: login.toLowerCase() },
      ...(!login.includes('@') && digits.length >= 10 ? [{ phone: { $regex: phoneSuffixRegex(digits) } }] : []),
    ],
  })
    .select('+passwordHash')
    .lean();

  if (!customer || !(await bcrypt.compare(password, customer.passwordHash))) {
    await recordHit(limitKey, 15 * 60 * 1000);
    return res.status(401).json({ error: 'Email/mobile number or password is incorrect.' });
  }
  if (customer.status === 'blocked') {
    return res.status(403).json({ error: 'This customer account has been suspended by the store admin.' });
  }

  await clearHits(limitKey);
  return res.json({ success: true, customer: publicCustomer(customer), token: issueCustomerToken(customer) });
});

app.get('/api/auth/customer-session', async (req, res) => {
  const customer = await findCustomerForRequest(req);
  if (!customer) return res.status(401).json({ valid: false, error: 'Please sign in again.' });
  return res.json({ valid: true, customer: publicCustomer(customer) });
});

async function requireCustomer(req: express.Request, res: express.Response, next: express.NextFunction) {
  const customer = await findCustomerForRequest(req);
  if (!customer) return res.status(401).json({ error: 'Please sign in again.' });
  res.locals.customer = customer;
  return next();
}

// The signed-in customer's own orders ("My Orders").
app.get('/api/auth/customer-orders', requireCustomer, async (_req, res) => {
  const customer = res.locals.customer as CustomerDocument;
  const orders = await OrderModel.find({ $or: [{ customerId: customer.id }, { customerEmail: customer.email }] })
    .select('ref placedAt stage total deliveryFee paymentMethod paymentMethodId paymentStatus eta items.name items.quantity')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  return res.json(
    orders.map(({ _id, ...order }) => {
      void _id;
      return {
        ...order,
        stage: order.stage || 'placed',
        items: (order.items || []).map(({ name, quantity }) => ({ name, quantity })),
      };
    })
  );
});

// The signed-in customer edits their own profile (email stays the same: it is the sign-in).
app.put('/api/auth/customer-profile', requireCustomer, async (req, res) => {
  const customer = res.locals.customer as CustomerDocument;
  const body = bodyOf(req);
  const $set: Record<string, unknown> = {};
  if ('name' in body) {
    $set.name = text(body.name, 100);
    if (!$set.name) return res.status(400).json({ error: 'Please enter your full name.' });
  }
  if ('phone' in body) {
    const phone = text(body.phone, 30);
    if (!isValidPhone(phone)) return res.status(400).json({ error: 'Please provide a valid mobile number (e.g. 03XX XXX XXXX).' });
    $set.phone = phone;
  }
  if ('city' in body) $set.city = text(body.city, 60);
  if ('address' in body) $set.address = text(body.address, 600);

  const updated = await CustomerModel.findOneAndUpdate({ id: customer.id }, { $set }, { returnDocument: 'after', runValidators: true })
    .select(CUSTOMER_PUBLIC_FIELDS)
    .lean();
  return res.json({ success: true, customer: updated });
});

// The signed-in customer changes their password (needs the current one). Other devices are signed out.
app.put('/api/auth/customer-password', requireCustomer, async (req, res) => {
  const customer = res.locals.customer as CustomerDocument;
  const limitKey = `customer-password:${customer.id}`;
  if (await isRateLimited(limitKey, 10)) {
    return res.status(429).json({ error: 'Too many attempts. Please try again in 15 minutes.' });
  }
  const body = bodyOf(req);
  const current = typeof body.currentPassword === 'string' ? body.currentPassword.trim() : '';
  const next = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
  const full = await CustomerModel.findOne({ id: customer.id }).select('+passwordHash').lean();
  if (!full || !current || !(await bcrypt.compare(current, full.passwordHash))) {
    await recordHit(limitKey, 15 * 60 * 1000);
    return res.status(400).json({ error: 'Your current password is not correct.' });
  }
  if (next.length < MIN_CUSTOMER_PASSWORD) {
    return res.status(400).json({ error: `New password must be at least ${MIN_CUSTOMER_PASSWORD} characters.` });
  }
  const updated = await CustomerModel.findOneAndUpdate(
    { id: customer.id },
    { $set: { passwordHash: await bcrypt.hash(next, 12) }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' }
  ).lean();
  await clearHits(limitKey);
  return res.json({ success: true, token: issueCustomerToken(updated!), message: 'Your password has been changed.' });
});

// The signed-in admin changes their own password. Other signed-in admin sessions end.
app.put('/api/auth/admin-password', requireAdmin, async (req, res) => {
  const admin = res.locals.admin as { id: string };
  const limitKey = `admin-password:${admin.id}`;
  if (await isRateLimited(limitKey, 10)) {
    return res.status(429).json({ error: 'Too many attempts. Please try again in 15 minutes.' });
  }
  const body = bodyOf(req);
  const current = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const next = typeof body.newPassword === 'string' ? body.newPassword : '';
  const full = await AdminModel.findOne({ id: admin.id }).select('+passwordHash').lean();
  if (!full || !current || !(await bcrypt.compare(current, full.passwordHash))) {
    await recordHit(limitKey, 15 * 60 * 1000);
    return res.status(400).json({ error: 'Your current password is not correct.' });
  }
  if (next.length < MIN_ADMIN_PASSWORD) {
    return res.status(400).json({ error: `New password must be at least ${MIN_ADMIN_PASSWORD} characters.` });
  }
  if (next === current) return res.status(400).json({ error: 'Please choose a password different from the current one.' });
  const updated = await AdminModel.findOneAndUpdate(
    { id: admin.id },
    { $set: { passwordHash: await bcrypt.hash(next, 12) }, $inc: { tokenVersion: 1 } },
    { returnDocument: 'after' }
  ).lean();
  await clearHits(limitKey);
  return res.json({ success: true, token: issueAdminToken(updated!), message: 'Admin password changed.' });
});

// ---------------------------------------------------------------------------
// Password reset with emailed 6-digit codes
// ---------------------------------------------------------------------------

function smtpConfigured(): boolean {
  return !!(process.env.SMTP_USER && process.env.SMTP_PASS);
}

function mailTransport() {
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  if (!smtpUser || !smtpPass) throw new Error('SMTP credentials are not configured.');
  const smtpPort = Number(process.env.SMTP_PORT) || 587;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });
}

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const rupees = (amount: number) => `Rs. ${Math.round(amount || 0).toLocaleString('en-PK')}`;

function orderEmailHtml(order: OrderDetails, heading: string, intro: string, extra = ''): string {
  const row = (label: string, value: string, bold = false) =>
    `<tr><td style="padding:4px 0;color:#4a5568">${label}</td><td style="padding:4px 0;text-align:right;color:#1a4d2e;${bold ? 'font-weight:bold' : ''}">${value}</td></tr>`;
  const items = order.items
    .map((item) => {
      const options = item.variations?.length ? ` (${item.variations.map((v) => escapeHtml(v.label)).join(', ')})` : '';
      return row(`${item.quantity} × ${escapeHtml(item.name)}${options}`, rupees(cartItemLineTotal(item)));
    })
    .join('');
  const fee = order.deliveryFee > 0 ? rupees(order.deliveryFee) : order.paymentMethodId === 'bykea' ? 'Confirmed after order' : 'Free';
  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#faf9f6">
      <h2 style="color:#1a4d2e;margin:0 0 6px">${escapeHtml(heading)}</h2>
      <p style="color:#4a5568;font-size:14px;margin:0 0 16px">${intro}</p>
      <p style="font-size:14px;color:#1a4d2e;margin:0 0 12px"><strong>Order ${escapeHtml(order.ref)}</strong> · ${escapeHtml(order.placedAt)}</p>
      <table style="width:100%;font-size:14px;border-collapse:collapse">
        ${items}
        <tr><td colspan="2" style="border-top:1px solid #e2e8f0"></td></tr>
        ${order.discount ? row('Discount', '- ' + rupees(order.discount)) : ''}
        ${order.tax > 0 ? row('GST', rupees(order.tax)) : ''}
        ${row('Delivery', fee)}
        ${row('Total', rupees(order.total), true)}
      </table>
      <p style="font-size:14px;color:#1a4d2e;margin:16px 0 4px"><strong>Customer:</strong> ${escapeHtml(order.customerName)} · ${escapeHtml(order.phone)}</p>
      <p style="font-size:14px;color:#1a4d2e;margin:0 0 4px"><strong>${order.mode === 'pickup' ? 'Pickup' : 'Address'}:</strong> ${escapeHtml(order.address)}</p>
      <p style="font-size:14px;color:#1a4d2e;margin:0 0 4px"><strong>Payment:</strong> ${escapeHtml(order.paymentMethod)} — ${escapeHtml(order.paymentStatus)}</p>
      ${order.notes ? `<p style="font-size:14px;color:#1a4d2e;margin:0 0 4px"><strong>Notes:</strong> ${escapeHtml(order.notes)}</p>` : ''}
      ${extra}
    </div>`;
}

/**
 * Emails the store about every new order, and the customer when they are signed in.
 * Never blocks or fails the order: waits at most a few seconds, then gives up quietly.
 */
async function notifyNewOrder(order: OrderDetails, settings: StoreSettings, method: PaymentMethodSetting) {
  if (!smtpConfigured()) return;
  try {
    const transport = mailTransport();
    const from = `"Natura Coco" <${process.env.SMTP_USER}>`;
    const storeInbox = settings.orderNotifyEmail || process.env.SMTP_USER!;
    const jobs = [
      transport.sendMail({
        from,
        to: storeInbox,
        subject: `New order ${order.ref} — ${rupees(order.total)} (${order.customerName})`,
        html: orderEmailHtml(order, 'New order received', 'A customer just placed this order on the website. Open the admin panel to process it.'),
      }),
    ];
    if (order.customerEmail) {
      // International form for Pakistani numbers: 0322… becomes 92322…
      const whatsapp = digitsOf(settings.whatsapp || settings.phone).replace(/^0/, '92');
      const advance =
        method.id === 'bykea'
          ? `<div style="margin-top:16px;padding:12px;border-radius:12px;background:#fffbeb;border:1px solid #fde68a;font-size:13px;color:#78350f">
               <strong>Advance payment needed.</strong> Please pay the order total online and send the payment screenshot on WhatsApp${whatsapp ? ` (+${whatsapp})` : ''} with your order number.
               ${method.extraDetails?.length ? `<br><br><strong>${escapeHtml(method.extraTitle || 'Bank Details:')}</strong><br>${method.extraDetails.map(escapeHtml).join('<br>')}` : ''}
             </div>`
          : '';
      jobs.push(
        transport.sendMail({
          from,
          to: order.customerEmail,
          subject: `Your Natura Coco order ${order.ref}`,
          html: orderEmailHtml(order, 'Thank you for your order!', 'We have received your order and will confirm it shortly.', advance),
        })
      );
    }
    const outcome = await Promise.race([
      Promise.allSettled(jobs),
      new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 8000)),
    ]);
    if (outcome === 'timeout') console.warn(`Order ${order.ref}: notification email is taking too long, continuing.`);
    else outcome.forEach((r) => r.status === 'rejected' && console.error(`Order ${order.ref}: email failed:`, r.reason));
  } catch (error) {
    console.error(`Order ${order.ref}: could not send notification emails:`, error);
  }
}

async function sendVerificationEmail(toEmail: string, otpCode: string): Promise<void> {
  await mailTransport().sendMail({
    from: `"Natura Coco Fresh" <${process.env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Your Natura Coco Password Reset Verification Code',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #faf9f6;">
        <h2 style="color: #1a4d2e; margin-bottom: 8px;">Natura Coco - Account Security</h2>
        <p style="color: #4a5568; font-size: 14px;">Here is your 6-digit verification code to reset your account password:</p>
        <div style="background: #ffffff; border: 2px dashed #166534; padding: 18px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #166534; border-radius: 12px; margin: 20px 0;">
          ${otpCode}
        </div>
        <p style="color: #718096; font-size: 12px; line-height: 1.5;">This code will expire in 10 minutes. If you did not initiate this request, please safely ignore this email.</p>
      </div>
    `,
  });
}

function hashOtp(email: string, otp: string): string {
  return createHmac('sha256', tokenSecret).update(`${email}:${otp}`).digest('hex');
}

app.post('/api/auth/forgot-password/request-otp', async (req, res) => {
  const body = bodyOf(req);
  const email = text(body.email, 200).toLowerCase();
  const role = body.role === 'admin' ? 'admin' : 'customer';
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });

  await enforceRateLimit(`otp-ip:${clientIp(req)}`, 10, 60 * 60 * 1000, 'Too many reset requests. Please try again later.');
  await enforceRateLimit(`otp-email:${role}:${email}`, 1, 60 * 1000, 'Please wait one minute before requesting another code.');

  const accountExists =
    role === 'admin' ? await AdminModel.exists({ email }) : await CustomerModel.exists({ email });

  // The same answer is returned whether or not the account exists, so the form
  // cannot be used to discover registered email addresses.
  const message = `If an account exists for ${email}, a 6-digit verification code has been sent. Please check your inbox and spam folder.`;
  if (!accountExists) return res.json({ success: true, message });

  const otp = randomInt(100000, 1000000).toString();
  await PasswordResetModel.findOneAndUpdate(
    { email, role },
    { $set: { otpHash: hashOtp(email, otp), attempts: 0, expiresAt: new Date(Date.now() + 10 * 60 * 1000) } },
    { upsert: true }
  );

  try {
    await sendVerificationEmail(email, otp);
  } catch (error) {
    console.error('[EMAIL ERROR] OTP email dispatch failed:', error);
    await PasswordResetModel.deleteOne({ email, role });
    return res.status(500).json({ error: 'Unable to send verification email. Please try again later.' });
  }

  return res.json({ success: true, message });
});

app.post('/api/auth/forgot-password/verify-reset', async (req, res) => {
  const body = bodyOf(req);
  const email = text(body.email, 200).toLowerCase();
  const otp = text(body.otp, 10);
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
  const role = body.role === 'admin' ? 'admin' : 'customer';

  if (!isValidEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (!/^\d{6}$/.test(otp)) return res.status(400).json({ error: 'Please enter the 6-digit code from your email.' });
  if (!newPassword) return res.status(400).json({ error: 'Please enter a new password.' });
  const minLength = role === 'admin' ? MIN_ADMIN_PASSWORD : MIN_CUSTOMER_PASSWORD;
  if (newPassword.length < minLength) {
    return res.status(400).json({ error: `Password must be at least ${minLength} characters.` });
  }

  const entry = await PasswordResetModel.findOne({ email, role });
  if (!entry || entry.expiresAt.getTime() < Date.now()) {
    return res.status(400).json({ error: 'This code has expired or was not requested for this email. Please request a new code.' });
  }
  if (entry.attempts >= 5) {
    await entry.deleteOne();
    return res.status(400).json({ error: 'Too many incorrect attempts. Please request a new code.' });
  }

  const expected = Buffer.from(entry.otpHash, 'hex');
  const supplied = Buffer.from(hashOtp(email, otp), 'hex');
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    entry.attempts += 1;
    await entry.save();
    return res.status(400).json({ error: `The code you entered is not correct. You have ${Math.max(0, 5 - entry.attempts)} attempt(s) left.` });
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const update = { $set: { passwordHash }, $inc: { tokenVersion: 1 } };
  const updated =
    role === 'admin'
      ? await AdminModel.findOneAndUpdate({ email }, update)
      : await CustomerModel.findOneAndUpdate({ email }, update);

  await entry.deleteOne();
  if (!updated) return res.status(404).json({ error: 'No account was found with this email address.' });

  return res.json({
    success: true,
    message:
      role === 'admin'
        ? 'Admin password has been reset successfully!'
        : 'Your password has been reset successfully! You can now sign in.',
  });
});

// ---------------------------------------------------------------------------
// Factory reset of the catalog (products + categories)
// ---------------------------------------------------------------------------

app.post('/api/reset', requireAdmin, async (_req, res) => {
  const session = await ProductModel.db.startSession();
  try {
    await session.withTransaction(async () => {
      await ProductModel.deleteMany({}, { session });
      // One shared timestamp keeps the catalog in its original order
      // (the product list is sorted newest first).
      const seededAt = new Date();
      await ProductModel.insertMany(
        INITIAL_PRODUCTS.map((product) => ({ ...product, createdAt: seededAt, updatedAt: seededAt })),
        { session, timestamps: false }
      );
      await CategoryModel.deleteMany({}, { session });
      await CategoryModel.insertMany(
        CATEGORIES.map((category, index) => ({ ...category, sortOrder: index })),
        { session }
      );
    });
    return res.json({ success: true, message: 'Products and categories restored to factory defaults.' });
  } finally {
    await session.endSession();
  }
});

// ---------------------------------------------------------------------------
// API fallbacks
// ---------------------------------------------------------------------------

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(err);
  // Never keep an error answer at the edge.
  res.removeHeader('Vercel-CDN-Cache-Control');
  const error = err as { status?: number; type?: string; code?: number; name?: string; message?: string };

  if (err instanceof HttpError || err instanceof ImageUploadError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err instanceof OrderValidationError) {
    return res.status(400).json({ error: err.message });
  }
  if (error?.type === 'entity.too.large' || error?.status === 413) {
    return res.status(413).json({ error: 'Uploaded image or request is too large. Please use a smaller photo.' });
  }
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid request data.' });
  }
  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    return res.status(400).json({ error: 'Some of the submitted information is invalid. Please check and try again.' });
  }
  if (error?.code === 11000) {
    return res.status(409).json({ error: 'This record already exists.' });
  }

  console.error('Unhandled API error:', err);
  return res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
});

// ---------------------------------------------------------------------------
// Front-end (Vite in development, built files in production)
// ---------------------------------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, host: '0.0.0.0', port: PORT },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    // Express 5 syntax for "every other path" (SPA fallback).
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  await initDatabase();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`> Natura Coco server running on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((error) => {
    console.error('Server failed to start:', error);
    process.exit(1);
  });
}

export default app;
