import { useState, useMemo, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingBag,
  MapPin,
  Settings,
  Plus,
  Trash2,
  Edit2,
  RefreshCw,
  Search,
  Check,
  CheckCircle2,
  Save,
  X,
  ExternalLink,
  Sliders,
  BookOpen,
  Store,
  Menu,
  Sparkles,
  Upload,
  Image as ImageIcon,
  LogOut,
  AlertCircle,
  ArrowUp,
  ArrowDown,
  Receipt,
  Users,
  UserCheck,
  UserX,
  UserPlus,
  History,
  Lock,
  Mail,
  Phone,
  Activity,
} from 'lucide-react';
import type {
  Product,
  Category,
  HeroSlide,
  OrderDetails,
  OrderStage,
  Customer,
  StoreSettings,
  PaymentMethodSetting,
} from '@/types';
import { CITIES, PICKUP_LOCATIONS, BRAND } from '@/data';
import { rs } from '@/utils/format';
import { resolvePaymentMethods } from '@/pricing';
import { resetCatalog } from '@/api';
import { cn } from '@/utils/cn';
import {
  CategoryIcon,
  CATEGORY_ICON_OPTIONS,
  getCategoryIconMeta,
  POPULAR_CATEGORY_EMOJIS,
  isCustomImageIcon,
  isPresetIcon,
} from '@/utils/icons';
import { OrderReceiptModal } from '../OrderReceiptModal';
import { AdminAnalyticsSettings } from '../AdminAnalyticsSettings';
import { readAndOptimizeImage } from '@/utils/image';
import { AdminOverview } from './AdminOverview';
import { AdminProducts } from './AdminProducts';
import { AdminCategories } from './AdminCategories';
import { AdminOrders } from './AdminOrders';
import { AdminCustomers } from './AdminCustomers';
import { AdminBanners } from './AdminBanners';
import { AdminBlog } from './AdminBlog';
import { AdminSettings } from './AdminSettings';
import { AdminAnalytics } from './AdminAnalytics';
import { BannerSlideEditor, SidebarItem, NaturaMetricCard, NaturaActionCard, ProductEditorModal, CategoryEditorModal, OrderEditorModal, CustomerEditorModal, CustomerOrdersModal } from './AdminEditors';
import { PRESET_IMAGES } from './constants';

interface Props {
  open: boolean;
  onClose: () => void;
  products: Product[];
  categories: Category[];
  banners: HeroSlide[];
  orders: OrderDetails[];
  customers: Customer[];
  settings?: StoreSettings;
  onSaveSettings?: (settings: Partial<StoreSettings>) => Promise<StoreSettings | unknown>;
  onAddProduct: (p: Partial<Product>) => Promise<Product | unknown>;
  onEditProduct: (id: string, updates: Partial<Product>) => Promise<void | unknown>;
  onDeleteProduct: (id: string) => Promise<boolean | unknown>;
  onAddCategory: (c: Category) => Promise<Category | unknown>;
  onEditCategory: (id: string, updates: Partial<Category>) => Promise<void | unknown>;
  onDeleteCategory: (id: string) => Promise<boolean | unknown>;
  onUpdateCategories?: (cats: Category[]) => Promise<Category[] | unknown>;
  onAddCustomer: (c: Partial<Customer>) => Promise<Customer | unknown>;
  onEditCustomer: (id: string, updates: Partial<Customer>) => Promise<void | unknown>;
  onDeleteCustomer: (id: string) => Promise<boolean | unknown>;
  onUpdateBanners: (slides: HeroSlide[]) => Promise<HeroSlide[] | unknown>;
  onUpdateOrderStatus: (ref: string, stage: OrderStage) => Promise<boolean | unknown>;
  onEditOrder: (ref: string, updates: Partial<OrderDetails>) => Promise<void | unknown>;
  onDeleteOrder: (ref: string) => Promise<boolean | unknown>;
  onRefresh: () => void;
  /** Re-reads the orders only; called every 30 seconds while the panel is open. */
  onRefreshOrders?: () => Promise<void>;
  onLogout?: () => void;
}

type SidebarTab = 'dashboard' | 'products' | 'categories' | 'orders' | 'customers' | 'banners' | 'blog' | 'analytics' | 'settings';



export function AdminDashboard({
  open,
  onClose,
  products,
  categories,
  banners,
  orders,
  customers = [],
  settings,
  onSaveSettings: saveSettingsRaw,
  onAddProduct: addProductRaw,
  onEditProduct: editProductRaw,
  onDeleteProduct: deleteProductRaw,
  onAddCategory: addCategoryRaw,
  onEditCategory: editCategoryRaw,
  onDeleteCategory: deleteCategoryRaw,
  onUpdateCategories: updateCategoriesRaw,
  onAddCustomer: addCustomerRaw,
  onEditCustomer: editCustomerRaw,
  onDeleteCustomer: deleteCustomerRaw,
  onUpdateBanners: updateBannersRaw,
  onUpdateOrderStatus: updateOrderStatusRaw,
  onEditOrder: editOrderRaw,
  onDeleteOrder: deleteOrderRaw,
  onRefresh,
  onRefreshOrders,
  onLogout,
}: Props) {
  const [activeTab, setActiveTab] = useState<SidebarTab>('dashboard');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<'all' | 'no-category' | string>('all');
  
  // Customer state & modals
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [isCreatingCustomer, setIsCreatingCustomer] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);
  const [viewingCustomerOrders, setViewingCustomerOrders] = useState<Customer | null>(null);

  // Product modals
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  // Category modals
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);

  // Order modals
  const [editingOrder, setEditingOrder] = useState<OrderDetails | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<OrderDetails | null>(null);
  const [viewingSlipOrder, setViewingSlipOrder] = useState<OrderDetails | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Local editable banner state
  const [localBanners, setLocalBanners] = useState<HeroSlide[]>(banners);
  const [savingBanners, setSavingBanners] = useState(false);

  // Local editable categories state for custom ordering & sequence sync
  const [localCategories, setLocalCategories] = useState<Category[]>(categories);
  const [savingCategories, setSavingCategories] = useState(false);

  // Store Settings state
  const [storeName, setStoreName] = useState(settings?.name || BRAND.name);
  const [storeLogo, setStoreLogo] = useState(settings?.logo || BRAND.logo || '/logo.png');
  const [storeAbout, setStoreAbout] = useState(settings?.about || BRAND.about);
  const [storePhone, setStorePhone] = useState(settings?.phone || BRAND.phone);
  const [storeEmail, setStoreEmail] = useState(settings?.email || BRAND.email);
  const [storeAddress, setStoreAddress] = useState(settings?.address || PICKUP_LOCATIONS[0].address);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(String(settings?.freeShippingThreshold || '3000'));
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodSetting[]>(resolvePaymentMethods(settings));
  const [logoInputUrl, setLogoInputUrl] = useState('');
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);

  // Analytics & Tracking Pixels state
  const [googleAnalyticsId, setGoogleAnalyticsId] = useState(settings?.googleAnalyticsId || '');
  const [googleTagManagerId, setGoogleTagManagerId] = useState(settings?.googleTagManagerId || '');
  const [googleSiteVerification, setGoogleSiteVerification] = useState(settings?.googleSiteVerification || '');
  const [metaPixelId, setMetaPixelId] = useState(settings?.metaPixelId || '');
  const [tiktokPixelId, setTiktokPixelId] = useState(settings?.tiktokPixelId || '');
  const [customHeadScript, setCustomHeadScript] = useState(settings?.customHeadScript || '');
  const [trackingEnabled, setTrackingEnabled] = useState(settings?.trackingEnabled !== false);
  const [testingTracking, setTestingTracking] = useState(false);
  const [testResult, setTestResult] = useState<{
    ga?: { active: boolean; id: string };
    meta?: { active: boolean; id: string };
    siteKit?: { active: boolean; token: string };
  } | null>(null);

  useEffect(() => {
    if (settings) {
      if (settings.name) setStoreName(settings.name);
      if (settings.logo) setStoreLogo(settings.logo);
      if (settings.about) setStoreAbout(settings.about);
      if (settings.phone) setStorePhone(settings.phone);
      if (settings.email) setStoreEmail(settings.email);
      if (settings.address) setStoreAddress(settings.address);
      if (settings.freeShippingThreshold) setFreeShippingThreshold(String(settings.freeShippingThreshold));
      setPaymentMethods(resolvePaymentMethods(settings));
      if (settings.googleAnalyticsId !== undefined) setGoogleAnalyticsId(settings.googleAnalyticsId);
      if (settings.googleTagManagerId !== undefined) setGoogleTagManagerId(settings.googleTagManagerId);
      if (settings.googleSiteVerification !== undefined) setGoogleSiteVerification(settings.googleSiteVerification);
      if (settings.metaPixelId !== undefined) setMetaPixelId(settings.metaPixelId);
      if (settings.tiktokPixelId !== undefined) setTiktokPixelId(settings.tiktokPixelId);
      if (settings.customHeadScript !== undefined) setCustomHeadScript(settings.customHeadScript);
      if (settings.trackingEnabled !== undefined) setTrackingEnabled(settings.trackingEnabled);
    }
  }, [settings]);

  useEffect(() => {
    if (banners && banners.length > 0) {
      setLocalBanners(banners);
    }
  }, [banners]);

  useEffect(() => {
    if (categories && categories.length > 0) {
      setLocalCategories(categories);
    }
  }, [categories]);

  const handleMoveCategory = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= localCategories.length) return;
    const copy = [...localCategories];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;
    setLocalCategories(copy);
    try {
      await onUpdateCategories(copy);
      showToast(`Category display order updated! "${temp.name}" moved ${direction}.`);
    } catch {
      setLocalCategories(categories);
    }
  };

  const handleSaveCategoriesOrder = async () => {
    setSavingCategories(true);
    try {
      await onUpdateCategories(localCategories);
      showToast('All category positions saved & synced live to storefront!');
    } catch {
      /* error toast already shown */
    } finally {
      setSavingCategories(false);
    }
  };

  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = (msg: string, duration = 3500) => {
    setToastMessage(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMessage(null), duration);
  };

  // Check for new orders every 30 seconds while the panel is open and visible.
  useEffect(() => {
    if (!open || !onRefreshOrders) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void onRefreshOrders();
    }, 30_000);
    return () => window.clearInterval(id);
  }, [open, onRefreshOrders]);

  // Announce orders created after the panel was opened (toast + short chime), once each.
  const panelOpenedAt = useRef(Date.now());
  const announcedRefs = useRef(new Set<string>());
  useEffect(() => {
    if (open) panelOpenedAt.current = Date.now();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const fresh = orders.filter((o) => {
      const created = Date.parse((o as OrderDetails & { createdAt?: string }).createdAt || '');
      return created > panelOpenedAt.current && !announcedRefs.current.has(o.ref);
    });
    if (!fresh.length) return;
    fresh.forEach((o) => announcedRefs.current.add(o.ref));
    showToast(
      fresh.length === 1
        ? `🛎️ New order ${fresh[0].ref} — ${rs(fresh[0].total)} (${fresh[0].customerName || 'Customer'})`
        : `🛎️ ${fresh.length} new orders received`,
      8000
    );
    try {
      const audio = new AudioContext();
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = 880;
      gain.gain.setValueAtTime(0.15, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.6);
      tone.connect(gain).connect(audio.destination);
      tone.start();
      tone.stop(audio.currentTime + 0.6);
    } catch {
      /* sound not available */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders]);

  /**
   * Wraps a save/delete action: when the server rejects it, the admin sees the
   * reason in the toast and the error is re-thrown so the caller does not show
   * a success message or close its form.
   */
  function guard<A extends unknown[], R>(action: (...args: A) => Promise<R>) {
    return async (...args: A): Promise<R> => {
      try {
        return await action(...args);
      } catch (err) {
        showToast(`⚠️ Not saved: ${(err as Error)?.message || 'Please try again.'}`, 6000);
        throw err;
      }
    };
  }

  const onSaveSettings = saveSettingsRaw ? guard(saveSettingsRaw) : undefined;
  const onAddProduct = guard(addProductRaw);
  const onEditProduct = guard(editProductRaw);
  const onDeleteProduct = guard(deleteProductRaw);
  const onAddCategory = guard(addCategoryRaw);
  const onEditCategory = guard(editCategoryRaw);
  const onDeleteCategory = guard(deleteCategoryRaw);
  const onUpdateCategories = guard(updateCategoriesRaw ?? (async (cats: Category[]) => cats));
  const onAddCustomer = guard(addCustomerRaw);
  const onEditCustomer = guard(editCustomerRaw);
  const onDeleteCustomer = guard(deleteCustomerRaw);
  const onUpdateBanners = guard(updateBannersRaw);
  const onUpdateOrderStatus = guard(updateOrderStatusRaw);
  const onEditOrder = guard(editOrderRaw);
  const onDeleteOrder = guard(deleteOrderRaw);
  const onResetCatalog = guard(resetCatalog);

  const handleAddNewSlide = () => {
    const newSlide: HeroSlide = {
      id: 'h-' + Date.now(),
      eyebrow: 'Fresh Special',
      title: 'Tender Coconut Water & Fresh Malai',
      subtitle: 'Pure hydration, sweet refreshing electrolytes delivered cold across Karachi.',
      price: 'From Rs. 350',
      cta: 'Order Now',
      tone: 'palm',
      image: PRESET_IMAGES[0].url,
      align: 'right',
    };
    const updated = [...localBanners, newSlide];
    setLocalBanners(updated);
    showToast('New banner slide added! Click "Save All Banners Live" to publish.');
  };

  const handleDeleteSlide = (index: number) => {
    if (localBanners.length <= 1) {
      showToast('At least one hero banner is required for the store.');
      return;
    }
    const updated = localBanners.filter((_, i) => i !== index);
    setLocalBanners(updated);
    showToast(`Banner slide #${index + 1} deleted. Click "Save All Banners Live" to save.`);
  };

  const handleMoveSlide = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= localBanners.length) return;
    const copy = [...localBanners];
    const temp = copy[index];
    copy[index] = copy[targetIndex];
    copy[targetIndex] = temp;
    setLocalBanners(copy);
    showToast(`Banner slide moved ${direction}. Click "Save All Banners" to apply order.`);
  };

  const handleSaveSingleSlide = async (slideIndex: number) => {
    setSavingBanners(true);
    try {
      await onUpdateBanners(localBanners);
      showToast(`Banner #${slideIndex + 1} saved and live on homepage!`);
    } catch {
      /* error toast already shown */
    } finally {
      setSavingBanners(false);
    }
  };

  const handleSaveStoreSettings = async () => {
    setSavingSettings(true);
    const payload: Partial<StoreSettings> = {
      name: storeName.trim() || BRAND.name,
      logo: storeLogo.trim() || BRAND.logo || '/logo.png',
      about: storeAbout.trim() || BRAND.about,
      phone: storePhone.trim() || BRAND.phone,
      email: storeEmail.trim() || BRAND.email,
      address: storeAddress.trim() || PICKUP_LOCATIONS[0].address,
      freeShippingThreshold: Number(freeShippingThreshold) || 3000,
      paymentMethods,
      googleAnalyticsId: googleAnalyticsId.trim(),
      googleTagManagerId: googleTagManagerId.trim(),
      googleSiteVerification: googleSiteVerification.trim(),
      metaPixelId: metaPixelId.trim(),
      tiktokPixelId: tiktokPixelId.trim(),
      customHeadScript: customHeadScript.trim(),
      trackingEnabled,
    };
    try {
      if (onSaveSettings) {
        await onSaveSettings(payload);
        showToast('Settings & tracking configuration saved successfully!');
      }
    } catch (err) {
      console.error('Failed to save settings:', err);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestTracking = () => {
    setTestingTracking(true);
    setTimeout(() => {
      const gaActive = typeof window !== 'undefined' && (!!window.gtag || !!document.getElementById('ga4-tracking-script'));
      const metaActive = typeof window !== 'undefined' && (!!window.fbq || !!document.getElementById('fb-pixel-script'));
      const metaTag = typeof document !== 'undefined' ? document.querySelector('meta[name="google-site-verification"]') : null;
      const siteKitActive = !!metaTag && !!metaTag.getAttribute('content');

      setTestResult({
        ga: { active: gaActive, id: googleAnalyticsId.trim() },
        meta: { active: metaActive, id: metaPixelId.trim() },
        siteKit: { active: siteKitActive, token: metaTag?.getAttribute('content') || '' },
      });
      setTestingTracking(false);
    }, 500);
  };

  const handleLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLogoUploadError('Please select a valid image file (PNG, JPG, SVG, WebP)');
      e.target.value = '';
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setLogoUploadError('Image size exceeds 12MB limit. Please choose a smaller file.');
      e.target.value = '';
      return;
    }
    setLogoUploadError(null);
    try {
      const optimized = await readAndOptimizeImage(file, {
        maxWidth: 512,
        maxHeight: 512,
        quality: 0.9,
      });
      setStoreLogo(optimized);
      showToast('New icon loaded into preview! Click "Save Settings" to publish live.');
    } catch {
      setLogoUploadError('Could not read image file. Please try another.');
    }
    e.target.value = '';
  };

  // Stats calculation
  const stats = useMemo(() => {
    const inStockCount = products.filter((p) => p.inStock !== false).length;
    const totalRevenue = orders.reduce((sum, o) => sum + (o.total || 0), 0);
    const pendingOrders = orders.filter((o) => !o.stage || o.stage === 'placed' || o.stage === 'prep').length;

    const totalCustomers = (customers || []).length;
    const activeCustomers = (customers || []).filter((c) => c.status === 'active').length;
    const blockedCustomers = (customers || []).filter((c) => c.status === 'blocked').length;
    const customerSpendTotal = (customers || []).reduce((sum, c) => {
      const cleanCustPhone = (c.phone || '').replace(/\D/g, '');
      const custOrders = orders.filter((o) => {
        if (o.customerId && o.customerId === c.id) return true;
        if (o.customerEmail && c.email && o.customerEmail.toLowerCase() === c.email.toLowerCase()) return true;
        const cleanOrderPhone = (o.phone || '').replace(/\D/g, '');
        if (cleanCustPhone.length >= 7 && cleanOrderPhone.length >= 7) {
          if (cleanOrderPhone.endsWith(cleanCustPhone.slice(-7)) || cleanCustPhone.endsWith(cleanOrderPhone.slice(-7))) return true;
        }
        return false;
      });
      const orderSpend = custOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
      return sum + Math.max(c.totalSpent || 0, orderSpend);
    }, 0);

    return {
      totalProducts: products.length,
      totalCategories: categories.length,
      inStockCount,
      stockRate: products.length > 0 ? Math.round((inStockCount / products.length) * 100) : 100,
      totalOrders: orders.length,
      pendingOrders,
      totalRevenue,
      activeBanners: banners.length,
      totalCustomers,
      activeCustomers,
      blockedCustomers,
      customerSpendTotal,
    };
  }, [products, categories, orders, banners, customers]);

  const unassignedProducts = useMemo(() => {
    const validCatIds = new Set(categories.map((c) => c.id));
    return products.filter(
      (p) => !p.categoryId || p.categoryId === 'no-category' || !validCatIds.has(p.categoryId)
    );
  }, [products, categories]);

  const filteredProducts = useMemo(() => {
    const validCatIds = new Set(categories.map((c) => c.id));
    return products.filter((p) => {
      const isUnassigned =
        !p.categoryId || p.categoryId === 'no-category' || !validCatIds.has(p.categoryId);

      const matchesSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.categoryId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (isUnassigned && 'no category uncategorized unassigned'.includes(searchQuery.toLowerCase())) ||
        (p.badge && p.badge.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesCategory =
        productCategoryFilter === 'all'
          ? true
          : productCategoryFilter === 'no-category'
          ? isUnassigned
          : p.categoryId === productCategoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [products, searchQuery, productCategoryFilter, categories]);

  const filteredCategories = useMemo(() => {
    return localCategories.filter((c) =>
      c.name.toLowerCase().includes(categorySearch.toLowerCase()) ||
      c.tagline.toLowerCase().includes(categorySearch.toLowerCase()) ||
      c.id.toLowerCase().includes(categorySearch.toLowerCase())
    );
  }, [localCategories, categorySearch]);

  const filteredCustomers = useMemo(() => {

  return (customers || []).filter((c) => {
      const q = customerSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.city && c.city.toLowerCase().includes(q));

      const matchesStatus =
        customerStatusFilter === 'all'
          ? true
          : customerStatusFilter === 'active'
          ? c.status === 'active'
          : c.status === 'blocked';

      return matchesSearch && matchesStatus;
    });
  }, [customers, customerSearch, customerStatusFilter]);

    const tabContext = { Activity, AdminAnalyticsSettings, AlertCircle, ArrowDown, ArrowUp, BRAND, BannerSlideEditor, CATEGORY_ICON_OPTIONS, CITIES, CategoryEditorModal, CategoryIcon, Check, CheckCircle2, CustomerEditorModal, CustomerOrdersModal, Edit2, ExternalLink, FolderTree, History, ImageIcon, LayoutDashboard, Lock, LogOut, Mail, MapPin, Menu, NaturaActionCard, NaturaMetricCard, OrderEditorModal, OrderReceiptModal, PICKUP_LOCATIONS, POPULAR_CATEGORY_EMOJIS, PRESET_IMAGES, Package, Phone, Plus, ProductEditorModal, Receipt, RefreshCw, Save, onResetCatalog, Search, Settings, ShoppingBag, SidebarItem, Sliders, Sparkles, Store, Trash2, Upload, UserCheck, UserPlus, UserX, Users, X, activeTab, banners, categories, categorySearch, cn, customHeadScript, customerSearch, customerStatusFilter, customers, deletingCategory, deletingCustomer, deletingOrder, deletingProduct, editingCategory, editingCustomer, editingOrder, editingProduct, filteredCategories, filteredCustomers, filteredProducts, freeShippingThreshold, getCategoryIconMeta, googleAnalyticsId, googleSiteVerification, googleTagManagerId, handleAddNewSlide, handleDeleteSlide, handleLogoFileUpload, handleMoveCategory, handleMoveSlide, handleSaveCategoriesOrder, handleSaveSingleSlide, handleSaveStoreSettings, handleTestTracking, isCreatingCategory, isCreatingCustomer, isCreatingProduct, isCustomImageIcon, isPresetIcon, localBanners, localCategories, logoFileInputRef, logoInputUrl, logoUploadError, metaPixelId, mobileSidebarOpen, onAddCategory, onAddCustomer, onAddProduct, onClose, onDeleteCategory, onDeleteCustomer, onDeleteOrder, onDeleteProduct, onEditCategory, onEditCustomer, onEditOrder, onEditProduct, onLogout, onRefresh, onSaveSettings, onUpdateBanners, onUpdateCategories, onUpdateOrderStatus, open, orders, productCategoryFilter, products, readAndOptimizeImage, rs, savingBanners, savingCategories, savingSettings, searchQuery, setActiveTab, setCategorySearch, setCustomHeadScript, setCustomerSearch, setCustomerStatusFilter, setDeletingCategory, setDeletingCustomer, setDeletingOrder, setDeletingProduct, setEditingCategory, setEditingCustomer, setEditingOrder, setEditingProduct, setFreeShippingThreshold, setGoogleAnalyticsId, setGoogleSiteVerification, setGoogleTagManagerId, setIsCreatingCategory, setIsCreatingCustomer, setIsCreatingProduct, setLocalBanners, setLocalCategories, setLogoInputUrl, setLogoUploadError, setMetaPixelId, setMobileSidebarOpen, setProductCategoryFilter, setSavingBanners, setSavingCategories, setSavingSettings, setSearchQuery, setStoreAbout, setStoreAddress, setStoreEmail, setStoreLogo, setStoreName, setStorePhone, setTestResult, setTestingTracking, setTiktokPixelId, setToastMessage, setTrackingEnabled, setViewingCustomerOrders, setViewingSlipOrder, settings, showToast, stats, storeAbout, storeAddress, storeEmail, storeLogo, storeName, storePhone, testResult, testingTracking, tiktokPixelId, toastMessage, trackingEnabled, unassignedProducts, useEffect, useMemo, useRef, useState, viewingCustomerOrders, viewingSlipOrder, paymentMethods, setPaymentMethods };
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex h-[100dvh] bg-cream-100 text-palm-950 font-body antialiased overflow-hidden">
      {/* Toast notification */}
      {toastMessage && (
        <div className="fixed top-4 sm:top-5 left-1/2 -translate-x-1/2 z-[150] w-[92vw] sm:w-auto max-w-md flex items-center justify-center gap-2 rounded-full bg-palm-900 text-cream-50 px-4 sm:px-6 py-2.5 sm:py-3 shadow-lift text-xs font-bold animate-popIn border border-palm-700 text-center">
          <CheckCircle2 size={16} className="text-coral-500 shrink-0" />
          <span className="truncate sm:whitespace-normal">{toastMessage}</span>
        </div>
      )}

      {/* --- LEFT SIDEBAR --- */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] md:w-64 flex-col border-r border-palm-200/80 bg-white transition-transform duration-300 ease-in-out md:static md:translate-x-0 shadow-soft pb-safe',
          mobileSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-palm-100 px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={storeLogo || '/logo.png'}
              alt="Brand Logo"
              className="h-9 w-9 shrink-0 rounded-xl object-contain drop-shadow-sm"
            />
            <div className="flex flex-col leading-none min-w-0">
              <span className="font-display text-base font-extrabold text-palm-900 truncate">
                {storeName || 'Natura Coco'}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-palm-500">
                Admin Portal
              </span>
            </div>
          </div>
          <button
            onClick={() => setMobileSidebarOpen(false)}
            className="md:hidden flex h-9 w-9 items-center justify-center rounded-xl text-palm-500 hover:bg-palm-50 hover:text-palm-800 cursor-pointer shrink-0"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 min-h-0 space-y-1.5 p-3.5 overflow-y-auto touch-scroll no-scrollbar">
          <SidebarItem
            active={activeTab === 'dashboard'}
            onClick={() => {
              setActiveTab('dashboard');
              setMobileSidebarOpen(false);
            }}
            icon={<LayoutDashboard size={18} />}
            label="Dashboard"
          />

          <SidebarItem
            active={activeTab === 'products'}
            onClick={() => {
              setActiveTab('products');
              setMobileSidebarOpen(false);
            }}
            icon={<Package size={18} />}
            label="Products & Stock"
            badge={products.length.toString()}
          />

          <SidebarItem
            active={activeTab === 'categories'}
            onClick={() => {
              setActiveTab('categories');
              setMobileSidebarOpen(false);
            }}
            icon={<FolderTree size={18} />}
            label="Categories"
            badge={categories.length.toString()}
          />

          <SidebarItem
            active={activeTab === 'orders'}
            onClick={() => {
              setActiveTab('orders');
              setMobileSidebarOpen(false);
            }}
            icon={<ShoppingBag size={18} />}
            label="Customer Orders"
            badge={orders.length > 0 ? orders.length.toString() : undefined}
          />

          <SidebarItem
            active={activeTab === 'customers'}
            onClick={() => {
              setActiveTab('customers');
              setMobileSidebarOpen(false);
            }}
            icon={<Users size={18} />}
            label="Customers"
            badge={(customers || []).length.toString()}
          />

          <SidebarItem
            active={activeTab === 'banners'}
            onClick={() => {
              setLocalBanners(banners);
              setActiveTab('banners');
              setMobileSidebarOpen(false);
            }}
            icon={<Sliders size={18} />}
            label="Hero Banners"
            badge={banners.length.toString()}
          />

          <SidebarItem
            active={activeTab === 'blog'}
            onClick={() => {
              setActiveTab('blog');
              setMobileSidebarOpen(false);
            }}
            icon={<BookOpen size={18} />}
            label="Blog Posts"
          />

          <SidebarItem
            active={activeTab === 'analytics'}
            onClick={() => {
              setActiveTab('analytics');
              setMobileSidebarOpen(false);
            }}
            icon={<Activity size={18} />}
            label="Analytics & Pixels"
            badge={googleAnalyticsId || metaPixelId ? 'Connected' : undefined}
          />

          <SidebarItem
            active={activeTab === 'settings'}
            onClick={() => {
              setActiveTab('settings');
              setMobileSidebarOpen(false);
            }}
            icon={<Settings size={18} />}
            label="Website Settings"
          />
        </nav>

        <div className="border-t border-palm-100 p-3.5 space-y-2">
          <button
            onClick={onClose}
            className="flex w-full items-center justify-between rounded-2xl bg-cream-50 border border-palm-200 px-4 py-2.5 text-xs font-bold text-palm-900 hover:bg-palm-50 active:scale-95 transition shadow-soft cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Store size={16} className="text-palm-700" />
              <span>Back to Store</span>
            </span>
            <ExternalLink size={14} className="text-palm-400" />
          </button>

          {onLogout && (
            <button
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-coral-200 bg-coral-50/50 px-4 py-2 text-xs font-bold text-coral-600 hover:bg-coral-50 transition cursor-pointer"
            >
              <LogOut size={14} />
              <span>Sign Out of Admin</span>
            </button>
          )}
        </div>
      </aside>

      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-palm-950/40 backdrop-blur-xs md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* --- RIGHT MAIN PANEL --- */}
      <div className="flex flex-1 min-h-0 flex-col overflow-hidden bg-cream-50 min-w-0">
        <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-palm-200/70 bg-white/90 backdrop-blur px-3 sm:px-4 md:px-8 shadow-xs">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-palm-200 text-palm-700 md:hidden cursor-pointer"
              aria-label="Open admin navigation"
            >
              <Menu size={18} />
            </button>
            <span className="text-xs font-semibold text-palm-500 truncate">
              <span className="hidden min-[420px]:inline">
                Admin Portal <span className="mx-1 text-palm-300">/</span>{' '}
              </span>
              <span className="font-extrabold text-palm-900 capitalize font-display">
                {activeTab === 'banners'
                  ? 'Hero Banners'
                  : activeTab === 'analytics'
                  ? 'Analytics & Pixels'
                  : activeTab === 'settings'
                  ? 'Website Settings'
                  : activeTab === 'categories'
                  ? 'Categories'
                  : activeTab === 'customers'
                  ? 'Customers & CRM'
                  : activeTab}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              onClick={async () => {
                await onRefresh();
                showToast('Synchronized with backend server');
              }}
              className="btn-ghost py-2 px-2.5 sm:px-3.5 text-xs font-semibold cursor-pointer"
              aria-label="Refresh Data"
            >
              <RefreshCw size={14} className="text-palm-600" />
              <span className="hidden sm:inline">Refresh Data</span>
            </button>

            <div className="hidden min-[400px]:flex items-center gap-2 rounded-full border border-palm-200 bg-white px-2 sm:px-2.5 py-1 shadow-soft">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-palm-600 text-xs font-extrabold text-white">
                A
              </div>
              <div className="hidden sm:flex flex-col text-left text-[11px] leading-tight pr-1">
                <span className="font-extrabold text-palm-900 font-display">Admin</span>
                <span className="text-palm-500 text-[10px]">Manager</span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="btn-primary py-2 px-3 sm:px-4 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              Store View
            </button>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto touch-scroll p-3.5 sm:p-5 md:p-8 pb-safe no-scrollbar">
          {/* ========================================================= */}
          {/* TAB 1: DASHBOARD                                          */}
          {/* ========================================================= */}
          {activeTab === 'dashboard' && <AdminOverview context={tabContext} />}

          {/* ========================================================= */}
          {/* TAB 2: PRODUCTS & STOCK                                   */}
          {/* ========================================================= */}
          {activeTab === 'products' && <AdminProducts context={tabContext} />}

          {/* ========================================================= */}
          {/* TAB 3: CATEGORIES MANAGEMENT (REORDER, ICONS, MOVE PRODUCTS) */}
          {/* ========================================================= */}
          {activeTab === 'categories' && <AdminCategories context={tabContext} />}

          {/* ========================================================= */}
          {/* TAB 4: CUSTOMER ORDERS (With Edit, Delete, and Slip Icons) */}
          {/* ========================================================= */}
          {activeTab === 'orders' && <AdminOrders context={tabContext} />}

          {/* ========================================================= */}
          {/* TAB: CUSTOMER ACCOUNTS (FULL CRUD & CRM)                  */}
          {/* ========================================================= */}
          {activeTab === 'customers' && <AdminCustomers context={tabContext} />}

          {/* ========================================================= */}
          {/* TAB 5: CITY COVERAGE & DELIVERY                           */}
          {/* ========================================================= */}

          {/* ========================================================= */}
          {/* TAB 6: HERO BANNERS & SLIDERS                             */}
          {/* ========================================================= */}
          {activeTab === 'banners' && <AdminBanners context={tabContext} />}
          {activeTab === 'blog' && settings && <AdminBlog settings={settings} onSaveSettings={onSaveSettings} showToast={showToast} />}

          {/* ========================================================= */}
          {/* TAB 7: WEBSITE SETTINGS                                   */}
          {/* ========================================================= */}
          {activeTab === 'settings' && <AdminSettings context={tabContext} />}

          {/* ========================================================= */}
          {/* TAB: ANALYTICS & TRACKING PIXELS                          */}
          {/* ========================================================= */}
          {activeTab === 'analytics' && <AdminAnalytics context={tabContext} />}
        </main>
      </div>

      {/* --- IN-APP PRODUCT DELETE CONFIRMATION MODAL --- */}
      {deletingProduct && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-palm-950/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-3xl bg-white p-4 sm:p-6 shadow-lift border border-palm-200 space-y-4">
            <div className="flex items-center gap-3 text-coral-600">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-coral-100 text-coral-600">
                <Trash2 size={20} />
              </span>
              <div>
                <h3 className="font-display text-base font-extrabold text-palm-900">
                  Delete Product?
                </h3>
                <p className="text-xs text-palm-500">This action cannot be undone.</p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl bg-cream-50 p-3 border border-palm-100">
              <img
                src={deletingProduct.image}
                alt={deletingProduct.name}
                className="h-12 w-12 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0">
                <h4 className="font-extrabold text-xs text-palm-900 truncate">{deletingProduct.name}</h4>
                <p className="text-[11px] text-palm-500">{rs(deletingProduct.price)} · {deletingProduct.categoryId}</p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="btn-ghost py-2.5 px-5 text-xs font-bold cursor-pointer justify-center"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const name = deletingProduct.name;
                  await onDeleteProduct(deletingProduct.id);
                  setDeletingProduct(null);
                  showToast(`Product "${name}" deleted successfully!`);
                }}
                className="rounded-full bg-coral-600 hover:bg-coral-700 text-white px-6 py-2.5 text-xs font-bold shadow-soft transition active:scale-95 cursor-pointer text-center"
              >
                Yes, Delete Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- IN-APP CATEGORY DELETE CONFIRMATION MODAL --- */}
      {deletingCategory && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-palm-950/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-3xl bg-white p-4 sm:p-6 shadow-lift border border-palm-200 space-y-4">
            <div className="flex items-center gap-3 text-coral-600">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-coral-100 text-coral-600">
                <Trash2 size={20} />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-base font-extrabold text-palm-900">
                  Delete Category?
                </h3>
                <p className="text-xs text-palm-500 truncate">Remove &quot;{deletingCategory.name}&quot; from store.</p>
              </div>
            </div>

            {products.filter((p) => p.categoryId === deletingCategory.id).length > 0 && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-center gap-2">
                <AlertCircle size={16} className="text-amber-600 shrink-0" />
                <span>
                  Notice: {products.filter((p) => p.categoryId === deletingCategory.id).length} products are currently linked to this category.
                </span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingCategory(null)}
                className="btn-ghost py-2.5 px-5 text-xs font-bold cursor-pointer justify-center"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const name = deletingCategory.name;
                  await onDeleteCategory(deletingCategory.id);
                  setDeletingCategory(null);
                  showToast(`Category "${name}" deleted!`);
                }}
                className="rounded-full bg-coral-600 hover:bg-coral-700 text-white px-6 py-2.5 text-xs font-bold shadow-soft transition active:scale-95 cursor-pointer text-center"
              >
                Yes, Delete Category
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- IN-APP ORDER DELETE CONFIRMATION MODAL --- */}
      {deletingOrder && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-palm-950/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-3xl bg-white p-4 sm:p-6 shadow-lift border border-palm-200 space-y-4">
            <div className="flex items-center gap-3 text-coral-600">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-coral-100 text-coral-600">
                <Trash2 size={20} />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-base font-extrabold text-palm-900">
                  Delete Customer Order?
                </h3>
                <p className="text-xs text-palm-500">Order Ref: {deletingOrder.ref}</p>
              </div>
            </div>

            <p className="text-xs text-palm-600">
              Are you sure you want to delete order <strong>{deletingOrder.ref}</strong> placed by <strong>{deletingOrder.phone}</strong>?
            </p>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingOrder(null)}
                className="btn-ghost py-2.5 px-5 text-xs font-bold cursor-pointer justify-center"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ref = deletingOrder.ref;
                  await onDeleteOrder(ref);
                  setDeletingOrder(null);
                  showToast(`Order ${ref} deleted successfully!`);
                }}
                className="rounded-full bg-coral-600 hover:bg-coral-700 text-white px-6 py-2.5 text-xs font-bold shadow-soft transition active:scale-95 cursor-pointer text-center"
              >
                Yes, Delete Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- EDIT / CREATE PRODUCT MODAL --- */}
      {(editingProduct || isCreatingProduct) && (
        <ProductEditorModal
          key={editingProduct ? `product-edit-${editingProduct.id}` : 'product-create-new'}
          product={editingProduct}
          categories={categories}
          onClose={() => {
            setEditingProduct(null);
            setIsCreatingProduct(false);
          }}
          onSave={async (savedData) => {
            if (editingProduct) {
              await onEditProduct(editingProduct.id, savedData);
              showToast(`Product "${savedData.name}" updated successfully!`);
            } else {
              await onAddProduct(savedData);
              showToast(`New product "${savedData.name}" added!`);
            }
            setEditingProduct(null);
            setIsCreatingProduct(false);
          }}
        />
      )}

      {/* --- EDIT / CREATE CATEGORY MODAL --- */}
      {(editingCategory || isCreatingCategory) && (
        <CategoryEditorModal
          key={editingCategory ? `cat-edit-${editingCategory.id}` : 'cat-create-new'}
          category={editingCategory}
          onClose={() => {
            setEditingCategory(null);
            setIsCreatingCategory(false);
          }}
          onSave={async (catData) => {
            if (editingCategory) {
              await onEditCategory(editingCategory.id, catData);
              showToast(`Category "${catData.name}" updated!`);
            } else {
              await onAddCategory(catData);
              showToast(`Category "${catData.name}" created!`);
            }
            setEditingCategory(null);
            setIsCreatingCategory(false);
          }}
        />
      )}

      {/* --- EDIT ORDER MODAL --- */}
      {editingOrder && (
        <OrderEditorModal
          order={editingOrder}
          onClose={() => setEditingOrder(null)}
          onSave={async (updates) => {
            await onEditOrder(editingOrder.ref, updates);
            setEditingOrder(null);
            showToast(`Order ${editingOrder.ref} updated successfully!`);
          }}
        />
      )}

      {/* --- PRINT / SAVE PDF SLIP MODAL --- */}
      <OrderReceiptModal
        order={viewingSlipOrder}
        open={!!viewingSlipOrder}
        onClose={() => setViewingSlipOrder(null)}
      />

      {/* --- IN-APP CUSTOMER DELETE CONFIRMATION MODAL --- */}
      {deletingCustomer && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-palm-950/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-3xl bg-white p-4 sm:p-6 shadow-lift border border-palm-200 space-y-4">
            <div className="flex items-center gap-3 text-coral-600">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-coral-100 text-coral-600">
                <Trash2 size={20} />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-base font-extrabold text-palm-900">
                  Delete Customer Account?
                </h3>
                <p className="text-xs text-palm-500 truncate">{deletingCustomer.name} ({deletingCustomer.email})</p>
              </div>
            </div>

            <p className="text-xs text-palm-600 leading-relaxed">
              Are you sure you want to permanently delete customer account <strong>{deletingCustomer.name}</strong> ({deletingCustomer.phone})? This will revoke their account access.
            </p>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingCustomer(null)}
                className="btn-ghost py-2.5 px-5 text-xs font-bold cursor-pointer justify-center"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const name = deletingCustomer.name;
                  await onDeleteCustomer(deletingCustomer.id);
                  setDeletingCustomer(null);
                  showToast(`Customer "${name}" removed successfully!`);
                }}
                className="rounded-full bg-coral-600 hover:bg-coral-700 text-white px-6 py-2.5 text-xs font-bold shadow-soft transition active:scale-95 cursor-pointer text-center"
              >
                Yes, Delete Customer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- EDIT / CREATE CUSTOMER MODAL --- */}
      {(editingCustomer || isCreatingCustomer) && (
        <CustomerEditorModal
          key={editingCustomer ? `customer-edit-${editingCustomer.id}` : 'customer-create-new'}
          customer={editingCustomer}
          onClose={() => {
            setEditingCustomer(null);
            setIsCreatingCustomer(false);
          }}
          onSave={async (savedData) => {
            if (editingCustomer) {
              await onEditCustomer(editingCustomer.id, savedData);
              showToast(`Customer "${savedData.name}" updated successfully!`);
            } else {
              await onAddCustomer(savedData);
              showToast(`New customer "${savedData.name}" created!`);
            }
            setEditingCustomer(null);
            setIsCreatingCustomer(false);
          }}
        />
      )}

      {/* --- CUSTOMER ORDERS PREVIEW MODAL --- */}
      {viewingCustomerOrders && (
        <CustomerOrdersModal
          customer={viewingCustomerOrders}
          orders={orders.filter((o) => {
            if (o.customerId && o.customerId === viewingCustomerOrders.id) return true;
            if (o.customerEmail && viewingCustomerOrders.email && o.customerEmail.toLowerCase() === viewingCustomerOrders.email.toLowerCase()) return true;
            const cleanCustPhone = (viewingCustomerOrders.phone || '').replace(/\D/g, '');
            const cleanOrderPhone = (o.phone || '').replace(/\D/g, '');
            if (cleanCustPhone.length >= 7 && cleanOrderPhone.length >= 7) {
              if (cleanOrderPhone.endsWith(cleanCustPhone.slice(-7)) || cleanCustPhone.endsWith(cleanOrderPhone.slice(-7))) {
                return true;
              }
            }
            return false;
          })}
          onClose={() => setViewingCustomerOrders(null)}
          onViewSlip={(o) => {
            setViewingCustomerOrders(null);
            setViewingSlipOrder(o);
          }}
        />
      )}
    </div>
  );
}

