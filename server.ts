import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import bcrypt from 'bcryptjs';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

import { CATEGORIES, BRAND, PICKUP_LOCATIONS } from './src/data.ts';
import type { StoreSettings } from './src/types.ts';
import { saveImageDataUrl } from './server/images.ts';
import { DEFAULT_PAYMENT_METHODS } from './src/paymentMethods.ts';
import connectDB from './server/db';
import ProductModel from './server/models/Product';
import CategoryModel from './server/models/Category';
import BannerModel from './server/models/Banner';
import CustomerModel from './server/models/Customer';
import OrderModel from './server/models/Order';
import AdminModel from './server/models/Admin';
import SettingsModel from './server/models/Settings';
import { INITIAL_PRODUCTS } from './src/seedData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnvironmentFile() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
    process.env[match[1]] = value;
  }
}

loadEnvironmentFile();

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');

// In-memory OTP cache for password resets (email -> { otp, expiresAt, role })
const otpStore = new Map<string, { otp: string; expiresAt: number; role: 'admin' | 'customer' }>();

// Real Email Dispatch helper

 // Real Email Dispatch helper
async function sendVerificationEmail(
  toEmail: string,
  otpCode: string
): Promise<void> {
  const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
  const smtpPort = Number(process.env.SMTP_PORT) || 587;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpUser || !smtpPass) {
    throw new Error('SMTP credentials are not configured.');
  }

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

  console.log(`[EMAIL DISPATCH] Verification email sent to ${toEmail}`);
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
  paymentMethods: DEFAULT_PAYMENT_METHODS,
  googleAnalyticsId: '',
  googleTagManagerId: '',
  googleSiteVerification: '',
  metaPixelId: '',
  tiktokPixelId: '',
  customHeadScript: '',
  trackingEnabled: true,
};

const adminTokenSecret = process.env.ADMIN_TOKEN_SECRET || randomBytes(48).toString('base64url');

async function ensureAdminSetup(): Promise<void> {
  const existingAdmin = await AdminModel.findOne()
    .select('_id')
    .lean();

  if (existingAdmin) return;

  const email = (process.env.ADMIN_EMAIL || 'admin@naturacoco.pk')
    .trim()
    .toLowerCase();

  const generatedPassword = !process.env.ADMIN_INITIAL_PASSWORD;

  if (generatedPassword && process.env.NODE_ENV === 'production') {
    throw new Error(
      'Set ADMIN_INITIAL_PASSWORD before starting production for the first time.'
    );
  }

  if (
    !generatedPassword &&
    process.env.ADMIN_INITIAL_PASSWORD!.length < 14
  ) {
    throw new Error('ADMIN_INITIAL_PASSWORD must be at least 14 characters.');
  }

  const password =
    process.env.ADMIN_INITIAL_PASSWORD ||
    randomBytes(24).toString('base64url');

  const admin = {
    id: 'admin-' + randomBytes(8).toString('hex'),
    name: 'Store Admin',
    email,
    passwordHash: await bcrypt.hash(password, 12),
    createdAt: new Date().toISOString(),
    tokenVersion: 0,
  };

  await AdminModel.create(admin);

  if (generatedPassword) {
    console.log(`Initial admin account: ${email}`);
    console.log(`One-time initial admin password: ${password}`);
    console.log('Save this password securely. It will not be shown again.');
  }
}

let databaseReady: Promise<void> | null = null;

app.use('/api', async (_req, res, next) => {
  try {
    if (!databaseReady) {
      databaseReady = (async () => {
        await connectDB();
        await ensureAdminSetup();
      })().catch((error) => {
        databaseReady = null;
        throw error;
      });
    }

    await databaseReady;
    next();
  } catch (error) {
    console.error('API database initialization failed:', error);
    res.status(503).json({ error: 'Database connection unavailable.' });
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

  const expectedSignature = createHmac('sha256', adminTokenSecret)
    .update(encoded)
    .digest();

  let actualSignature: Buffer;

  try {
    actualSignature = Buffer.from(suppliedSignature, 'base64url');
  } catch {
    return null;
  }

  if (
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as AdminSessionPayload;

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

async function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ')
    ? authorization.slice(7)
    : '';

  const session = verifyAdminToken(token);

  if (!session) {
    return res.status(401).json({
      error: 'Admin sign-in required. Please sign in again.',
    });
  }

  try {
    const admin = await AdminModel.findOne({
      id: session.sub,
      email: session.email,
    })
      .select('tokenVersion')
      .lean();

    if (!admin || (admin.tokenVersion || 0) !== session.ver) {
      return res.status(401).json({
        error: 'Admin sign-in required. Please sign in again.',
      });
    }

    return next();
  } catch (error) {
    console.error('Admin session verification failed:', error);

    return res.status(500).json({
      error: 'Unable to verify admin session.',
    });
  }
}

const adminLoginAttempts = new Map<string, { count: number; resetAt: number }>();

// --- API ROUTES ---


app.post('/api/auth/admin-login', async (req, res) => {
  const address = req.ip || 'unknown';
  const now = Date.now();
  const attempts = adminLoginAttempts.get(address);

  if (attempts && attempts.resetAt > now && attempts.count >= 10) {
    return res.status(429).json({
      error: 'Too many sign-in attempts. Try again in 15 minutes.',
    });
  }

  if (!attempts || attempts.resetAt <= now) {
    adminLoginAttempts.set(address, {
      count: 0,
      resetAt: now + 15 * 60 * 1000,
    });
  }

  try {
    const login = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const adminCount = await AdminModel.countDocuments();

    const admin =
      login === 'admin' && adminCount === 1
        ? await AdminModel.findOne().select('+passwordHash').lean()
        : await AdminModel.findOne({ email: login })
            .select('+passwordHash')
            .lean();

    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      const current = adminLoginAttempts.get(address)!;
      current.count += 1;

      return res.status(401).json({
        error: 'Email or password is incorrect.',
      });
    }

    adminLoginAttempts.delete(address);

    const adminAccount: AdminAccount = {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      passwordHash: admin.passwordHash,
      createdAt: admin.createdAt,
      tokenVersion: admin.tokenVersion || 0,
    };

    return res.json({
      success: true,
      token: issueAdminToken(adminAccount),
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
      },
    });
  } catch (error) {
    console.error('Admin login failed:', error);

    return res.status(500).json({
      error: 'Unable to sign in. Please try again.',
    });
  }
});



app.get('/api/auth/admin-session', requireAdmin, async (req, res) => {
  const token = (req.get('authorization') || '').slice(7);
  const session = verifyAdminToken(token);

  if (!session) {
    return res.status(401).json({
      valid: false,
      admin: null,
    });
  }

  try {
    const admin = await AdminModel.findOne({
      id: session.sub,
      email: session.email,
    })
      .select('id name email')
      .lean();

    if (!admin) {
      return res.status(401).json({
        valid: false,
        admin: null,
      });
    }

    return res.json({
      valid: true,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
      },
    });
  } catch (error) {
    console.error('Admin session lookup failed:', error);

    return res.status(500).json({
      valid: false,
      admin: null,
    });
  }
});



app.get('/api/admins', requireAdmin, async (_req, res) => {
  try {
    const admins = await AdminModel.find()
      .select('id name email createdAt')
      .lean();

    return res.json(
      admins.map(({ id, name, email, createdAt }) => ({
        id,
        name,
        email,
        createdAt,
      }))
    );
  } catch (error) {
    console.error('Admin list lookup failed:', error);

    return res.status(500).json({
      error: 'Unable to load admin accounts.',
    });
  }
});



app.post('/api/admins', requireAdmin, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const name = String(req.body.name || 'Store Admin').trim();

  if (!email.includes('@') || password.length < 14) {
    return res.status(400).json({
      error: 'Provide a valid email and a password of at least 14 characters.',
    });
  }

  try {
    const existingAdmin = await AdminModel.findOne({ email }).select('_id');

    if (existingAdmin) {
      return res.status(409).json({
        error: 'An admin account already exists for this email.',
      });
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

    return res.status(201).json({
      id: admin.id,
      name: admin.name,
      email: admin.email,
      createdAt: admin.createdAt,
    });
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        error: 'An admin account already exists for this email.',
      });
    }

    console.error('Admin creation failed:', error);

    return res.status(500).json({
      error: 'Unable to create admin account.',
    });
  }
});



// Health Check
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1y', immutable: true }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: Date.now() });
});

app.post('/api/uploads', requireAdmin, (req, res) => {
  try {
    const dataUrl = String(req.body.dataUrl || '');
    if (!dataUrl) return res.status(400).json({ error: 'Image data is required.' });
    const url = saveImageDataUrl(dataUrl, UPLOAD_DIR);
    if (url === dataUrl) return res.status(400).json({ error: 'Please upload an image file.' });
    return res.status(201).json({ url });
  } catch (err) {
    const status = err instanceof RangeError ? 413 : 400;
    return res.status(status).json({ error: err instanceof Error ? err.message : 'Image upload failed.' });
  }
});

// Store Settings

// Store Settings - MongoDB
app.get('/api/settings', async (_req, res) => {
  try {
    let settings = await SettingsModel.findOne()
      .select('-_id -__v -createdAt -updatedAt')
      .lean();

    if (!settings) {
      const created = await SettingsModel.create(DEFAULT_SETTINGS);
      settings = created.toObject();
    }

    return res.json(settings);
  } catch (error) {
    console.error('Failed to fetch store settings:', error);
    return res.status(500).json({
      error: 'Failed to load store settings.',
    });
  }
});

app.put('/api/settings', requireAdmin, async (req, res) => {
  try {
    const updates = { ...req.body };

    if (typeof updates.logo === 'string') {
      updates.logo = saveImageDataUrl(updates.logo, UPLOAD_DIR);
    }

    const settings = await SettingsModel.findOneAndUpdate(
      {},
      { $set: updates },
      {
        returnDocument: 'after',
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    )
      .select('-_id -__v -createdAt -updatedAt')
      .lean();

    return res.json(settings);
  } catch (error) {
    console.error('Failed to update store settings:', error);
    return res.status(500).json({
      error: 'Failed to save store settings.',
    });
  }
});


// Categories
app.get('/api/categories', async (_req, res) => {
  try {
    const categories = await CategoryModel.find()
      .select('-_id -__v')
      .lean();

    res.json(categories);
  } catch (error) {
    console.error('Failed to fetch categories:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

app.post('/api/categories', requireAdmin, async (req, res) => {
  try {
    const cat = req.body;

    if (typeof cat.emoji === 'string') {
      cat.emoji = saveImageDataUrl(cat.emoji, UPLOAD_DIR);
    }

    if (!cat.id) {
      cat.id = cat.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || ('cat-' + Date.now());
    }

    const existingCategory = await CategoryModel.findOne({ id: cat.id });

    if (existingCategory) {
      cat.id = `${cat.id}-${Date.now().toString().slice(-4)}`;
    }

    const savedCategory = await CategoryModel.create(cat);

    const categoryResponse = savedCategory.toObject();
    delete (categoryResponse as any)._id;
    delete (categoryResponse as any).__v;

    res.status(201).json(categoryResponse);
  } catch (error) {
    console.error('Failed to create category:', error);
    res.status(500).json({ error: 'Failed to create category' });
  }
});

app.put('/api/categories', requireAdmin, async (req, res) => {
  try {
    if (!Array.isArray(req.body)) {
      return res.status(400).json({ error: 'Expected array of categories' });
    }

    const categories = req.body.map((category) => ({
      ...category,
      emoji: typeof category.emoji === 'string'
        ? saveImageDataUrl(category.emoji, UPLOAD_DIR)
        : category.emoji,
    }));

    await CategoryModel.bulkWrite(
      categories.map((category) => ({
        updateOne: {
          filter: { id: category.id },
          update: { $set: category },
          upsert: true,
        },
      }))
    );

    const updatedCategories = await CategoryModel.find()
      .select('-_id -__v')
      .lean();

    res.json(updatedCategories);
  } catch (error) {
    console.error('Failed to update categories:', error);
    res.status(500).json({ error: 'Failed to update categories' });
  }
});

app.put('/api/categories/:id', requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const updates = { ...req.body };

    if (typeof updates.emoji === 'string') {
      updates.emoji = saveImageDataUrl(updates.emoji, UPLOAD_DIR);
    }

    delete updates._id;
    delete updates.__v;

    const updatedCategory = await CategoryModel.findOneAndUpdate(
      { id },
      { ...updates, id },
      { returnDocument: 'after', runValidators: true }
    )
      .select('-_id -__v')
      .lean();

    if (!updatedCategory) {
      return res.status(404).json({ error: 'Category not found' });
    }

    res.json(updatedCategory);
  } catch (error) {
    console.error('Failed to update category:', error);
    res.status(500).json({ error: 'Failed to update category' });
  }
});

app.delete('/api/categories/:id', requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;

    const result = await ProductModel.updateMany(
      { categoryId: id },
      { $set: { categoryId: 'no-category' } }
    );

    const deletedCategory = await CategoryModel.findOneAndDelete({ id });

    if (!deletedCategory) {
      return res.status(404).json({ error: 'Category not found' });
    }

    res.json({
      success: true,
      id,
      reassignedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error('Failed to delete category:', error);
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

// Products
app.get('/api/products', async (_req, res) => {
  try {
    const products = await ProductModel.find()
      .select('-_id -__v')
      .lean();

    res.json(products);
  } catch (error) {
    console.error('Failed to fetch products:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

app.post('/api/products', requireAdmin, async (req, res) => {
  try {
    const newProduct = req.body;

    if (typeof newProduct.image === 'string') {
      newProduct.image = saveImageDataUrl(newProduct.image, UPLOAD_DIR);
    }

    if (!newProduct.id) {
      newProduct.id = 'p-' + Date.now();
    }

    if (!newProduct.benefits) newProduct.benefits = [];
    if (!newProduct.faqs) newProduct.faqs = [];
    if (!newProduct.cityVisibility) newProduct.cityVisibility = 'nationwide';
    if (newProduct.inStock === undefined) newProduct.inStock = true;

    const savedProduct = await ProductModel.create(newProduct);

    const productResponse = savedProduct.toObject();
    delete (productResponse as any)._id;
    delete (productResponse as any).__v;

    res.status(201).json(productResponse);
  } catch (error) {
    console.error('Failed to create product:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// Update Product - MongoDB
app.put('/api/products/:id', requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const updates = { ...req.body };

    if (typeof updates.image === 'string') {
      updates.image = saveImageDataUrl(updates.image, UPLOAD_DIR);
    }

    delete updates._id;
    delete updates.__v;

    const updatedProduct = await ProductModel.findOneAndUpdate(
      { id },
      { ...updates, id },
      { returnDocument: 'after', runValidators: true }
    )
      .select('-_id -__v')
      .lean();

    if (!updatedProduct) {
      return res.status(404).json({ error: 'Product not found' });
    }

    return res.json(updatedProduct);
  } catch (error) {
    console.error('Failed to update product:', error);
    return res.status(500).json({ error: 'Failed to update product' });
  }
});

// Delete Product - MongoDB
app.delete('/api/products/:id', requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;

    const deletedProduct = await ProductModel.findOneAndDelete({ id });

    if (!deletedProduct) {
      return res.status(404).json({ error: 'Product not found' });
    }

    return res.json({ success: true, id });
  } catch (error) {
    console.error('Failed to delete product:', error);
    return res.status(500).json({ error: 'Failed to delete product' });
  }
});

// Banners (Hero slides)
app.get('/api/banners', async (_req, res) => {
  try {
    const banners = await BannerModel.find()
      .select('-_id -__v')
      .lean();

    res.json(banners);
  } catch (error) {
    console.error('Failed to fetch banners:', error);
    res.status(500).json({ error: 'Failed to fetch banners' });
  }
});

app.put('/api/banners', requireAdmin, async (req, res) => {
  try {
    if (!Array.isArray(req.body)) {
      return res.status(400).json({ error: 'Expected array of slides' });
    }

    const banners = req.body.map((slide) => ({
      ...slide,
      image: typeof slide.image === 'string'
        ? saveImageDataUrl(slide.image, UPLOAD_DIR)
        : slide.image,
    }));

    if (banners.length > 0) {
      await BannerModel.bulkWrite(
        banners.map((banner) => ({
          updateOne: {
            filter: { id: banner.id },
            update: { $set: banner },
            upsert: true,
          },
        }))
      );
    }

    await BannerModel.deleteMany({
      id: { $nin: banners.map((banner) => banner.id) },
    });

    const updatedBanners = await BannerModel.find()
      .select('-_id -__v')
      .lean();

    res.json(updatedBanners);
  } catch (error) {
    console.error('Failed to update banners:', error);
    res.status(500).json({ error: 'Failed to update banners' });
  }
});

app.put('/api/banners/:id', requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const updates = { ...req.body };

    if (typeof updates.image === 'string') {
      updates.image = saveImageDataUrl(updates.image, UPLOAD_DIR);
    }

    delete updates._id;
    delete updates.__v;

    const updatedBanner = await BannerModel.findOneAndUpdate(
      { id },
      { ...updates, id },
      { returnDocument: 'after', runValidators: true }
    )
      .select('-_id -__v')
      .lean();

    if (!updatedBanner) {
      return res.status(404).json({ error: 'Banner not found' });
    }

    res.json(updatedBanner);
  } catch (error) {
    console.error('Failed to update banner:', error);
    res.status(500).json({ error: 'Failed to update banner' });
  }
});
// Orders
// Orders
app.get('/api/orders', requireAdmin, async (_req, res) => {
  try {
    const orders = await OrderModel.find()
      .select('-_id -__v')
      .sort({ createdAt: -1 })
      .lean();

    res.json(orders);
  } catch (error) {
    console.error('Failed to fetch orders:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

app.get('/api/orders/:ref', requireAdmin, async (req, res) => {
  try {
    const order = await OrderModel.findOne({ ref: req.params.ref })
      .select('-_id -__v')
      .lean();

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(order);
  } catch (error) {
    console.error('Failed to fetch order:', error);
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const order = { ...req.body };

    if (Array.isArray(order.items)) {
      order.items = order.items.map((item: { image?: string }) => ({
        ...item,
        image:
          typeof item.image === 'string'
            ? saveImageDataUrl(item.image, UPLOAD_DIR)
            : item.image,
      }));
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

    const savedOrder = await OrderModel.create(order);

    // Update matching customer order count and total spent
    const orderTotal = Number(order.total) || 0;
    const cleanOrderPhone = (order.phone || '').replace(/\D/g, '');

    let customer = null;

    if (order.customerId) {
      customer = await CustomerModel.findOne({ id: order.customerId });
    }

    if (!customer && order.customerEmail) {
      customer = await CustomerModel.findOne({
        email: String(order.customerEmail).trim().toLowerCase(),
      });
    }

    if (!customer && cleanOrderPhone.length >= 7) {
      const customers = await CustomerModel.find();

      customer =
        customers.find((c) => {
          const cleanCustPhone = (c.phone || '').replace(/\D/g, '');

          return (
            cleanCustPhone.length >= 7 &&
            (
              cleanOrderPhone.endsWith(cleanCustPhone.slice(-7)) ||
              cleanCustPhone.endsWith(cleanOrderPhone.slice(-7))
            )
          );
        }) || null;
    }

    if (customer) {
      customer.totalOrders = (customer.totalOrders || 0) + 1;
      customer.totalSpent = (customer.totalSpent || 0) + orderTotal;

      if (order.address && !customer.address) {
        customer.address = order.address;
      }

      await customer.save();
    }

    const response = savedOrder.toObject();
    delete (response as any)._id;
    delete (response as any).__v;

    res.status(201).json(response);
  } catch (error) {
    console.error('Failed to create order:', error);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

app.put('/api/orders/:ref', requireAdmin, async (req, res) => {
  try {
    const updates = { ...req.body };

    delete updates._id;
    delete updates.__v;
    delete updates.ref;

    if (Array.isArray(updates.items)) {
      updates.items = updates.items.map((item: { image?: string }) => ({
        ...item,
        image:
          typeof item.image === 'string'
            ? saveImageDataUrl(item.image, UPLOAD_DIR)
            : item.image,
      }));
    }

    const updatedOrder = await OrderModel.findOneAndUpdate(
      { ref: req.params.ref },
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    )
      .select('-_id -__v')
      .lean();

    if (!updatedOrder) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(updatedOrder);
  } catch (error) {
    console.error('Failed to update order:', error);
    res.status(500).json({ error: 'Failed to update order' });
  }
});

app.put('/api/orders/:ref/status', requireAdmin, async (req, res) => {
  try {
    const { stage } = req.body;

    const updatedOrder = await OrderModel.findOneAndUpdate(
      { ref: req.params.ref },
      { $set: { stage } },
      { returnDocument: 'after', runValidators: true }
    )
      .select('-_id -__v')
      .lean();

    if (!updatedOrder) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(updatedOrder);
  } catch (error) {
    console.error('Failed to update order status:', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

app.delete('/api/orders/:ref', requireAdmin, async (req, res) => {
  try {
    const deletedOrder = await OrderModel.findOneAndDelete({
      ref: req.params.ref,
    });

    if (!deletedOrder) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json({ success: true, ref: req.params.ref });
  } catch (error) {
    console.error('Failed to delete order:', error);
    res.status(500).json({ error: 'Failed to delete order' });
  }
});

// --- Customers API ---
app.get('/api/customers', requireAdmin, async (_req, res) => {
  try {
    const customers = await CustomerModel.find()
      .select('-_id -__v -passwordHash')
      .lean();

    res.json(customers);
  } catch (error) {
    console.error('Failed to fetch customers:', error);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

app.post('/api/customers', async (req, res) => {
  try {
    const customer = { ...req.body };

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

    const password = (customer.password || '123456').trim();

    customer.email = (customer.email || '').trim().toLowerCase();
    customer.phone = (customer.phone || '').trim();

    if (!customer.email || !customer.name || !customer.phone) {
      return res.status(400).json({
        error: 'Name, email and phone are required.',
      });
    }

    const existingCustomer = await CustomerModel.findOne({
      email: customer.email,
    });

    if (existingCustomer) {
      return res.status(400).json({
        error: 'This email is already registered.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const savedCustomer = await CustomerModel.create({
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      passwordHash,
      city: customer.city,
      address: customer.address,
      registeredAt: customer.registeredAt,
      totalOrders: customer.totalOrders,
      totalSpent: customer.totalSpent,
      status: customer.status,
      notes: customer.notes,
    });

    const customerResponse = savedCustomer.toObject();
    delete (customerResponse as any)._id;
    delete (customerResponse as any).__v;
    delete (customerResponse as any).passwordHash;

    res.status(201).json(customerResponse);
  } catch (error) {
    console.error('Failed to create customer:', error);
    res.status(500).json({ error: 'Failed to create customer' });
  }
});

app.put('/api/customers/:id', requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    const updates = { ...req.body };

    const existingCustomer = await CustomerModel.findOne({ id });

    if (!existingCustomer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    if (updates.email) {
      updates.email = updates.email.trim().toLowerCase();

      const duplicateEmail = await CustomerModel.findOne({
        email: updates.email,
        id: { $ne: id },
      });

      if (duplicateEmail) {
        return res.status(400).json({
          error: 'This email is already registered.',
        });
      }
    }

    if (updates.phone) {
      updates.phone = updates.phone.trim();
    }

    const newPassword =
      typeof updates.password === 'string'
        ? updates.password.trim()
        : '';

    delete updates.password;
    delete updates.passwordHash;
    delete updates._id;
    delete updates.__v;
    delete updates.id;

    const updateFields: Record<string, unknown> = { ...updates };

    if (newPassword) {
      updateFields.passwordHash = await bcrypt.hash(newPassword, 12);
    }

    const updatedCustomer = await CustomerModel.findOneAndUpdate(
      { id },
      { $set: updateFields },
      { returnDocument: 'after', runValidators: true }
    )
      .select('-_id -__v -passwordHash')
      .lean();

    res.json(updatedCustomer);
  } catch (error) {
    console.error('Failed to update customer:', error);
    res.status(500).json({ error: 'Failed to update customer' });
  }
});

app.delete('/api/customers/:id', requireAdmin, async (req, res) => {
  try {
    const id = req.params.id;

    const deletedCustomer = await CustomerModel.findOneAndDelete({ id });

    if (!deletedCustomer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json({ success: true, id });
  } catch (error) {
    console.error('Failed to delete customer:', error);
    res.status(500).json({ error: 'Failed to delete customer' });
  }
});

// Customer Authentication (Accepts Email or Phone)
app.post('/api/auth/customer-login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email/Mobile and password are required.',
      });
    }

    const loginId = String(email).trim().toLowerCase();
    const rawDigits = String(email).trim().replace(/\D/g, '');

    const customer = await CustomerModel.findOne({
      $or: [
        { email: loginId },
        ...(rawDigits.length >= 7
          ? [{ phone: { $regex: rawDigits.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$' } }]
          : []),
      ],
    }).select('+passwordHash');

    if (!customer) {
      return res.status(404).json({
        error: 'No account found with this email or mobile number.',
      });
    }

    if (customer.status === 'blocked') {
      return res.status(403).json({
        error: 'This customer account has been suspended by store admin.',
      });
    }

    const passwordMatches = await bcrypt.compare(
      String(password).trim(),
      customer.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        error: 'Incorrect password. Please verify and try again.',
      });
    }

    const customerResponse = customer.toObject();
    delete (customerResponse as any)._id;
    delete (customerResponse as any).__v;
    delete (customerResponse as any).passwordHash;

    res.json({ success: true, customer: customerResponse });
  } catch (error) {
    console.error('Customer login failed:', error);
    res.status(500).json({ error: 'Customer login failed' });
  }
});
// OTP-based Forgot Password Flow (Dispatches to Email)
app.post('/api/auth/forgot-password/request-otp', async (req, res) => {
  const { email, role } = req.body; // role: 'admin' | 'customer'
  if (!email) {
    return res.status(400).json({ error: 'Email address is required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();


if (role === 'admin') {
  const adminExists = await AdminModel.exists({
    email: normalizedEmail,
  });

  if (!adminExists) {
    return res.status(404).json({
      error: 'No admin account found with this email address.',
    });
  }
} else {

    const customer = await CustomerModel.findOne({
      email: normalizedEmail,
    });

    if (!customer) {
      return res.status(404).json({
        error: 'No customer account registered with this email.',
      });
    }
  }

  // Generate 6-digit OTP
   // Generate secure 6-digit OTP
  const otp = randomInt(100000, 1000000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000;

  try {
    await sendVerificationEmail(normalizedEmail, otp);

    otpStore.set(normalizedEmail, {
      otp,
      expiresAt,
      role: role === 'admin' ? 'admin' : 'customer',
    });

    return res.json({
      success: true,
      message: `A 6-digit verification code has been dispatched to ${normalizedEmail}. Please check your inbox and spam folder.`,
    });
  } catch (error) {
    console.error('[EMAIL ERROR] OTP email dispatch failed:', error);

    return res.status(500).json({
      error: 'Unable to send verification email. Please try again later.',
    });
  }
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
if (cached.role === 'admin') {
  const passwordHash = await bcrypt.hash(
    String(newPassword).trim(),
    12
  );

  const updatedAdmin = await AdminModel.findOneAndUpdate(
    { email: normalizedEmail },
    {
      $set: { passwordHash },
      $inc: { tokenVersion: 1 },
    },
    { returnDocument: 'after', runValidators: true }
  );

  if (!updatedAdmin) {
    return res.status(404).json({
      error: 'Admin account not found.',
    });
  }

  otpStore.delete(normalizedEmail);

  return res.json({
    success: true,
    message: 'Admin password has been reset successfully!',
  });
} else {

    // Customer password reset in MongoDB
    const passwordHash = await bcrypt.hash(
      String(newPassword).trim(),
      12
    );

    const updatedCustomer = await CustomerModel.findOneAndUpdate(
      { email: normalizedEmail },
      { $set: { passwordHash } },
      { returnDocument: 'after', runValidators: true }
    );

    if (!updatedCustomer) {
      return res.status(404).json({
        error: 'Customer account not found.',
      });
    }

    otpStore.delete(normalizedEmail);

    return res.json({
      success: true,
      message: 'Your password has been reset successfully! You can now sign in.',
    });
  }
});

// Reset Store

// Reset Store - Restore default catalog data in MongoDB
app.post('/api/reset', requireAdmin, async (_req, res) => {
  const session = await ProductModel.db.startSession();

  try {
    await session.withTransaction(async () => {
      await ProductModel.deleteMany({}, { session });
      await ProductModel.insertMany(INITIAL_PRODUCTS, { session });

      await CategoryModel.deleteMany({}, { session });
      await CategoryModel.insertMany(CATEGORIES, { session });
    });

    return res.json({
      success: true,
      message: 'Products and categories restored to factory defaults.',
    });
  } catch (error) {
    console.error('Catalog factory reset failed:', error);

    return res.status(500).json({
      success: false,
      error: 'Unable to reset catalog data. No changes were committed.',
    });
  } finally {
    await session.endSession();
  }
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

  await connectDB();
  await ensureAdminSetup();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`> Natural Coco Fullstack Server running on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
