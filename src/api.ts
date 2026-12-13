import type {
  Category,
  Customer,
  CustomerOrderSummary,
  HeroSlide,
  OrderDetails,
  OrderRequest,
  OrderStage,
  OrderTracking,
  Product,
  StoreSettings,
} from './types';
import { INITIAL_HERO_SLIDES, INITIAL_PRODUCTS } from './seedData';
import { CATEGORIES } from './data';

const BASE_URL = '/api';
export const ADMIN_TOKEN_KEY = 'natura_admin_token_v1';
export const CUSTOMER_TOKEN_KEY = 'natura_customer_token_v1';

// Last good copy of public catalog data, used only when the server cannot be reached.
const CACHE_KEYS = {
  products: 'natura_cache_products_v3',
  categories: 'natura_cache_categories_v3',
  banners: 'natura_cache_banners_v3',
  settings: 'natura_store_settings',
};

// Keys written by older versions (offline queues, local copies of orders/customers).
const LEGACY_KEYS = [
  'natura_products_v2',
  'natura_products_pending_v1',
  'natura_categories_v2',
  'natura_banners_v2',
  'natura_orders_v2',
  'natura_customers_v2',
  'natura_admin_auth',
];

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable or full */
  }
}

(function removeLegacyStorage() {
  for (const key of LEGACY_KEYS) storageSet(key, null);
})();

/** The last catalog this browser loaded, so returning visitors see products instantly. */
export function cachedCatalog() {
  return {
    products: readCache<Product[]>(CACHE_KEYS.products),
    categories: readCache<Category[]>(CACHE_KEYS.categories),
    banners: readCache<HeroSlide[]>(CACHE_KEYS.banners),
  };
}

function readCache<T>(key: string): T | null {
  const raw = storageGet(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: unknown) {
  storageSet(key, JSON.stringify(value));
}

export function hasAdminToken(): boolean {
  return !!storageGet(ADMIN_TOKEN_KEY);
}

export function getCustomerToken(): string | null {
  return storageGet(CUSTOMER_TOKEN_KEY);
}

export function setCustomerToken(token: string | null) {
  storageSet(CUSTOMER_TOKEN_KEY, token);
}

/** Error raised when the API answers with a non-2xx status. */
export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

type AuthMode = 'admin' | 'customer' | 'none';

/** A plain-language message for when the server gives no reason of its own. */
function friendlyError(status: number, auth: AuthMode): string {
  if (status === 401) {
    if (auth === 'admin') return 'Your admin session has expired. Please sign in again.';
    if (auth === 'customer') return 'Your session has expired. Please sign in again.';
    return 'The details you entered are not correct. Please check and try again.';
  }
  if (status === 400 || status === 422) return 'Some details are missing or not valid. Please check the form and try again.';
  if (status === 403) return 'You do not have permission to do this.';
  if (status === 404) return 'This service is not available right now. Please try again in a few minutes.';
  if (status === 409) return 'This record already exists. Please use different details.';
  if (status === 413) return 'The file is too large. Please choose a smaller picture.';
  if (status === 429) return 'Too many attempts. Please wait a few minutes and try again.';
  if (status >= 500) return 'Something went wrong on our side. Please try again in a moment.';
  return 'Something went wrong. Please try again.';
}

async function request<T>(path: string, init: RequestInit & { auth?: AuthMode } = {}): Promise<T> {
  const { auth = 'admin', ...options } = init;
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const token = auth === 'admin' ? storageGet(ADMIN_TOKEN_KEY) : auth === 'customer' ? getCustomerToken() : null;
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { cache: 'no-store', ...options, headers });
  } catch {
    throw new ApiError('Could not reach the server. Please check your internet connection and try again.', 0);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string' && data.error) ||
      friendlyError(response.status, auth);
    throw new ApiError(message, response.status);
  }
  return data as T;
}

function jsonBody(value: unknown): string {
  // `undefined` fields are sent as null so the server can clear them.
  return JSON.stringify(value, (_key, v) => (v === undefined ? null : v));
}

/** Uploads a freshly picked image (data URL) and returns its permanent URL. */
async function persistImage(image?: string): Promise<string | undefined> {
  if (!image?.startsWith('data:image/')) return image;
  const data = await request<{ url: string }>('/uploads', { method: 'POST', body: JSON.stringify({ dataUrl: image }) });
  return data.url;
}

// ---------------------------------------------------------------------------
// Admin authentication
// ---------------------------------------------------------------------------

export async function loginAdmin(email: string, password: string): Promise<{ success: boolean; token?: string; error?: string }> {
  try {
    const data = await request<{ token: string }>('/auth/admin-login', {
      method: 'POST',
      auth: 'none',
      body: JSON.stringify({ email, password }),
    });
    return { success: true, token: data.token };
  } catch (err) {
    return { success: false, error: (err as Error).message || 'Admin sign-in failed.' };
  }
}

export async function validateAdminSession(): Promise<boolean> {
  try {
    const data = await request<{ valid: boolean }>('/auth/admin-session');
    return data.valid === true;
  } catch (err) {
    // Only a definite "not signed in" answer ends the session; network blips do not.
    return !(err instanceof ApiError && err.status === 401);
  }
}

// ---------------------------------------------------------------------------
// Public catalog (cached for offline viewing)
// ---------------------------------------------------------------------------

async function cachedList<T>(path: string, cacheKey: string, fallback: T[]): Promise<T[]> {
  try {
    // The admin's signed-in requests skip the few-seconds edge copy and always see the latest data.
    const data = await request<T[]>(path, { auth: hasAdminToken() ? 'admin' : 'none' });
    if (Array.isArray(data)) {
      writeCache(cacheKey, data);
      return data;
    }
    throw new Error('Unexpected response');
  } catch (err) {
    console.warn(`Could not load ${path}; showing the last saved copy.`, err);
    return readCache<T[]>(cacheKey) ?? fallback;
  }
}

export function fetchProducts(): Promise<Product[]> {
  return cachedList('/products', CACHE_KEYS.products, INITIAL_PRODUCTS);
}

export async function fetchCategories(): Promise<Category[]> {
  const categories = await cachedList('/categories', CACHE_KEYS.categories, CATEGORIES);
  return categories.length > 0 ? categories : CATEGORIES;
}

export async function fetchBanners(): Promise<HeroSlide[]> {
  const banners = await cachedList('/banners', CACHE_KEYS.banners, INITIAL_HERO_SLIDES);
  return banners.length > 0 ? banners : INITIAL_HERO_SLIDES;
}

export async function fetchStoreSettings(): Promise<StoreSettings | null> {
  try {
    const data = await request<StoreSettings>('/settings', { auth: hasAdminToken() ? 'admin' : 'none' });
    writeCache(CACHE_KEYS.settings, data);
    return data;
  } catch {
    return readCache<StoreSettings>(CACHE_KEYS.settings);
  }
}

// ---------------------------------------------------------------------------
// Products (admin)
// ---------------------------------------------------------------------------

export async function createProduct(product: Partial<Product>): Promise<Product> {
  const payload = { ...product, image: await persistImage(product.image) };
  return request<Product>('/products', { method: 'POST', body: jsonBody(payload) });
}

export async function updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
  const payload = 'image' in updates ? { ...updates, image: await persistImage(updates.image) } : updates;
  return request<Product>(`/products/${encodeURIComponent(id)}`, { method: 'PUT', body: jsonBody(payload) });
}

export async function deleteProduct(id: string): Promise<void> {
  await request(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function resetCatalog(): Promise<void> {
  await request('/reset', { method: 'POST' });
}

// ---------------------------------------------------------------------------
// Categories (admin)
// ---------------------------------------------------------------------------

export async function createCategory(category: Category): Promise<Category> {
  const payload = { ...category, emoji: (await persistImage(category.emoji)) || category.emoji };
  return request<Category>('/categories', { method: 'POST', body: JSON.stringify(payload) });
}

export async function saveCategories(categories: Category[]): Promise<Category[]> {
  const payload = await Promise.all(
    categories.map(async (category) => ({ ...category, emoji: (await persistImage(category.emoji)) || category.emoji }))
  );
  return request<Category[]>('/categories', { method: 'PUT', body: JSON.stringify(payload) });
}

export async function updateCategory(id: string, updates: Partial<Category>): Promise<Category> {
  const payload = 'emoji' in updates ? { ...updates, emoji: (await persistImage(updates.emoji)) || updates.emoji } : updates;
  return request<Category>(`/categories/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) });
}

export async function deleteCategory(id: string): Promise<void> {
  await request(`/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Banners (admin)
// ---------------------------------------------------------------------------

export async function saveBanners(slides: HeroSlide[]): Promise<HeroSlide[]> {
  const payload = await Promise.all(
    slides.map(async (slide) => ({ ...slide, image: (await persistImage(slide.image)) || slide.image }))
  );
  return request<HeroSlide[]>('/banners', { method: 'PUT', body: JSON.stringify(payload) });
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export function fetchOrders(): Promise<OrderDetails[]> {
  return request<OrderDetails[]>('/orders');
}

/** Places an order. The server validates it and calculates the final prices. */
export function postOrder(order: OrderRequest): Promise<OrderDetails> {
  return request<OrderDetails>('/orders', { method: 'POST', auth: 'customer', body: JSON.stringify(order) });
}

export async function trackOrder(ref: string, phone: string): Promise<OrderTracking | null> {
  try {
    return await request<OrderTracking>(
      `/orders/track/${encodeURIComponent(ref)}?phone=${encodeURIComponent(phone)}`,
      { auth: 'none' }
    );
  } catch {
    return null;
  }
}

export function updateOrder(ref: string, updates: Partial<OrderDetails>): Promise<OrderDetails> {
  return request<OrderDetails>(`/orders/${encodeURIComponent(ref)}`, { method: 'PUT', body: JSON.stringify(updates) });
}

export function updateOrderStatus(ref: string, stage: OrderStage): Promise<OrderDetails> {
  return request<OrderDetails>(`/orders/${encodeURIComponent(ref)}/status`, {
    method: 'PUT',
    body: JSON.stringify({ stage }),
  });
}

export async function deleteOrder(ref: string): Promise<void> {
  await request(`/orders/${encodeURIComponent(ref)}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Customers (admin)
// ---------------------------------------------------------------------------

export function fetchCustomers(): Promise<Customer[]> {
  return request<Customer[]>('/customers');
}

export function createCustomer(customer: Partial<Customer>): Promise<Customer> {
  return request<Customer>('/customers', { method: 'POST', body: JSON.stringify(customer) });
}

export function updateCustomer(id: string, updates: Partial<Customer>): Promise<Customer> {
  return request<Customer>(`/customers/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(updates) });
}

export async function deleteCustomer(id: string): Promise<void> {
  await request(`/customers/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Customer accounts (storefront)
// ---------------------------------------------------------------------------

export async function registerCustomer(customer: Partial<Customer>): Promise<{ customer: Customer; token: string }> {
  return request<{ customer: Customer; token: string }>('/customers', {
    method: 'POST',
    auth: 'none',
    body: JSON.stringify(customer),
  });
}

export async function loginCustomer(
  email: string,
  password: string
): Promise<{ success: boolean; customer?: Customer; token?: string; error?: string }> {
  try {
    const data = await request<{ customer: Customer; token: string }>('/auth/customer-login', {
      method: 'POST',
      auth: 'none',
      body: JSON.stringify({ email, password }),
    });
    return { success: true, customer: data.customer, token: data.token };
  } catch (err) {
    return { success: false, error: (err as Error).message || 'Login failed' };
  }
}

/** Returns the signed-in customer's latest profile, null if the session ended, or undefined when offline. */
export async function fetchCustomerSession(): Promise<Customer | null | undefined> {
  if (!getCustomerToken()) return null;
  try {
    const data = await request<{ customer: Customer }>('/auth/customer-session', { auth: 'customer' });
    return data.customer;
  } catch (err) {
    return err instanceof ApiError && err.status === 401 ? null : undefined;
  }
}

/** The signed-in customer's own orders, newest first. */
export async function fetchMyOrders(): Promise<CustomerOrderSummary[]> {
  return request<CustomerOrderSummary[]>('/auth/customer-orders', { auth: 'customer' });
}

export async function updateMyProfile(updates: Pick<Partial<Customer>, 'name' | 'phone' | 'city' | 'address'>): Promise<Customer> {
  const data = await request<{ customer: Customer }>('/auth/customer-profile', {
    method: 'PUT',
    auth: 'customer',
    body: JSON.stringify(updates),
  });
  return data.customer;
}

/** Changes the customer's password; keeps this browser signed in with the new session. */
export async function changeMyPassword(currentPassword: string, newPassword: string): Promise<string> {
  const data = await request<{ token: string; message: string }>('/auth/customer-password', {
    method: 'PUT',
    auth: 'customer',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  setCustomerToken(data.token);
  return data.message;
}

/** Changes the admin's password; keeps this browser signed in with the new session. */
export async function changeAdminPassword(currentPassword: string, newPassword: string): Promise<string> {
  const data = await request<{ token: string; message: string }>('/auth/admin-password', {
    method: 'PUT',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  storageSet(ADMIN_TOKEN_KEY, data.token);
  return data.message;
}

// ---------------------------------------------------------------------------
// Password reset
// ---------------------------------------------------------------------------

export async function requestPasswordResetOtp(
  email: string,
  role: 'admin' | 'customer' = 'customer'
): Promise<{ success: boolean; message: string; error?: string }> {
  try {
    const data = await request<{ message: string }>('/auth/forgot-password/request-otp', {
      method: 'POST',
      auth: 'none',
      body: JSON.stringify({ email, role }),
    });
    return { success: true, message: data.message };
  } catch (err) {
    return { success: false, message: (err as Error).message, error: (err as Error).message };
  }
}

export async function verifyOtpAndResetPassword(
  email: string,
  otp: string,
  newPassword: string,
  role: 'admin' | 'customer' = 'customer'
): Promise<{ success: boolean; message: string; error?: string }> {
  try {
    const data = await request<{ message: string }>('/auth/forgot-password/verify-reset', {
      method: 'POST',
      auth: 'none',
      body: JSON.stringify({ email, otp, newPassword, role }),
    });
    return { success: true, message: data.message };
  } catch (err) {
    return { success: false, message: (err as Error).message, error: (err as Error).message };
  }
}

// ---------------------------------------------------------------------------
// Store settings
// ---------------------------------------------------------------------------

export async function updateStoreSettings(settings: Partial<StoreSettings>): Promise<StoreSettings> {
  const payload: Partial<StoreSettings> = 'logo' in settings ? { ...settings, logo: (await persistImage(settings.logo)) || settings.logo } : { ...settings };
  // Blog pictures are uploaded one by one first, so the settings request itself stays small.
  if (payload.blogPosts) {
    payload.blogPosts = await Promise.all(
      payload.blogPosts.map(async (post) => ({ ...post, image: (await persistImage(post.image)) || post.image }))
    );
  }
  const data = await request<StoreSettings>('/settings', { method: 'PUT', body: JSON.stringify(payload) });
  writeCache(CACHE_KEYS.settings, data);
  return data;
}
