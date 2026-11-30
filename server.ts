import './server/env.ts';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import bcrypt from 'bcryptjs';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { INITIAL_PRODUCTS, INITIAL_HERO_SLIDES, INITIAL_CUSTOMERS } from './src/seedData.ts';
import { CATEGORIES, BRAND, PICKUP_LOCATIONS } from './src/data.ts';
import type { OrderDetails, Category, Customer, StoreSettings } from './src/types.ts';
import { migrateImageDataUrls, saveImageDataUrl } from './server/images.ts';
import { cloudStoreEnabled, readCloudStore, uploadImageDataUrl, writeCloudStore } from './server/cloudStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

const DATA_DIR = path.join(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');

// In-memory OTP cache for password resets (email -> { otp, expiresAt, role })
const otpStore = new Map<string, { otp: string; expiresAt: number; role: 'admin' | 'customer' }>();

// Real Email Dispatch helper
async function sendVerificationEmail(toEmail: string, otpCode: string) {
  try {
    const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
    const smtpPort = Number(process.env.SMTP_PORT) || 587;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;

    if (smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: `"Natura Coco Fresh" <${smtpUser}>`,
        to: toEmail,
        subject: `Your Account Verification Code: ${otpCode}`,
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
      console.log(`[EMAIL DISPATCH] Real email sent to ${toEmail}`);
    } else {
      console.log(`[EMAIL DISPATCH] Sent OTP to ${toEmail}. Code: ${otpCode} (Configure SMTP_USER & SMTP_PASS in environment to send via SMTP)`);
    }
  } catch (err) {
    console.error('[EMAIL ERROR] Failed to send email via SMTP:', err);
  }
}

// Ensure data store directory and initial data
interface StoreData {
  products: typeof INITIAL_PRODUCTS;
  banners: typeof INITIAL_HERO_SLIDES;
  categories: Category[];
  customers: Customer[];
  orders: OrderDetails[];
  settings?: StoreSettings;
  admins?: AdminAccount[];
}

interface AdminAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  tokenVersion?: number;
}

interface AdminSessionPayload {
  sub: string;
  email: string;
  exp: number;
  ver: number;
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
  googleAnalyticsId: '',
  googleTagManagerId: '',
  googleSiteVerification: '',
  metaPixelId: '',
  tiktokPixelId: '',
  customHeadScript: '',
  trackingEnabled: true,
};

function loadStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_FILE)) {
      const initial: StoreData = {
        products: INITIAL_PRODUCTS,
        banners: INITIAL_HERO_SLIDES,
        categories: CATEGORIES,
        customers: [],
        orders: [],
        settings: DEFAULT_SETTINGS,
      };
      fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    const loadedCustomers = Array.isArray(parsed.customers)
      ? parsed.customers.filter((c: Customer) => !c.id?.startsWith('cust-10'))
      : [];
    return {
      products: Array.isArray(parsed.products) ? parsed.products : INITIAL_PRODUCTS,
      banners: parsed.banners && parsed.banners.length > 0 ? parsed.banners : INITIAL_HERO_SLIDES,
      categories: parsed.categories && parsed.categories.length > 0 ? parsed.categories : CATEGORIES,
      customers: loadedCustomers,
      orders: parsed.orders || [],
      settings: parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : DEFAULT_SETTINGS,
      admins: Array.isArray(parsed.admins) ? parsed.admins : [],
    };
  } catch (err) {
    console.error('Error loading store, using defaults', err);
    return {
      products: INITIAL_PRODUCTS,
      banners: INITIAL_HERO_SLIDES,
      categories: CATEGORIES,
      customers: [],
      orders: [],
      settings: DEFAULT_SETTINGS,
      admins: [],
    };
  }
}

function saveStore(data: StoreData) {
  if (cloudStoreEnabled) {
    const snapshot = JSON.parse(JSON.stringify(data)) as StoreData;
    pendingCloudWrite = pendingCloudWrite.catch(() => undefined).then(() => writeCloudStore(snapshot));
    return;
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const temporaryFile = `${STORE_FILE}.tmp`;
  try {
    fs.writeFileSync(temporaryFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(temporaryFile, STORE_FILE);
  } catch (err) {
    try {
      if (fs.existsSync(temporaryFile)) fs.unlinkSync(temporaryFile);
    } catch {
      // Preserve the original write error.
    }
    throw err;
  }
}

let store = loadStore();
const adminTokenSecret = process.env.ADMIN_TOKEN_SECRET || randomBytes(48).toString('base64url');
let pendingCloudWrite: Promise<void> = Promise.resolve();
if (!cloudStoreEnabled) {
  const imageMigration = migrateImageDataUrls(store, UPLOAD_DIR);
  if (imageMigration.changed) {
    store = imageMigration.value as StoreData;
    saveStore(store);
    console.log('Migrated Base64 images to public/uploads.');
  }
}

function ensureAdminSetup() {
  let changed = false;
  if (!store.admins?.length) {
    const email = (process.env.ADMIN_EMAIL || 'admin@naturacoco.pk').trim().toLowerCase();
    const generatedPassword = !process.env.ADMIN_INITIAL_PASSWORD;
    if (generatedPassword && process.env.NODE_ENV === 'production') {
      throw new Error('Set ADMIN_INITIAL_PASSWORD before starting production for the first time.');
    }
    if (!generatedPassword && process.env.ADMIN_INITIAL_PASSWORD!.length < 14) {
      throw new Error('ADMIN_INITIAL_PASSWORD must be at least 14 characters.');
    }
    const password = process.env.ADMIN_INITIAL_PASSWORD || randomBytes(24).toString('base64url');
    store.admins = [{
      id: 'admin-' + randomBytes(8).toString('hex'),
      name: 'Store Admin',
      email,
      passwordHash: bcrypt.hashSync(password, 12),
      createdAt: new Date().toISOString(),
      tokenVersion: 0,
    }];
    changed = true;
    if (generatedPassword) {
      console.log(`Initial admin account: ${email}`);
      console.log(`One-time initial admin password: ${password}`);
      console.log('Save this password securely. It will not be shown again.');
    }
  }
  if (changed) saveStore(store);
}

async function persistImage(value: string): Promise<string> {
  if (!value.startsWith('data:image/')) return value;
  return cloudStoreEnabled ? uploadImageDataUrl(value) : saveImageDataUrl(value, UPLOAD_DIR);
}

if (!process.env.VERCEL && !cloudStoreEnabled) ensureAdminSetup();

app.use('/api', async (req, res, next) => {
  if (!process.env.VERCEL && !cloudStoreEnabled) return next();
  if (!cloudStoreEnabled) {
    return res.status(503).json({ error: 'Backend database is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.' });
  }
  if (!process.env.ADMIN_TOKEN_SECRET || process.env.ADMIN_TOKEN_SECRET.length < 32) {
    return res.status(503).json({ error: 'Admin token signing secret is not configured.' });
  }

  try {
    await pendingCloudWrite;
    const current = await readCloudStore<StoreData>();
    if (current) {
      store = current;
      if (!store.admins?.length) ensureAdminSetup();
    } else {
      if (!process.env.ADMIN_INITIAL_PASSWORD || process.env.ADMIN_INITIAL_PASSWORD.length < 14) {
        return res.status(503).json({ error: 'Set ADMIN_INITIAL_PASSWORD (14+ characters) before first backend use.' });
      }
      store = loadStore();
      // Never bootstrap production with a development password hash from the local JSON file.
      store.admins = [];
      ensureAdminSetup();
      await pendingCloudWrite;
    }

    const sendJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const write = pendingCloudWrite;
      void write.then(() => sendJson(body)).catch((error) => {
        console.error('Cloud store write failed:', error);
        if (!res.headersSent) {
          res.status(500);
          sendJson({ error: 'Could not save data. Please retry.' });
        }
      });
      return res;
    }) as typeof res.json;
    next();
  } catch (error) {
    console.error('Cloud store unavailable:', error);
    res.status(503).json({ error: 'Persistent backend is temporarily unavailable.' });
  }
});

function issueAdminToken(admin: AdminAccount) {
  const now = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = { sub: admin.id, email: admin.email, exp: now + 12 * 60 * 60, ver: admin.tokenVersion || 0 };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', adminTokenSecret).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyAdminToken(token: string): AdminSessionPayload | null {
  const [encoded, suppliedSignature, extra] = token.split('.');
  if (!encoded || !suppliedSignature || extra) return null;
  const expectedSignature = createHmac('sha256', adminTokenSecret).update(encoded).digest();
  let actualSignature: Buffer;
  try { actualSignature = Buffer.from(suppliedSignature, 'base64url'); } catch { return null; }
  if (actualSignature.length !== expectedSignature.length || !timingSafeEqual(actualSignature, expectedSignature)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminSessionPayload;
    if (!payload.sub || !payload.email || !Number.isFinite(payload.exp) || payload.exp <= Date.now() / 1000) return null;
    if (!store.admins?.some((admin) => admin.id === payload.sub && admin.email === payload.email && (admin.tokenVersion || 0) === payload.ver)) return null;
    return payload;
  } catch { return null; }
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  const session = verifyAdminToken(token);
  if (!session) return res.status(401).json({ error: 'Admin sign-in required. Please sign in again.' });
  next();
}

const adminLoginAttempts = new Map<string, { count: number; resetAt: number }>();

// --- API ROUTES ---

app.post('/api/auth/admin-login', async (req, res) => {
  const address = req.ip || 'unknown';
  const now = Date.now();
  const attempts = adminLoginAttempts.get(address);
  if (attempts && attempts.resetAt > now && attempts.count >= 10) {
    return res.status(429).json({ error: 'Too many sign-in attempts. Try again in 15 minutes.' });
  }
  if (!attempts || attempts.resetAt <= now) adminLoginAttempts.set(address, { count: 0, resetAt: now + 15 * 60 * 1000 });

  const login = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const admin = login === 'admin' && store.admins?.length === 1
    ? store.admins[0]
    : store.admins?.find((candidate) => candidate.email === login);
  if (!admin || !await bcrypt.compare(password, admin.passwordHash)) {
    const current = adminLoginAttempts.get(address)!;
    current.count += 1;
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }
  adminLoginAttempts.delete(address);
  res.json({
    success: true,
    token: issueAdminToken(admin),
    admin: { id: admin.id, name: admin.name, email: admin.email },
  });
});

app.get('/api/auth/admin-session', requireAdmin, (req, res) => {
  const token = (req.get('authorization') || '').slice(7);
  const session = verifyAdminToken(token)!;
  const admin = store.admins?.find((candidate) => candidate.id === session.sub);
  res.json({ valid: true, admin: admin ? { id: admin.id, name: admin.name, email: admin.email } : null });
});

app.get('/api/admins', requireAdmin, (_req, res) => {
  res.json((store.admins || []).map(({ id, name, email, createdAt }) => ({ id, name, email, createdAt })));
});

app.post('/api/admins', requireAdmin, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const name = String(req.body.name || 'Store Admin').trim();
  if (!email.includes('@') || password.length < 14) {
    return res.status(400).json({ error: 'Provide a valid email and a password of at least 14 characters.' });
  }
  if (store.admins?.some((admin) => admin.email === email)) {
    return res.status(409).json({ error: 'An admin account already exists for this email.' });
  }
  const admin: AdminAccount = {
    id: 'admin-' + randomBytes(8).toString('hex'),
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    createdAt: new Date().toISOString(),
    tokenVersion: 0,
  };
  store.admins = [...(store.admins || []), admin];
  saveStore(store);
  res.status(201).json({ id: admin.id, name: admin.name, email: admin.email, createdAt: admin.createdAt });
});

// Health Check
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1y', immutable: true }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: Date.now() });
});

app.post('/api/uploads', requireAdmin, async (req, res) => {
  try {
    const dataUrl = String(req.body.dataUrl || '');
    if (!dataUrl) return res.status(400).json({ error: 'Image data is required.' });
    const url = await persistImage(dataUrl);
    if (url === dataUrl) return res.status(400).json({ error: 'Please upload an image file.' });
    return res.status(201).json({ url });
  } catch (err) {
    const status = err instanceof RangeError ? 413 : 400;
    return res.status(status).json({ error: err instanceof Error ? err.message : 'Image upload failed.' });
  }
});

// Store Settings
app.get('/api/settings', (_req, res) => {
  res.json(store.settings || DEFAULT_SETTINGS);
});

app.put('/api/settings', requireAdmin, async (req, res) => {
  const updates = { ...req.body };
  if (typeof updates.logo === 'string') updates.logo = await persistImage(updates.logo);
  store.settings = { ...(store.settings || DEFAULT_SETTINGS), ...updates };
  saveStore(store);
  res.json(store.settings);
});

// Categories
app.get('/api/categories', (_req, res) => {
  res.json(store.categories);
});

app.post('/api/categories', requireAdmin, async (req, res) => {
  const cat = req.body;
  if (typeof cat.emoji === 'string') cat.emoji = await persistImage(cat.emoji);
  if (!cat.id) {
    cat.id = cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || ('cat-' + Date.now());
  }
  // Ensure unique ID
  if (store.categories.some((c) => c.id === cat.id)) {
    cat.id = `${cat.id}-${Date.now().toString().slice(-4)}`;
  }
  store.categories.push(cat);
  saveStore(store);
  res.status(201).json(cat);
});

app.put('/api/categories', requireAdmin, async (req, res) => {
  if (Array.isArray(req.body)) {
    store.categories = await Promise.all(req.body.map(async (category) => ({
      ...category,
      emoji: typeof category.emoji === 'string' ? await persistImage(category.emoji) : category.emoji,
    })));
    saveStore(store);
    return res.json(store.categories);
  }
  res.status(400).json({ error: 'Expected array of categories' });
});

app.put('/api/categories/:id', requireAdmin, async (req, res) => {
  const id = req.params.id;
  const index = store.categories.findIndex((c) => c.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Category not found' });
  }
  const updates = { ...req.body };
  if (typeof updates.emoji === 'string') updates.emoji = await persistImage(updates.emoji);
  store.categories[index] = { ...store.categories[index], ...updates, id };
  saveStore(store);
  res.json(store.categories[index]);
});

app.delete('/api/categories/:id', requireAdmin, (req, res) => {
  const id = req.params.id;
  store.categories = store.categories.filter((c) => c.id !== id);
  // Reassign any products in this deleted category to 'no-category' so they are not orphaned
  let reassignedCount = 0;
  store.products = store.products.map((p) => {
    if (p.categoryId === id) {
      reassignedCount++;
      return { ...p, categoryId: 'no-category' };
    }
    return p;
  });
  saveStore(store);
  res.json({ success: true, id, reassignedCount });
});

// Products
app.get('/api/products', (_req, res) => {
  res.json(store.products);
});

app.post('/api/products', requireAdmin, async (req, res) => {
  const newProduct = req.body;
  if (typeof newProduct.image === 'string') newProduct.image = await persistImage(newProduct.image);
  if (!newProduct.id) {
    newProduct.id = 'p-' + Date.now();
  }
  // Ensure default arrays and visibility
  if (!newProduct.benefits) newProduct.benefits = [];
  if (!newProduct.faqs) newProduct.faqs = [];
  if (!newProduct.cityVisibility) newProduct.cityVisibility = 'nationwide';
  if (newProduct.inStock === undefined) newProduct.inStock = true;

  store.products = [newProduct, ...store.products];
  saveStore(store);
  res.status(201).json(newProduct);
});

app.put('/api/products/:id', requireAdmin, async (req, res) => {
  const id = req.params.id;
  const index = store.products.findIndex((p) => p.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Product not found' });
  }
  const updates = { ...req.body };
  if (typeof updates.image === 'string') updates.image = await persistImage(updates.image);
  store.products[index] = { ...store.products[index], ...updates, id };
  saveStore(store);
  res.json(store.products[index]);
});

app.delete('/api/products/:id', requireAdmin, (req, res) => {
  const id = req.params.id;
  store.products = store.products.filter((p) => p.id !== id);
  saveStore(store);
  res.json({ success: true, id });
});

// Banners (Hero slides)
app.get('/api/banners', (_req, res) => {
  res.json(store.banners);
});

app.put('/api/banners', requireAdmin, async (req, res) => {
  if (Array.isArray(req.body)) {
    store.banners = await Promise.all(req.body.map(async (slide) => ({
      ...slide,
      image: typeof slide.image === 'string' ? await persistImage(slide.image) : slide.image,
    })));
    saveStore(store);
    return res.json(store.banners);
  }
  res.status(400).json({ error: 'Expected array of slides' });
});

app.put('/api/banners/:id', requireAdmin, async (req, res) => {
  const id = req.params.id;
  const index = store.banners.findIndex((b) => b.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Banner not found' });
  }
  const updates = { ...req.body };
  if (typeof updates.image === 'string') updates.image = await persistImage(updates.image);
  store.banners[index] = { ...store.banners[index], ...updates, id };
  saveStore(store);
  res.json(store.banners[index]);
});

// Orders
app.get('/api/orders', requireAdmin, (_req, res) => {
  res.json(store.orders);
});

app.get('/api/orders/:ref', requireAdmin, (req, res) => {
  const ref = req.params.ref;
  const order = store.orders.find((o) => o.ref === ref);
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }
  res.json(order);
});

app.post('/api/orders', async (req, res) => {
  const order = req.body;
  if (Array.isArray(order.items)) {
    order.items = await Promise.all(order.items.map(async (item: { image?: string }) => ({
      ...item,
      image: typeof item.image === 'string' ? await persistImage(item.image) : item.image,
    })));
  }
  if (!order.ref) {
    order.ref = 'NC-' + Math.floor(100000 + Math.random() * 900000);
  }
  if (!order.placedAt) {
    order.placedAt = new Date().toLocaleString('en-PK', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
  if (!order.stage) {
    order.stage = 'placed';
  }
  store.orders = [order, ...store.orders];

  // Update customer orders count and total spent
  const orderTotal = Number(order.total) || 0;
  const cleanOrderPhone = (order.phone || '').replace(/\D/g, '');
  const custIndex = store.customers.findIndex((c) => {
    if (order.customerId && c.id === order.customerId) return true;
    if (order.customerEmail && c.email && c.email.toLowerCase() === order.customerEmail.toLowerCase()) return true;
    const cleanCustPhone = (c.phone || '').replace(/\D/g, '');
    if (cleanOrderPhone.length >= 7 && cleanCustPhone.length >= 7) {
      if (cleanOrderPhone.endsWith(cleanCustPhone.slice(-7)) || cleanCustPhone.endsWith(cleanOrderPhone.slice(-7))) {
        return true;
      }
    }
    return false;
  });

  if (custIndex !== -1) {
    store.customers[custIndex].totalOrders = (store.customers[custIndex].totalOrders || 0) + 1;
    store.customers[custIndex].totalSpent = (store.customers[custIndex].totalSpent || 0) + orderTotal;
    if (order.address && !store.customers[custIndex].address) {
      store.customers[custIndex].address = order.address;
    }
  }

  saveStore(store);
  res.status(201).json(order);
});

app.put('/api/orders/:ref', requireAdmin, (req, res) => {
  const ref = req.params.ref;
  const index = store.orders.findIndex((o) => o.ref === ref);
  if (index === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }
  store.orders[index] = { ...store.orders[index], ...req.body, ref };
  saveStore(store);
  res.json(store.orders[index]);
});

app.put('/api/orders/:ref/status', requireAdmin, (req, res) => {
  const ref = req.params.ref;
  const { stage } = req.body;
  const index = store.orders.findIndex((o) => o.ref === ref);
  if (index === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }
  store.orders[index].stage = stage;
  saveStore(store);
  res.json(store.orders[index]);
});

app.delete('/api/orders/:ref', requireAdmin, (req, res) => {
  const ref = req.params.ref;
  store.orders = store.orders.filter((o) => o.ref !== ref);
  saveStore(store);
  res.json({ success: true, ref });
});

// --- Customers API ---
app.get('/api/customers', requireAdmin, (_req, res) => {
  res.json(store.customers);
});

app.post('/api/customers', (req, res) => {
  const customer: Customer = req.body;
  if (!customer.id) {
    customer.id = 'cust-' + Date.now();
  }
  if (!customer.registeredAt) {
    customer.registeredAt = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  if (!customer.status) customer.status = 'active';
  if (customer.totalOrders === undefined) customer.totalOrders = 0;
  if (customer.totalSpent === undefined) customer.totalSpent = 0;

  // Ensure password is not empty
  customer.password = (customer.password && customer.password.trim()) || '123456';
  customer.email = (customer.email || '').trim().toLowerCase();
  customer.phone = (customer.phone || '').trim();

  // Check if email already registered
  const exists = store.customers.some(
    (c) => c.email.trim().toLowerCase() === customer.email
  );
  if (exists) {
    return res.status(400).json({ error: 'This email is already registered.' });
  }

  store.customers = [customer, ...store.customers];
  saveStore(store);
  res.status(201).json(customer);
});

app.put('/api/customers/:id', requireAdmin, (req, res) => {
  const id = req.params.id;
  const index = store.customers.findIndex((c) => c.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Customer not found' });
  }
  const updates = { ...req.body };
  if (updates.email) updates.email = updates.email.trim().toLowerCase();
  if (updates.phone) updates.phone = updates.phone.trim();
  if (updates.password) updates.password = updates.password.trim();

  store.customers[index] = { ...store.customers[index], ...updates, id };
  saveStore(store);
  res.json(store.customers[index]);
});

app.delete('/api/customers/:id', requireAdmin, (req, res) => {
  const id = req.params.id;
  store.customers = store.customers.filter((c) => c.id !== id);
  saveStore(store);
  res.json({ success: true, id });
});

// Customer Authentication (Accepts Email or Phone)
app.post('/api/auth/customer-login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email/Mobile and password are required.' });
  }

  const loginId = email.trim().toLowerCase();
  const rawDigits = email.trim().replace(/\D/g, '');

  const customer = store.customers.find((c) => {
    const custEmail = (c.email || '').trim().toLowerCase();
    const custPhoneDigits = (c.phone || '').trim().replace(/\D/g, '');
    return custEmail === loginId || (rawDigits.length >= 7 && custPhoneDigits === rawDigits);
  });

  if (!customer) {
    return res.status(404).json({ error: 'No account found with this email or mobile number.' });
  }

  if (customer.status === 'blocked') {
    return res.status(403).json({ error: 'This customer account has been suspended by store admin.' });
  }

  const expectedPass = (customer.password || '123456').trim();
  const givenPass = password.trim();

  if (expectedPass !== givenPass) {
    return res.status(401).json({ error: 'Incorrect password. Please verify and try again.' });
  }

  res.json({ success: true, customer });
});

// OTP-based Forgot Password Flow (Dispatches to Email)
app.post('/api/auth/forgot-password/request-otp', async (req, res) => {
  const { email, role } = req.body; // role: 'admin' | 'customer'
  if (!email) {
    return res.status(400).json({ error: 'Email address is required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (role === 'admin') {
    const validAdminEmails = (store.admins || []).map((admin) => admin.email);
    if (!validAdminEmails.includes(normalizedEmail)) {
      return res.status(404).json({ error: 'No admin account found with this email address.' });
    }
  } else {
    const customer = store.customers.find((c) => c.email.trim().toLowerCase() === normalizedEmail);
    if (!customer) {
      return res.status(404).json({ error: 'No customer account registered with this email.' });
    }
  }

  // Generate 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  otpStore.set(normalizedEmail, { otp, expiresAt, role: role || 'customer' });

  // Send real email via nodemailer
  await sendVerificationEmail(normalizedEmail, otp);

  // Return clean response - DO NOT display OTP on page
  res.json({
    success: true,
    message: `A 6-digit verification code has been dispatched to ${normalizedEmail}. Please check your inbox and spam folder.`,
  });
});

app.post('/api/auth/forgot-password/verify-reset', async (req, res) => {
  const { email, otp, newPassword, role } = req.body;
  if (!email || !otp || !newPassword) {
    return res.status(400).json({ error: 'Email, OTP code, and new password are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const cached = otpStore.get(normalizedEmail);

  if (!cached) {
    return res.status(400).json({ error: 'No pending reset code found for this email. Please request a new code.' });
  }

  if (Date.now() > cached.expiresAt) {
    otpStore.delete(normalizedEmail);
    return res.status(400).json({ error: 'Verification code has expired. Please request a new code.' });
  }

  if (cached.otp !== otp.trim()) {
    return res.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
  }

  // OTP is valid, update password
  if (role === 'admin' || cached.role === 'admin') {
    const admin = store.admins?.find((candidate) => candidate.email === normalizedEmail);
    if (!admin) return res.status(404).json({ error: 'Admin account not found.' });
    admin.passwordHash = await bcrypt.hash(String(newPassword).trim(), 12);
    admin.tokenVersion = (admin.tokenVersion || 0) + 1;
    saveStore(store);
    otpStore.delete(normalizedEmail);
    return res.json({ success: true, message: 'Admin password has been reset successfully!' });
  } else {
    // Customer password reset
    const customerIndex = store.customers.findIndex((c) => c.email.toLowerCase() === normalizedEmail);
    if (customerIndex !== -1) {
      store.customers[customerIndex].password = newPassword.trim();
      saveStore(store);
    }
    otpStore.delete(normalizedEmail);
    return res.json({ success: true, message: 'Your password has been reset successfully! You can now sign in.' });
  }
});

// Reset Store
app.post('/api/reset', requireAdmin, (_req, res) => {
  store = {
    products: INITIAL_PRODUCTS,
    banners: INITIAL_HERO_SLIDES,
    categories: CATEGORIES,
    customers: INITIAL_CUSTOMERS,
    orders: [],
    admins: store.admins,
  };
  saveStore(store);
  res.json({ success: true, message: 'Store reset to defaults' });
});

// JSON API error middleware (handles oversized mobile uploads or malformed JSON cleanly)
app.use('/api', (err: { status?: number; type?: string; message?: string }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!err) return next();
  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({ error: 'Uploaded image or request payload is too large. Please use a smaller photo.' });
  }
  if (err.status === 400) {
    return res.status(400).json({ error: 'Invalid request payload.' });
  }
  return res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

// Mount Vite or serve static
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
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    // 0.0.0.0 is the bind address, not a useful browser URL on many systems.
    console.log(`> Natura Coco Fullstack Server running on http://localhost:${PORT}`);
  });
}

export default app;

if (!process.env.VERCEL) startServer();
