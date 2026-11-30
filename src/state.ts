import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CartItem,
  CartVariation,
  FulfillmentMode,
  LocationState,
  Product,
  Category,
  HeroSlide,
  OrderDetails,
  OrderStage,
  Customer,
  StoreSettings,
} from './types';
import { CITIES, PICKUP_LOCATIONS, CATEGORIES, BRAND } from './data';
import { INITIAL_HERO_SLIDES, INITIAL_CUSTOMERS } from './seedData';
import { DEFAULT_PAYMENT_METHODS } from './paymentMethods';
import {
  fetchProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  saveCategories,
  fetchCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  loginCustomer,
  fetchBanners,
  saveBanners,
  fetchOrders,
  postOrder,
  updateOrder,
  updateOrderStatus,
  deleteOrder,
  fetchStoreSettings,
  updateStoreSettings,
} from './api';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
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

export function updateFavicon(logoUrl?: string) {
  if (typeof document === 'undefined' || !logoUrl) return;
  const link = (document.querySelector("link[rel*='icon']") || document.createElement('link')) as HTMLLinkElement;
  link.type = 'image/png';
  link.rel = 'shortcut icon';
  link.href = logoUrl;
  document.getElementsByTagName('head')[0].appendChild(link);
}

const LOCATION_KEY = 'natura-location-v1';
const CART_KEY = 'natura-cart-v1';
const HERO_KEY = 'natura-hero-v1';
const BANNER_DISMISS_KEY = 'natura-banner-v1';

const defaultLocation: LocationState = {
  mode: 'delivery',
  cityId: null,
  pickupId: null,
  phone: '',
  coverage: null,
  deliveryArea: '',
};

export function useLocationState() {
  const [location, setLocation] = useState<LocationState>(() => {
    if (typeof window === 'undefined') return defaultLocation;
    try {
      const raw = window.localStorage.getItem(LOCATION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LocationState;
        return {
          ...defaultLocation,
          ...parsed,
          coverage: parsed.coverage ?? (parsed.mode === 'pickup' || parsed.cityId === 'karachi' ? 'karachi' : parsed.cityId ? 'nationwide' : null),
          deliveryArea: parsed.deliveryArea ?? '',
        };
      }
    } catch {
      /* ignore */
    }
    return defaultLocation;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCATION_KEY, JSON.stringify(location));
    } catch {
      /* ignore */
    }
  }, [location]);

  const saveLocation = useCallback((next: Partial<LocationState>) => {
    setLocation((prev) => {
      const merged = { ...prev, ...next };
      if (next.coverage) {
        merged.mode = 'delivery';
        merged.cityId = next.coverage === 'karachi' ? 'karachi' : null;
        merged.pickupId = null;
        if (next.coverage === 'nationwide') merged.deliveryArea = '';
      }
      if (next.mode === 'pickup') {
        merged.pickupId = merged.pickupId ?? PICKUP_LOCATIONS[0]?.id ?? null;
        merged.cityId = null;
      }
      if (next.mode === 'delivery') {
        merged.pickupId = null;
      }
      return merged;
    });
  }, []);

  return { location, setLocation, saveLocation };
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(CART_KEY);
      if (raw) return JSON.parse(raw) as CartItem[];
    } catch {
      /* ignore */
    }
    return [];
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [items]);

  const addItem = useCallback(
    (product: Product, variations: CartVariation[], quantity: number) => {
      const key = cartKey(product.id, variations);
      setItems((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          return prev.map((i) =>
            i.key === key ? { ...i, quantity: i.quantity + quantity } : i
          );
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            name: product.name,
            image: product.image,
            basePrice: product.price,
            variations,
            quantity,
          },
        ];
      });
    },
    []
  );

  const updateQuantity = useCallback((key: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) =>
          i.key === key ? { ...i, quantity: Math.max(0, i.quantity + delta) } : i
        )
        .filter((i) => i.quantity > 0)
    );
  }, []);

  const setQuantity = useCallback((key: string, quantity: number) => {
    setItems((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: Math.max(0, quantity) } : i))
        .filter((i) => i.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  return { items, addItem, updateQuantity, setQuantity, removeItem, clearCart };
}

export function useHeroVariant() {
  const [variant, setVariant] = useState<'full' | 'split' | 'cards'>(() => {
    if (typeof window === 'undefined') return 'full';
    try {
      const raw = window.localStorage.getItem(HERO_KEY);
      if (raw === 'full' || raw === 'split' || raw === 'cards') return raw;
    } catch {
      /* ignore */
    }
    return 'full';
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(HERO_KEY, variant);
    } catch {
      /* ignore */
    }
  }, [variant]);

  return { variant, setVariant };
}

export function useCityBannerDismiss() {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(BANNER_DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      window.localStorage.setItem(BANNER_DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
  }, []);

  return { dismissed, dismiss };
}

export function cartKey(productId: string, variations: CartVariation[]): string {
  const v = variations
    .map((x) => `${x.groupId}:${x.optionId}`)
    .sort()
    .join('|');
  return `${productId}__${v}`;
}

export function cartItemUnitPrice(item: CartItem): number {
  const delta = item.variations.reduce((sum, v) => sum + v.priceDelta, 0);
  return item.basePrice + delta;
}

export function cartItemLineTotal(item: CartItem): number {
  return cartItemUnitPrice(item) * item.quantity;
}

export function cartTotal(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + cartItemLineTotal(i), 0);
}

export function cartCount(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + i.quantity, 0);
}

export function activeCityName(location: LocationState): string | null {
  if (location.mode === 'pickup') return 'Karachi (Pickup)';
  if (location.coverage === 'nationwide') return 'Nationwide';
  if (!location.cityId) return null;
  return CITIES.find((c) => c.id === location.cityId)?.name ?? null;
}

export function activeCity(location: LocationState) {
  return CITIES.find((c) => c.id === location.cityId) ?? null;
}

export function activePickup(location: LocationState) {
  return PICKUP_LOCATIONS.find((p) => p.id === location.pickupId) ?? null;
}

export function getDeliveryFee(location: LocationState): number {
  if (location.mode === 'pickup') return 0;
  return activeCity(location)?.deliveryFee ?? 0;
}

export function getEta(location: LocationState): string {
  if (location.mode === 'pickup') {
    return activePickup(location)?.readyIn ?? '20–30 min';
  }
  return location.coverage === 'nationwide' ? 'Next-Day Delivery' : activeCity(location)?.deliveryEta ?? '—';
}

export function isKarachiCatalog(location: LocationState): boolean {
  if (location.mode === 'pickup') return true;
  return location.coverage === 'karachi' || location.cityId === 'karachi';
}

export function useScrollReveal() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const revealVisibleInViewport = () => {
      const vh = window.innerHeight || document.documentElement.clientHeight;
      document.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top <= vh + 100 && rect.bottom >= -100) {
          el.classList.add('is-visible');
        }
      });
    };

    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            (e.target as HTMLElement).classList.add('is-visible');
            io.unobserve(e.target);
          }
        });
      },
      { rootMargin: '120px 0px 120px 0px', threshold: 0.01 }
    );

    const observeAll = () => {
      document.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => {
        io.observe(el);
      });
      revealVisibleInViewport();
    };

    observeAll();

    const mo = new MutationObserver(() => {
      observeAll();
    });
    mo.observe(document.body, { childList: true, subtree: true });

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        revealVisibleInViewport();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);
}

export function generateOrderRef(): string {
  const n = Math.floor(100000 + Math.random() * 900000);
  return `NC-${n}`;
}

export const FULFILLMENT_MODES: { id: FulfillmentMode; label: string; hint: string }[] = [
  { id: 'delivery', label: 'Delivery', hint: 'To your address' },
  { id: 'pickup', label: 'Pickup', hint: 'Collect from store' },
];

export function isProductVisibleInLocation(product: Product, location: LocationState): boolean {
  if (product.inStock === false) return false;
  const isKarachi = location.mode === 'pickup' || location.coverage === 'karachi' || location.cityId === 'karachi';

  if (product.cityVisibility === 'nationwide') return true;
  if (product.cityVisibility === 'karachi_only') return isKarachi;
  if (product.cityVisibility === 'custom') {
    if (location.mode === 'pickup') return true;
    if (!location.cityId) return location.coverage === null;
    return product.allowedCityIds?.includes(location.cityId) ?? false;
  }
  // Default fallback based on category
  if (product.categoryId === 'fresh-coconuts') return true;
  return isKarachi;
}

export const CUSTOMER_AUTH_KEY = 'natura_customer_session_v1';

export function useStoreData() {
  const [products, setProducts] = useState<Product[]>([]);
  // Keep newly-added products visible if the initial catalog request finishes
  // after the add request and returns an older snapshot.
  const pendingProductAdds = useRef(new Map<string, Product>());
  const [categories, setCategories] = useState<Category[]>(CATEGORIES);
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [banners, setBanners] = useState<HeroSlide[]>(INITIAL_HERO_SLIDES);
  const [orders, setOrders] = useState<OrderDetails[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('natura_store_settings');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return { ...DEFAULT_STORE_SETTINGS, ...parsed };
          }
        }
      } catch {
        /* ignore */
      }
    }
    return DEFAULT_STORE_SETTINGS;
  });
  const [loading, setLoading] = useState(true);

  const refreshData = useCallback(async () => {
    try {
      const [p, c, cust, b, o, set] = await Promise.all([
        fetchProducts(),
        fetchCategories(),
        fetchCustomers(),
        fetchBanners(),
        fetchOrders(),
        fetchStoreSettings(),
      ]);
      if (Array.isArray(p)) {
        setProducts((current) => {
          const merged = new Map(p.map((product) => [product.id, product]));
          for (const [id, product] of pendingProductAdds.current) {
            if (merged.has(id)) pendingProductAdds.current.delete(id);
            else merged.set(id, product);
          }
          return [...merged.values()];
        });
      }
      if (c && c.length > 0) setCategories(c);
      if (Array.isArray(cust)) setCustomers(cust);
      if (b && b.length > 0) setBanners(b);
      if (Array.isArray(o)) setOrders(o);
      if (set) {
        setSettings((prev) => ({ ...prev, ...set }));
        if (set.logo) updateFavicon(set.logo);
      }
    } catch (err) {
      console.warn('Refresh error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const addProduct = useCallback(async (p: Partial<Product>) => {
    const created = await createProduct(p);
    pendingProductAdds.current.set(created.id, created);
    setProducts((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
    return created;
  }, []);

  const editProduct = useCallback(async (id: string, updates: Partial<Product>) => {
    setProducts((prev) => prev.map((item) => (item.id === id ? { ...item, ...updates } : item)));
    await updateProduct(id, updates);
  }, []);

  const removeProduct = useCallback(async (id: string) => {
    setProducts((prev) => prev.filter((item) => item.id !== id));
    await deleteProduct(id);
  }, []);

  const addCategory = useCallback(async (c: Category) => {
    const created = await createCategory(c);
    setCategories((prev) => [...prev, created]);
    return created;
  }, []);

  const editCategory = useCallback(async (id: string, updates: Partial<Category>) => {
    setCategories((prev) => prev.map((item) => (item.id === id ? { ...item, ...updates } : item)));
    await updateCategory(id, updates);
  }, []);

  const removeCategory = useCallback(async (id: string) => {
    setCategories((prev) => prev.filter((item) => item.id !== id));
    setProducts((prev) =>
      prev.map((p) => (p.categoryId === id ? { ...p, categoryId: 'no-category' } : p))
    );
    await deleteCategory(id);
  }, []);

  const updateAllCategories = useCallback(async (newCategories: Category[]) => {
    setCategories(newCategories);
    await saveCategories(newCategories);
  }, []);

  // Customer CRUD
  const addCustomer = useCallback(async (cust: Partial<Customer>) => {
    const created = await createCustomer(cust);
    setCustomers((prev) => [created, ...prev]);
    return created;
  }, []);

  const editCustomer = useCallback(async (id: string, updates: Partial<Customer>) => {
    setCustomers((prev) => prev.map((item) => (item.id === id ? { ...item, ...updates } : item)));
    await updateCustomer(id, updates);
  }, []);

  const removeCustomer = useCallback(async (id: string) => {
    setCustomers((prev) => prev.filter((item) => item.id !== id));
    await deleteCustomer(id);
  }, []);

  const updateAllBanners = useCallback(async (newSlides: HeroSlide[]) => {
    setBanners(newSlides);
    await saveBanners(newSlides);
  }, []);

  const recordOrder = useCallback(async (order: OrderDetails) => {
    setOrders((prev) => [order, ...prev]);

    // Update customer's totalOrders & totalSpent locally in React state
    const orderTotal = Number(order.total) || 0;
    const cleanOrderPhone = (order.phone || '').replace(/\D/g, '');
    setCustomers((prevCusts) =>
      prevCusts.map((c) => {
        const matchesId = order.customerId && c.id === order.customerId;
        const matchesEmail = order.customerEmail && c.email && c.email.toLowerCase() === order.customerEmail.toLowerCase();
        const cleanCustPhone = (c.phone || '').replace(/\D/g, '');
        const matchesPhone = cleanOrderPhone.length >= 7 && cleanCustPhone.length >= 7 && (cleanOrderPhone.endsWith(cleanCustPhone.slice(-7)) || cleanCustPhone.endsWith(cleanOrderPhone.slice(-7)));

        if (matchesId || matchesEmail || matchesPhone) {
          return {
            ...c,
            totalOrders: (c.totalOrders || 0) + 1,
            totalSpent: (c.totalSpent || 0) + orderTotal,
            address: c.address || order.address,
          };
        }
        return c;
      })
    );

    // Also update logged-in customer session in localStorage if matching
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(CUSTOMER_AUTH_KEY);
        if (raw) {
          const currentCust = JSON.parse(raw);
          const matchesId = order.customerId && currentCust.id === order.customerId;
          const matchesEmail = order.customerEmail && currentCust.email && currentCust.email.toLowerCase() === order.customerEmail.toLowerCase();
          const cleanCustPhone = (currentCust.phone || '').replace(/\D/g, '');
          const matchesPhone = cleanOrderPhone.length >= 7 && cleanCustPhone.length >= 7 && (cleanOrderPhone.endsWith(cleanCustPhone.slice(-7)) || cleanCustPhone.endsWith(cleanOrderPhone.slice(-7)));
          if (matchesId || matchesEmail || matchesPhone) {
            currentCust.totalOrders = (currentCust.totalOrders || 0) + 1;
            currentCust.totalSpent = (currentCust.totalSpent || 0) + orderTotal;
            if (order.address && !currentCust.address) currentCust.address = order.address;
            window.localStorage.setItem(CUSTOMER_AUTH_KEY, JSON.stringify(currentCust));
          }
        }
      } catch {
        /* ignore */
      }
    }

    await postOrder(order);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('natura-order-updated', { detail: { ref: order.ref, stage: order.stage || 'placed' } })
      );
    }
  }, []);

  const changeOrderStatus = useCallback(async (ref: string, stage: OrderStage) => {
    setOrders((prev) => prev.map((o) => (o.ref === ref ? { ...o, stage } : o)));
    await updateOrderStatus(ref, stage);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('natura-order-updated', { detail: { ref, stage } })
      );
    }
  }, []);

  const editOrder = useCallback(async (ref: string, updates: Partial<OrderDetails>) => {
    setOrders((prev) => prev.map((o) => (o.ref === ref ? { ...o, ...updates } : o)));
    await updateOrder(ref, updates);
    if (updates.stage && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('natura-order-updated', { detail: { ref, stage: updates.stage } })
      );
    }
  }, []);

  const removeOrder = useCallback(async (ref: string) => {
    setOrders((prev) => prev.filter((o) => o.ref !== ref));
    await deleteOrder(ref);
  }, []);

  const saveSettings = useCallback(async (updates: Partial<StoreSettings>) => {
    setSettings((prev) => {
      const merged = { ...prev, ...updates };
      try {
        localStorage.setItem('natura_store_settings', JSON.stringify(merged));
      } catch {
        /* ignore */
      }
      if (updates.logo) {
        updateFavicon(updates.logo);
      }
      return merged;
    });
    const updated = await updateStoreSettings(updates);
    return updated;
  }, []);

  return {
    products,
    categories,
    customers,
    banners,
    orders,
    settings,
    loading,
    refreshData,
    addProduct,
    editProduct,
    removeProduct,
    addCategory,
    editCategory,
    removeCategory,
    updateAllCategories,
    addCustomer,
    editCustomer,
    removeCustomer,
    updateAllBanners,
    recordOrder,
    changeOrderStatus,
    editOrder,
    removeOrder,
    saveSettings,
  };
}

export function useCustomerAuth() {
  const [customer, setCustomer] = useState<Customer | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(CUSTOMER_AUTH_KEY);
      if (raw) return JSON.parse(raw) as Customer;
    } catch {
      /* ignore */
    }
    return null;
  });

  const login = useCallback(async (email: string, pass: string) => {
    const res = await loginCustomer(email, pass);
    if (res.success && res.customer) {
      setCustomer(res.customer);
      try {
        window.localStorage.setItem(CUSTOMER_AUTH_KEY, JSON.stringify(res.customer));
      } catch {
        /* ignore */
      }
      return { success: true, customer: res.customer };
    }
    return { success: false, error: res.error || 'Login failed' };
  }, []);

  const register = useCallback(async (data: Partial<Customer>) => {
    const created = await createCustomer(data);
    setCustomer(created);
    try {
      window.localStorage.setItem(CUSTOMER_AUTH_KEY, JSON.stringify(created));
    } catch {
      /* ignore */
    }
    return { success: true, customer: created };
  }, []);

  const saveCustomerSession = useCallback((cust: Customer) => {
    setCustomer(cust);
    try {
      window.localStorage.setItem(CUSTOMER_AUTH_KEY, JSON.stringify(cust));
    } catch {
      /* ignore */
    }
  }, []);

  const logout = useCallback(() => {
    setCustomer(null);
    try {
      window.localStorage.removeItem(CUSTOMER_AUTH_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  return { customer, login, register, logout, saveCustomerSession };
}
