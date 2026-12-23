import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CartItem,
  CartVariation,
  LocationState,
  Product,
  Category,
  HeroSlide,
  OrderDetails,
  OrderRequest,
  OrderStage,
  Customer,
  StoreSettings,
} from './types';
import { CITIES, PICKUP_LOCATIONS, CATEGORIES, BRAND } from './data';
import { INITIAL_HERO_SLIDES } from './seedData';
import { DEFAULT_PAYMENT_METHODS } from './paymentMethods';
import { cartKey, isKarachiLocation } from './pricing';
import {
  cachedCatalog,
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
  fetchBanners,
  saveBanners,
  fetchOrders,
  postOrder,
  updateOrder,
  updateOrderStatus,
  deleteOrder,
  fetchStoreSettings,
  updateStoreSettings,
  fetchCustomerSession,
  setCustomerToken,
  getCustomerToken,
} from './api';

export {
  cartKey,
  cartItemUnitPrice,
  cartItemLineTotal,
  cartTotal,
  isProductVisibleInLocation,
} from './pricing';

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
        // Delivery is Karachi only now: a location saved as "nationwide" (or another city)
        // becomes Karachi with no area, so the customer is asked to pick their Karachi area.
        const wasKarachi = parsed.coverage === 'karachi' || parsed.mode === 'pickup' || parsed.cityId === 'karachi';
        if (wasKarachi) return { ...defaultLocation, ...parsed, coverage: 'karachi', deliveryArea: parsed.deliveryArea ?? '' };
        if (!parsed.coverage && !parsed.cityId) return { ...defaultLocation, phone: parsed.phone ?? '' };
        return { ...defaultLocation, phone: parsed.phone ?? '', coverage: 'karachi', cityId: 'karachi' };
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

export function getEta(location: LocationState): string {
  if (location.mode === 'pickup') {
    return activePickup(location)?.readyIn ?? '20–30 min';
  }
  return location.coverage === 'nationwide' ? 'Next-Day Delivery' : activeCity(location)?.deliveryEta ?? '—';
}

export function isKarachiCatalog(location: LocationState): boolean {
  return isKarachiLocation(location);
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



export const CUSTOMER_AUTH_KEY = 'natura_customer_session_v1';

/** Notifies open order screens that an order changed (same browser tab). */
function announceOrderUpdate(ref: string, stage: OrderStage) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('natura-order-updated', { detail: { ref, stage } }));
  }
}

/**
 * Store data loaded from the API. Public data (catalog, banners, settings) is
 * always loaded; orders and customers only when an admin is signed in.
 * Admin actions wait for the server and throw when it rejects the change, so
 * the admin panel never shows a change that was not saved.
 */
export function useStoreData(isAdmin: boolean) {
  // Start from the catalog this browser saw last time (shown instantly), then refresh from the server.
  const [cached] = useState(cachedCatalog);
  const [products, setProducts] = useState<Product[]>(() => cached.products ?? []);
  const [categories, setCategories] = useState<Category[]>(() => (cached.categories?.length ? cached.categories : CATEGORIES));
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [banners, setBanners] = useState<HeroSlide[]>(() => (cached.banners?.length ? cached.banners : INITIAL_HERO_SLIDES));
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
  const isAdminRef = useRef(isAdmin);
  isAdminRef.current = isAdmin;

  const refreshData = useCallback(async () => {
    try {
      const [p, c, b, set] = await Promise.all([
        fetchProducts(),
        fetchCategories(),
        fetchBanners(),
        fetchStoreSettings(),
      ]);
      setProducts(p);
      if (c.length > 0) setCategories(c);
      if (b.length > 0) setBanners(b);
      if (set) {
        setSettings((prev) => ({ ...prev, ...set }));
        if (set.logo) updateFavicon(set.logo);
      }

      if (isAdminRef.current) {
        const [o, cust] = await Promise.all([
          fetchOrders().catch((err) => {
            console.warn('Could not load orders:', err);
            return null;
          }),
          fetchCustomers().catch((err) => {
            console.warn('Could not load customers:', err);
            return null;
          }),
        ]);
        if (o) setOrders(o);
        if (cust) setCustomers(cust);
      } else {
        setOrders([]);
        setCustomers([]);
      }
    } catch (err) {
      console.warn('Refresh error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData, isAdmin]);

  // Open storefront pages pick up the admin's changes (store timing, "close now", texts)
  // without a reload: settings are re-read every 30 seconds while the tab is visible,
  // and right away when the customer comes back to the tab. The admin's own saves
  // already update this state, so the admin panel is not polled.
  useEffect(() => {
    if (isAdmin) return;
    const refreshSettings = async () => {
      if (document.visibilityState !== 'visible') return;
      const set = await fetchStoreSettings();
      if (!set) return;
      setSettings((prev) => {
        const next = { ...prev, ...set };
        // Same values: keep the old object so nothing re-renders or re-initializes.
        return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
      });
    };
    const id = window.setInterval(refreshSettings, 30_000);
    const onVisible = () => void refreshSettings();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isAdmin]);

  /** Re-reads only the orders (the admin panel checks for new orders in the background). */
  const refreshOrders = useCallback(async () => {
    if (!isAdminRef.current) return;
    try {
      setOrders(await fetchOrders());
    } catch (err) {
      console.warn('Could not refresh orders:', err);
    }
  }, []);

  // ---- Products ----
  const addProduct = useCallback(async (p: Partial<Product>) => {
    const created = await createProduct(p);
    setProducts((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
    return created;
  }, []);

  const editProduct = useCallback(async (id: string, updates: Partial<Product>) => {
    const updated = await updateProduct(id, updates);
    setProducts((prev) => prev.map((item) => (item.id === id ? updated : item)));
  }, []);

  const removeProduct = useCallback(async (id: string) => {
    await deleteProduct(id);
    setProducts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // ---- Categories ----
  const addCategory = useCallback(async (c: Category) => {
    const created = await createCategory(c);
    setCategories((prev) => [...prev, created]);
    return created;
  }, []);

  const editCategory = useCallback(async (id: string, updates: Partial<Category>) => {
    const updated = await updateCategory(id, updates);
    setCategories((prev) => prev.map((item) => (item.id === id ? updated : item)));
  }, []);

  const removeCategory = useCallback(async (id: string) => {
    await deleteCategory(id);
    setCategories((prev) => prev.filter((item) => item.id !== id));
    setProducts((prev) => prev.map((p) => (p.categoryId === id ? { ...p, categoryId: 'no-category' } : p)));
  }, []);

  const updateAllCategories = useCallback(async (newCategories: Category[]) => {
    const saved = await saveCategories(newCategories);
    setCategories(saved);
    return saved;
  }, []);

  // ---- Customers ----
  const addCustomer = useCallback(async (cust: Partial<Customer>) => {
    const created = await createCustomer(cust);
    setCustomers((prev) => [created, ...prev]);
    return created;
  }, []);

  const editCustomer = useCallback(async (id: string, updates: Partial<Customer>) => {
    const updated = await updateCustomer(id, updates);
    setCustomers((prev) => prev.map((item) => (item.id === id ? updated : item)));
  }, []);

  const removeCustomer = useCallback(async (id: string) => {
    await deleteCustomer(id);
    setCustomers((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // ---- Banners ----
  const updateAllBanners = useCallback(async (newSlides: HeroSlide[]) => {
    const saved = await saveBanners(newSlides);
    setBanners(saved);
    return saved;
  }, []);

  // ---- Orders ----
  /** Sends the order to the server, which validates it and returns the priced order. */
  const recordOrder = useCallback(async (request: OrderRequest) => {
    const saved = await postOrder(request);
    if (isAdminRef.current) setOrders((prev) => [saved, ...prev]);
    announceOrderUpdate(saved.ref, saved.stage || 'placed');
    return saved;
  }, []);

  const changeOrderStatus = useCallback(async (ref: string, stage: OrderStage) => {
    const updated = await updateOrderStatus(ref, stage);
    setOrders((prev) => prev.map((o) => (o.ref === ref ? updated : o)));
    announceOrderUpdate(ref, stage);
  }, []);

  const editOrder = useCallback(async (ref: string, updates: Partial<OrderDetails>) => {
    const updated = await updateOrder(ref, updates);
    setOrders((prev) => prev.map((o) => (o.ref === ref ? updated : o)));
    if (updates.stage) announceOrderUpdate(ref, updates.stage);
  }, []);

  const removeOrder = useCallback(async (ref: string) => {
    await deleteOrder(ref);
    setOrders((prev) => prev.filter((o) => o.ref !== ref));
  }, []);

  // ---- Settings ----
  const saveSettings = useCallback(async (updates: Partial<StoreSettings>) => {
    const updated = await updateStoreSettings(updates);
    setSettings((prev) => ({ ...prev, ...updated }));
    if (updated.logo) updateFavicon(updated.logo);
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
    refreshOrders,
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
      // Sessions saved before sign-in tokens existed are dropped; the customer simply signs in again.
      if (!getCustomerToken()) {
        window.localStorage.removeItem(CUSTOMER_AUTH_KEY);
        return null;
      }
      const raw = window.localStorage.getItem(CUSTOMER_AUTH_KEY);
      if (raw) return JSON.parse(raw) as Customer;
    } catch {
      /* ignore */
    }
    return null;
  });

  const saveCustomerSession = useCallback((cust: Customer, token?: string) => {
    setCustomer(cust);
    if (token) setCustomerToken(token);
    try {
      window.localStorage.setItem(CUSTOMER_AUTH_KEY, JSON.stringify(cust));
    } catch {
      /* ignore */
    }
  }, []);

  const logout = useCallback(() => {
    setCustomer(null);
    setCustomerToken(null);
    try {
      window.localStorage.removeItem(CUSTOMER_AUTH_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  /** Reloads the profile from the server (order totals, block status). */
  const refreshCustomer = useCallback(async () => {
    const latest = await fetchCustomerSession();
    if (latest === null) logout();
    else if (latest) saveCustomerSession(latest);
  }, [logout, saveCustomerSession]);

  useEffect(() => {
    if (getCustomerToken()) void refreshCustomer();
  }, [refreshCustomer]);

  return { customer, logout, saveCustomerSession, refreshCustomer };
}
