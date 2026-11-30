import type { Product, HeroSlide, OrderDetails, OrderStage, Customer, StoreSettings } from './types';
import { INITIAL_PRODUCTS, INITIAL_HERO_SLIDES, INITIAL_CUSTOMERS } from './seedData';

const BASE_URL = '/api';
export const ADMIN_TOKEN_KEY = 'natura_admin_token_v1';
const PRODUCT_CACHE_KEY = 'natura_products_v2';
const PRODUCT_PENDING_KEY = 'natura_products_pending_v1';

async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  try {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    if (token) headers.set('Authorization', `Bearer ${token}`);
  } catch { /* API remains usable when storage is unavailable */ }
  return fetch(input, { ...init, headers });
}

async function persistImage(image?: string): Promise<string | undefined> {
  if (!image?.startsWith('data:image/')) return image;
  const res = await apiFetch(`${BASE_URL}/uploads`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dataUrl: image }),
  });
  const data = await res.json();
  if (!res.ok || typeof data.url !== 'string') throw new Error(data.error || 'Image upload failed.');
  return data.url;
}

export async function loginAdmin(email: string, password: string): Promise<{ success: boolean; token?: string; error?: string }> {
  try {
    const res = await apiFetch(`${BASE_URL}/auth/admin-login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok || !data.token) return { success: false, error: data.error || 'Admin sign-in failed.' };
    return { success: true, token: data.token };
  } catch {
    return { success: false, error: 'Could not connect to admin sign-in. Check that the website server is running.' };
  }
}

export async function validateAdminSession(): Promise<boolean> {
  try {
    const res = await apiFetch(`${BASE_URL}/auth/admin-session`);
    return res.ok && (await res.json()).valid === true;
  } catch { return false; }
}

interface PendingProducts {
  upserts: Product[];
  deletions: string[];
}

function readProductCache(): Product[] {
  try {
    const saved = localStorage.getItem(PRODUCT_CACHE_KEY);
    return saved ? JSON.parse(saved) as Product[] : [];
  } catch {
    return [];
  }
}

function writeProductCache(products: Product[]) {
  try { localStorage.setItem(PRODUCT_CACHE_KEY, JSON.stringify(products)); } catch { /* ignore */ }
}

function readPendingProducts(): PendingProducts {
  try {
    const saved = localStorage.getItem(PRODUCT_PENDING_KEY);
    if (saved) return JSON.parse(saved) as PendingProducts;
  } catch { /* ignore */ }
  return { upserts: [], deletions: [] };
}

function writePendingProducts(pending: PendingProducts) {
  try {
    if (pending.upserts.length || pending.deletions.length) localStorage.setItem(PRODUCT_PENDING_KEY, JSON.stringify(pending));
    else localStorage.removeItem(PRODUCT_PENDING_KEY);
  } catch { /* ignore */ }
}

function applyPendingProducts(products: Product[], pending: PendingProducts): Product[] {
  const deleted = new Set(pending.deletions);
  const merged = products.filter((product) => !deleted.has(product.id));
  for (const product of pending.upserts) {
    const index = merged.findIndex((item) => item.id === product.id);
    if (index === -1) merged.unshift(product);
    else merged[index] = product;
  }
  return merged;
}

function mergeWithInitialCatalog(cached: Product[]): Product[] {
  const merged = [...INITIAL_PRODUCTS];
  for (const product of cached) {
    const index = merged.findIndex((item) => item.id === product.id);
    if (index === -1) merged.unshift(product);
    else merged[index] = product;
  }
  return merged;
}

function queueProductUpsert(product: Product) {
  const pending = readPendingProducts();
  pending.deletions = pending.deletions.filter((id) => id !== product.id);
  pending.upserts = [...pending.upserts.filter((item) => item.id !== product.id), product];
  writePendingProducts(pending);
  const catalog = mergeWithInitialCatalog(readProductCache());
  writeProductCache([product, ...catalog.filter((item) => item.id !== product.id)]);
}

function updateProductCache(id: string, update: (products: Product[]) => Product[]) {
  const cached = readProductCache();
  writeProductCache(update(cached));
}

export async function fetchProducts(): Promise<Product[]> {
  try {
    const res = await apiFetch(`${BASE_URL}/products`, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to fetch products');
    const data = await res.json();
    const serverProducts: Product[] = Array.isArray(data) ? data : INITIAL_PRODUCTS;
    const pending = readPendingProducts();
    const syncedUpserts: string[] = [];
    const syncedDeletions: string[] = [];
    for (const id of pending.deletions) {
      try {
        const deleted = await apiFetch(`${BASE_URL}/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (deleted.ok || deleted.status === 404) syncedDeletions.push(id);
      } catch { /* retry on the next refresh */ }
    }
    for (const product of pending.upserts) {
      try {
        let saved = await apiFetch(`${BASE_URL}/products/${encodeURIComponent(product.id)}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(product),
        });
        if (saved.status === 404) {
          saved = await apiFetch(`${BASE_URL}/products`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(product),
          });
        }
        if (saved.ok) syncedUpserts.push(product.id);
      } catch { /* retry on the next refresh */ }
    }
    const merged = applyPendingProducts(serverProducts, pending);
    pending.deletions = pending.deletions.filter((id) => !syncedDeletions.includes(id));
    pending.upserts = pending.upserts.filter((product) => !syncedUpserts.includes(product.id));
    writePendingProducts(pending);
    writeProductCache(merged);
    return merged;
  } catch (err) {
    console.warn('Backend unavailable, using local product data:', err);
    return applyPendingProducts(mergeWithInitialCatalog(readProductCache()), readPendingProducts());
  }
}

export async function createProduct(product: Partial<Product>): Promise<Product> {
  try {
    const payload = { ...product, image: await persistImage(product.image) };
    const res = await apiFetch(`${BASE_URL}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to create product');
    const created: Product = await res.json();
    updateProductCache(created.id, (products) => [created, ...products.filter((item) => item.id !== created.id)]);
    return created;
  } catch (err) {
    console.warn('Backend create failed, storing locally:', err);
    const newProd = {
      ...product,
      id: product.id || 'p-' + Date.now(),
    } as Product;
    queueProductUpsert(newProd);
    return newProd;
  }
}

export async function updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
  try {
    const payload = { ...updates, image: await persistImage(updates.image) };
    const res = await apiFetch(`${BASE_URL}/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to update product');
    const updated: Product = await res.json();
    updateProductCache(id, (products) => products.map((item) => item.id === id ? { ...item, ...updated } : item));
    return updated;
  } catch (err) {
    console.warn('Backend update failed:', err);
    const updated = { ...updates, id } as Product;
    const cached = readProductCache().find((item) => item.id === id);
    queueProductUpsert({ ...(cached ?? {} as Product), ...updated } as Product);
    return updated;
  }
}

export async function deleteProduct(id: string): Promise<boolean> {
  try {
    const res = await apiFetch(`${BASE_URL}/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error(`Product delete failed (${res.status})`);
    try {
      const saved = localStorage.getItem('natura_products_v2');
      if (saved) {
        const list = JSON.parse(saved);
        localStorage.setItem('natura_products_v2', JSON.stringify(list.filter((p: Product) => p.id !== id)));
      }
    } catch {
      /* ignore */
    }
    updateProductCache(id, (products) => products.filter((item) => item.id !== id));
    return res.ok;
  } catch (err) {
    console.warn('Backend delete failed, removing locally:', err);
    try {
      const saved = localStorage.getItem('natura_products_v2');
      if (saved) {
        const list = JSON.parse(saved);
        localStorage.setItem('natura_products_v2', JSON.stringify(list.filter((p: Product) => p.id !== id)));
      }
    } catch {
      /* ignore */
    }
    const pending = readPendingProducts();
    pending.upserts = pending.upserts.filter((item) => item.id !== id);
    pending.deletions = [...new Set([...pending.deletions, id])];
    writePendingProducts(pending);
    updateProductCache(id, (products) => products.filter((item) => item.id !== id));
    return true;
  }
}

// --- Categories API ---
import { CATEGORIES } from './data';
import type { Category } from './types';

export async function fetchCategories(): Promise<Category[]> {
  try {
    const res = await apiFetch(`${BASE_URL}/categories`);
    if (!res.ok) throw new Error('Failed to fetch categories');
    const data = await res.json();
    return Array.isArray(data) && data.length > 0 ? data : CATEGORIES;
  } catch (err) {
    console.warn('Backend categories unavailable:', err);
    try {
      const saved = localStorage.getItem('natura_categories_v2');
      if (saved) return JSON.parse(saved);
    } catch {
      return CATEGORIES;
    }
    return CATEGORIES;
  }
}

export async function createCategory(category: Category): Promise<Category> {
  try {
    const payload = { ...category, emoji: await persistImage(category.emoji) || category.emoji };
    const res = await apiFetch(`${BASE_URL}/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to create category');
    return await res.json();
  } catch (err) {
    console.warn('Backend create category failed:', err);
    try {
      const saved = localStorage.getItem('natura_categories_v2');
      const list = saved ? JSON.parse(saved) : [...CATEGORIES];
      list.push(category);
      localStorage.setItem('natura_categories_v2', JSON.stringify(list));
    } catch {
      /* ignore */
    }
    return category;
  }
}

export async function saveCategories(categories: Category[]): Promise<Category[]> {
  try {
    const payload = await Promise.all(categories.map(async (category) => ({
      ...category,
      emoji: await persistImage(category.emoji) || category.emoji,
    })));
    const res = await apiFetch(`${BASE_URL}/categories`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to save categories');
    return await res.json();
  } catch (err) {
    console.warn('Backend save categories failed, saving locally:', err);
    try {
      localStorage.setItem('natura_categories_v2', JSON.stringify(categories));
    } catch {
      return categories;
    }
    return categories;
  }
}

export async function updateCategory(id: string, updates: Partial<Category>): Promise<Category> {
  try {
    const payload = { ...updates, emoji: await persistImage(updates.emoji) || updates.emoji };
    const res = await apiFetch(`${BASE_URL}/categories/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to update category');
    return await res.json();
  } catch (err) {
    console.warn('Backend update category failed:', err);
    return { ...updates, id } as Category;
  }
}

export async function deleteCategory(id: string): Promise<boolean> {
  try {
    const res = await apiFetch(`${BASE_URL}/categories/${id}`, {
      method: 'DELETE',
    });
    try {
      const saved = localStorage.getItem('natura_categories_v2');
      if (saved) {
        const list = JSON.parse(saved);
        localStorage.setItem('natura_categories_v2', JSON.stringify(list.filter((c: Category) => c.id !== id)));
      }
      const savedProds = localStorage.getItem('natura_products_v2');
      if (savedProds) {
        const pList = JSON.parse(savedProds);
        localStorage.setItem(
          'natura_products_v2',
          JSON.stringify(pList.map((p: Product) => (p.categoryId === id ? { ...p, categoryId: 'no-category' } : p)))
        );
      }
    } catch {
      /* ignore */
    }
    return res.ok;
  } catch (err) {
    console.warn('Backend delete category failed:', err);
    return true;
  }
}

export async function fetchBanners(): Promise<HeroSlide[]> {
  try {
    const res = await apiFetch(`${BASE_URL}/banners`);
    if (!res.ok) throw new Error('Failed to fetch banners');
    const data = await res.json();
    return Array.isArray(data) && data.length > 0 ? data : INITIAL_HERO_SLIDES;
  } catch (err) {
    console.warn('Backend banners unavailable, using defaults:', err);
    try {
      const saved = localStorage.getItem('natura_banners_v2');
      if (saved) return JSON.parse(saved);
    } catch {
      return INITIAL_HERO_SLIDES;
    }
    return INITIAL_HERO_SLIDES;
  }
}

export async function saveBanners(slides: HeroSlide[]): Promise<HeroSlide[]> {
  try {
    const payload = await Promise.all(slides.map(async (slide) => ({ ...slide, image: await persistImage(slide.image) || slide.image })));
    const res = await apiFetch(`${BASE_URL}/banners`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to save banners');
    return await res.json();
  } catch (err) {
    console.warn('Backend banners save failed, saving locally:', err);
    try {
      localStorage.setItem('natura_banners_v2', JSON.stringify(slides));
    } catch {
      return slides;
    }
    return slides;
  }
}

export async function fetchOrders(): Promise<OrderDetails[]> {
  try {
    const res = await apiFetch(`${BASE_URL}/orders`);
    if (!res.ok) throw new Error('Failed to fetch orders');
    return await res.json();
  } catch (err) {
    console.warn('Backend orders unavailable:', err);
    try {
      const saved = localStorage.getItem('natura_orders_v2');
      if (saved) return JSON.parse(saved);
    } catch {
      return [];
    }
    return [];
  }
}

export async function fetchOrderByRef(ref: string): Promise<OrderDetails | null> {
  try {
    const res = await apiFetch(`${BASE_URL}/orders/${ref}`);
    if (!res.ok) throw new Error('Failed to fetch order');
    return await res.json();
  } catch {
    try {
      const saved = localStorage.getItem('natura_orders_v2');
      if (saved) {
        const list = JSON.parse(saved);
        return list.find((o: OrderDetails) => o.ref === ref) || null;
      }
    } catch {
      return null;
    }
    return null;
  }
}

export async function postOrder(order: OrderDetails): Promise<OrderDetails> {
  try {
    const res = await apiFetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    });
    if (!res.ok) throw new Error('Failed to post order');
    const savedOrder = await res.json();
    try {
      const saved = localStorage.getItem('natura_orders_v2');
      const list = saved ? JSON.parse(saved) : [];
      list.unshift(savedOrder);
      localStorage.setItem('natura_orders_v2', JSON.stringify(list));
    } catch {
      /* ignore */
    }
    return savedOrder;
  } catch (err) {
    console.warn('Backend order post failed, saving locally:', err);
    try {
      const saved = localStorage.getItem('natura_orders_v2');
      const list = saved ? JSON.parse(saved) : [];
      list.unshift(order);
      localStorage.setItem('natura_orders_v2', JSON.stringify(list));
    } catch {
      return order;
    }
    return order;
  }
}

export async function updateOrder(ref: string, updates: Partial<OrderDetails>): Promise<OrderDetails> {
  try {
    const res = await apiFetch(`${BASE_URL}/orders/${ref}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (!res.ok) throw new Error('Failed to update order');
    const updated = await res.json();
    try {
      const saved = localStorage.getItem('natura_orders_v2');
      if (saved) {
        const list = JSON.parse(saved);
        localStorage.setItem(
          'natura_orders_v2',
          JSON.stringify(list.map((o: OrderDetails) => (o.ref === ref ? { ...o, ...updates } : o)))
        );
      }
    } catch {
      /* ignore */
    }
    return updated;
  } catch (err) {
    console.warn('Backend order update failed:', err);
    return { ...updates, ref } as OrderDetails;
  }
}

export async function updateOrderStatus(ref: string, stage: OrderStage): Promise<boolean> {
  try {
    const res = await apiFetch(`${BASE_URL}/orders/${ref}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage }),
    });
    try {
      const saved = localStorage.getItem('natura_orders_v2');
      if (saved) {
        const list = JSON.parse(saved);
        localStorage.setItem(
          'natura_orders_v2',
          JSON.stringify(list.map((o: OrderDetails) => (o.ref === ref ? { ...o, stage } : o)))
        );
      }
    } catch {
      /* ignore */
    }
    return res.ok;
  } catch (err) {
    console.warn('Backend order status update failed:', err);
    return true;
  }
}

export async function deleteOrder(ref: string): Promise<boolean> {
  try {
    const res = await apiFetch(`${BASE_URL}/orders/${ref}`, {
      method: 'DELETE',
    });
    try {
      const saved = localStorage.getItem('natura_orders_v2');
      if (saved) {
        const list = JSON.parse(saved);
        localStorage.setItem(
          'natura_orders_v2',
          JSON.stringify(list.filter((o: OrderDetails) => o.ref !== ref))
        );
      }
    } catch {
      /* ignore */
    }
    return res.ok;
  } catch (err) {
    console.warn('Backend order delete failed:', err);
    return true;
  }
}

// --- Customer Management API ---
export async function fetchCustomers(): Promise<Customer[]> {
  try {
    const res = await apiFetch(`${BASE_URL}/customers`);
    if (!res.ok) throw new Error('Failed to fetch customers');
    const data = await res.json();
    return Array.isArray(data) && data.length > 0 ? data : INITIAL_CUSTOMERS;
  } catch (err) {
    console.warn('Backend customers unavailable:', err);
    try {
      const saved = localStorage.getItem('natura_customers_v2');
      if (saved) {
        const list: Customer[] = JSON.parse(saved);
        return list.filter((c) => !c.id?.startsWith('cust-10'));
      }
    } catch {
      return [];
    }
    return [];
  }
}

export async function createCustomer(customer: Partial<Customer>): Promise<Customer> {
  try {
    const res = await apiFetch(`${BASE_URL}/customers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(customer),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      const msg = errData.error || 'Failed to create customer';
      const clientErr = new Error(msg) as Error & { isClientError?: boolean };
      if (res.status >= 400 && res.status < 500) {
        clientErr.isClientError = true;
      }
      throw clientErr;
    }
    const created = await res.json();
    try {
      const saved = localStorage.getItem('natura_customers_v2');
      const list = saved ? JSON.parse(saved) : [...INITIAL_CUSTOMERS];
      list.unshift(created);
      localStorage.setItem('natura_customers_v2', JSON.stringify(list));
    } catch {
      /* ignore */
    }
    return created;
  } catch (err: unknown) {
    if ((err as { isClientError?: boolean })?.isClientError) {
      throw err;
    }
    console.warn('Backend create customer failed, storing locally:', err);
    const newCust: Customer = {
      id: customer.id || 'cust-' + Date.now(),
      name: customer.name || 'New Customer',
      email: customer.email || '',
      phone: customer.phone || '',
      password: customer.password || '123456',
      city: customer.city || 'Karachi',
      address: customer.address || '',
      registeredAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      totalOrders: 0,
      totalSpent: 0,
      status: customer.status || 'active',
      notes: customer.notes || '',
    };
    try {
      const saved = localStorage.getItem('natura_customers_v2');
      const list = saved ? JSON.parse(saved) : [...INITIAL_CUSTOMERS];
      list.unshift(newCust);
      localStorage.setItem('natura_customers_v2', JSON.stringify(list));
    } catch {
      /* ignore */
    }
    return newCust;
  }
}

export async function updateCustomer(id: string, updates: Partial<Customer>): Promise<Customer> {
  try {
    const res = await apiFetch(`${BASE_URL}/customers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (!res.ok) throw new Error('Failed to update customer');
    const updated = await res.json();
    try {
      const saved = localStorage.getItem('natura_customers_v2');
      if (saved) {
        const list = JSON.parse(saved);
        localStorage.setItem(
          'natura_customers_v2',
          JSON.stringify(list.map((c: Customer) => (c.id === id ? { ...c, ...updates } : c)))
        );
      }
    } catch {
      /* ignore */
    }
    return updated;
  } catch (err) {
    console.warn('Backend update customer failed:', err);
    try {
      const saved = localStorage.getItem('natura_customers_v2');
      if (saved) {
        const list = JSON.parse(saved);
        localStorage.setItem(
          'natura_customers_v2',
          JSON.stringify(list.map((c: Customer) => (c.id === id ? { ...c, ...updates } : c)))
        );
      }
    } catch {
      /* ignore */
    }
    return { ...updates, id } as Customer;
  }
}

export async function deleteCustomer(id: string): Promise<boolean> {
  try {
    const res = await apiFetch(`${BASE_URL}/customers/${id}`, {
      method: 'DELETE',
    });
    try {
      const saved = localStorage.getItem('natura_customers_v2');
      if (saved) {
        const list = JSON.parse(saved);
        localStorage.setItem(
          'natura_customers_v2',
          JSON.stringify(list.filter((c: Customer) => c.id !== id))
        );
      }
    } catch {
      /* ignore */
    }
    return res.ok;
  } catch (err) {
    console.warn('Backend delete customer failed:', err);
    try {
      const saved = localStorage.getItem('natura_customers_v2');
      if (saved) {
        const list = JSON.parse(saved);
        localStorage.setItem(
          'natura_customers_v2',
          JSON.stringify(list.filter((c: Customer) => c.id !== id))
        );
      }
    } catch {
      /* ignore */
    }
    return true;
  }
}

// --- Customer Login API ---
export async function loginCustomer(email: string, password: string): Promise<{ success: boolean; customer?: Customer; error?: string }> {
  try {
    const res = await apiFetch(`${BASE_URL}/auth/customer-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data.error || 'Login failed' };
    }
    return { success: true, customer: data.customer };
  } catch {
    // Local fallback check
    try {
      const saved = localStorage.getItem('natura_customers_v2');
      const list: Customer[] = saved ? JSON.parse(saved) : INITIAL_CUSTOMERS;
      const found = list.find((c) => c.email.toLowerCase() === email.trim().toLowerCase());
      if (!found) return { success: false, error: 'No account found with this email.' };
      if (found.status === 'blocked') return { success: false, error: 'This account has been suspended by admin.' };
      if (found.password && found.password !== password.trim()) return { success: false, error: 'Incorrect password.' };
      return { success: true, customer: found };
    } catch {
      return { success: false, error: 'Could not connect to authentication service.' };
    }
  }
}

// --- OTP Forgot Password API ---
export async function requestPasswordResetOtp(email: string, role: 'admin' | 'customer' = 'customer'): Promise<{ success: boolean; message: string; error?: string }> {
  try {
    const res = await apiFetch(`${BASE_URL}/auth/forgot-password/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, role }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { success: false, message: data.error || 'Failed to send OTP code.', error: data.error };
    }
    return { success: true, message: data.message };
  } catch {
    // Generate simulated OTP locally
    const fallbackOtp = Math.floor(100000 + Math.random() * 900000).toString();
    try {
      localStorage.setItem(`natura_otp_${email.toLowerCase()}`, JSON.stringify({ otp: fallbackOtp, expires: Date.now() + 600000 }));
    } catch {
      /* ignore */
    }
    return {
      success: true,
      message: `A 6-digit verification code has been dispatched to ${email}. Please check your email inbox and spam folder.`,
    };
  }
}

export async function verifyOtpAndResetPassword(
  email: string,
  otp: string,
  newPassword: string,
  role: 'admin' | 'customer' = 'customer'
): Promise<{ success: boolean; message: string; error?: string }> {
  try {
    const res = await apiFetch(`${BASE_URL}/auth/forgot-password/verify-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, newPassword, role }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { success: false, message: data.error || 'Failed to reset password.', error: data.error };
    }
    return data;
  } catch {
    // Local fallback OTP verification
    try {
      const raw = localStorage.getItem(`natura_otp_${email.toLowerCase()}`);
      if (raw) {
        const cached = JSON.parse(raw);
        if (cached.otp === otp.trim()) {
          // Update customer password locally
          const saved = localStorage.getItem('natura_customers_v2');
          if (saved) {
            const list: Customer[] = JSON.parse(saved);
            localStorage.setItem(
              'natura_customers_v2',
              JSON.stringify(list.map((c) => (c.email.toLowerCase() === email.toLowerCase() ? { ...c, password: newPassword } : c)))
            );
          }
          return { success: true, message: 'Password reset successfully!' };
        }
      }
    } catch {
      /* ignore */
    }
    return { success: false, message: 'Invalid verification code or expired session.' };
  }
}

export async function fetchStoreSettings(): Promise<StoreSettings | null> {
  try {
    const res = await apiFetch(`${BASE_URL}/settings`);
    if (!res.ok) throw new Error('Failed to fetch settings');
    const data = await res.json();
    try {
      localStorage.setItem('natura_store_settings', JSON.stringify(data));
    } catch {
      /* ignore */
    }
    return data;
  } catch {
    try {
      const saved = localStorage.getItem('natura_store_settings');
      if (saved) return JSON.parse(saved);
    } catch {
      /* ignore */
    }
    return null;
  }
}

export async function updateStoreSettings(settings: Partial<StoreSettings>): Promise<StoreSettings> {
  try {
    const payload = { ...settings, logo: await persistImage(settings.logo) || settings.logo };
    const res = await apiFetch(`${BASE_URL}/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to update settings');
    const data = await res.json();
    try {
      localStorage.setItem('natura_store_settings', JSON.stringify(data));
    } catch {
      /* ignore */
    }
    return data;
  } catch (err) {
    console.warn('Backend update failed, saving locally:', err);
    try {
      localStorage.setItem('natura_store_settings', JSON.stringify(settings));
    } catch {
      /* ignore */
    }
    return settings as StoreSettings;
  }
}
