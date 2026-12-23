import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { OrderDetails, OrderRequest, Product, CartVariation, Category } from '@/types';
import { repriceCartItems } from '@/pricing';
import {
  useLocationState,
  useCart,
  useHeroVariant,
  useScrollReveal,
  useStoreData,
  useCustomerAuth,
  isProductVisibleInLocation,
} from '@/state';
import {
  initializeTracking,
  trackPageView,
  trackViewProduct,
  trackAddToCart,
  trackPurchase,
  trackInitiateCheckout,
} from '@/utils/analytics';
import { cartTotal } from '@/pricing';
import { PolicyModal, type PolicyKind } from '@/components/PolicyModal';
import { promiseStripLines } from '@/utils/promiseStrip';
import { useCloseOnBack } from '@/utils/backButton';

import { Header } from '@/components/Header';
import { Hero } from '@/components/Hero';
import { HeroSwitcher } from '@/components/HeroSwitcher';
import { CategorySection } from '@/components/CategorySection';
import { CategoryProductsModal } from '@/components/CategoryProductsModal';
import { ProductModal } from '@/components/ProductModal';
import { CartDrawer } from '@/components/CartDrawer';
import { Checkout } from '@/components/Checkout';
import { OrderConfirmation } from '@/components/OrderConfirmation';
import { BlogSection } from '@/components/BlogSection';
import { AboutSection } from '@/components/AboutSection';
import { Footer } from '@/components/Footer';
import { FloatingCartBar } from '@/components/FloatingCartBar';
import { LocationSelector } from '@/components/LocationSelector';
// The admin panel is only downloaded when an admin opens it.
const AdminDashboard = lazy(() =>
  import('@/components/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
import { AuthModal } from '@/components/AuthModal';
import { ADMIN_TOKEN_KEY, hasAdminToken, validateAdminSession } from '@/api';
import { storeClosedMessage } from '@/utils/storeHours';
import { useStoreOpen } from '@/utils/useStoreOpen';
import { StoreClosedPopup } from '@/components/StoreClosedPopup';

type Overlay = 'location' | 'product' | 'cart' | 'checkout' | 'confirmation' | 'admin' | 'auth' | null;

/** sessionStorage flag: the "Store Closed" popup was already shown in this visit. */
const CLOSED_POPUP_KEY = 'natura-closed-popup-seen';

export default function App() {
  const { location, saveLocation } = useLocationState();
  const { items, addItem, updateQuantity, removeItem, clearCart } = useCart();
  const { variant: heroVariant, setVariant: setHeroVariant } = useHeroVariant();
  const { customer: customerUser, logout: handleCustomerLogout, saveCustomerSession, refreshCustomer } = useCustomerAuth();
  useScrollReveal();

  // Admin authentication state with persistence (a signed token from the server)
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(() => hasAdminToken());

  const {
    products,
    categories,
    banners,
    orders,
    customers,
    settings,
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
    refreshData,
    refreshOrders,
  } = useStoreData(isAdminLoggedIn);

  const [overlay, setOverlay] = useState<Overlay>(null);
  const [policy, setPolicy] = useState<PolicyKind | null>(null);
  const closePolicy = useCallback(() => setPolicy(null), []);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [selectedSeeAllCategory, setSelectedSeeAllCategory] = useState<Category | null>(null);
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [barVisible, setBarVisible] = useState(true);
  const [voucherCode, setVoucherCode] = useState<string | null>(null);

  // Cart lines always show the latest catalog prices (the server charges these).
  const pricedItems = useMemo(() => repriceCartItems(items, products), [items, products]);

  const handleAdminLogin = useCallback((token: string) => {
    try {
      localStorage.setItem(ADMIN_TOKEN_KEY, token);
    } catch {
      // LocalStorage might be disabled or full
    }
    setIsAdminLoggedIn(true);
    setOverlay('admin');
  }, []);

  const handleAdminLogout = useCallback(() => {
    setIsAdminLoggedIn(false);
    try {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch {
      // LocalStorage might be disabled
    }
    setOverlay(null);
  }, []);

  useEffect(() => {
    if (!isAdminLoggedIn) return;
    let active = true;
    void validateAdminSession().then((valid) => {
      if (active && !valid) handleAdminLogout();
    });
    return () => { active = false; };
  }, [handleAdminLogout, isAdminLoggedIn]);

  // force the city selector open on first load if no city chosen
  const needsLocation = !location.coverage || (location.coverage === 'karachi' && !location.deliveryArea);

  useEffect(() => {
    if (needsLocation) setOverlay('location');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Escape closes the open customer-facing window (the admin panel handles its own keys)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedSeeAllCategory) {
        setSelectedSeeAllCategory(null);
        return;
      }
      setOverlay((current) => {
        if (current === 'location') return needsLocation ? current : null;
        if (current === 'product' || current === 'cart' || current === 'checkout' || current === 'auth' || current === 'confirmation') return null;
        return current;
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [needsLocation, selectedSeeAllCategory]);

  // Phone/browser Back closes the open window instead of leaving the site.
  // (The first-visit location picker must be answered, so Back still leaves there.)
  useCloseOnBack(selectedSeeAllCategory !== null, () => setSelectedSeeAllCategory(null));
  useCloseOnBack(overlay !== null && !(overlay === 'location' && needsLocation), () => {
    if (overlay === 'checkout') {
      setOverlay('cart'); // Back from checkout returns to the cart, like its own back arrow
      return;
    }
    if (overlay === 'product') setActiveProduct(null);
    if (overlay === 'confirmation') setOrder(null);
    setOverlay(null);
  });
  useCloseOnBack(policy !== null, closePolicy);

  // lock background scroll while any overlay or category modal is open
  useEffect(() => {
    const open = overlay !== null || selectedSeeAllCategory !== null;
    document.documentElement.style.overflow = open ? 'hidden' : '';
    document.body.style.overflow = open ? 'hidden' : '';
    document.documentElement.style.overscrollBehaviorY = open ? 'contain' : '';
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      document.documentElement.style.overscrollBehaviorY = '';
    };
  }, [overlay, selectedSeeAllCategory]);

  const promiseLines = useMemo(
    () => promiseStripLines(settings.promiseStrip, settings.freeShippingThreshold),
    [settings.promiseStrip, settings.freeShippingThreshold]
  );

  // Dynamically filter categories & products based on city visibility
  const visibleCategories = useMemo(() => {
    return categories.map((c) => ({
      category: c,
      products: products.filter(
        (p) => p.categoryId === c.id && isProductVisibleInLocation(p, location)
      ),
    })).filter((group) => group.products.length > 0);
  }, [categories, products, location]);

  // Initialize tracking pixels & Google Analytics. Keyed on the tracking fields only:
  // settings are re-read in the background (store timing etc.), and other changes must
  // not reload the pixels or count an extra page view.
  const trackingKey = JSON.stringify([
    settings.trackingEnabled,
    settings.googleAnalyticsId,
    settings.googleTagManagerId,
    settings.googleSiteVerification,
    settings.metaPixelId,
    settings.tiktokPixelId,
    settings.customHeadScript,
  ]);
  useEffect(() => {
    initializeTracking(settings);
    trackPageView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackingKey]);

  const openProduct = useCallback((p: Product) => {
    setActiveProduct(p);
    setOverlay('product');
    trackViewProduct(p);
  }, []);

  const quickAdd = useCallback(
    (p: Product) => {
      if (p.variations && p.variations.length > 0) {
        openProduct(p);
        return;
      }
      addItem(p, [], 1);
      trackAddToCart(p, 1, p.price);
      setOverlay('cart');
    },
    [addItem, openProduct]
  );

  // The "+" on product cards can be turned off in Admin → Products & Stock.
  const quickAddOnCards = settings.quickAddEnabled === false ? undefined : quickAdd;
  // Outside the store's ordering hours: notice under the header, ordering disabled.
  const storeOpen = useStoreOpen(settings.storeHours);
  const closedNotice = storeOpen ? null : storeClosedMessage(settings.storeHours);
  // The closed popup shows once per visit (browser tab), when no other popup is open.
  const [closedPopupSeen, setClosedPopupSeen] = useState(() => {
    try {
      return sessionStorage.getItem(CLOSED_POPUP_KEY) === '1';
    } catch {
      return false;
    }
  });
  const dismissClosedPopup = useCallback(() => {
    setClosedPopupSeen(true);
    try {
      sessionStorage.setItem(CLOSED_POPUP_KEY, '1');
    } catch {
      /* storage unavailable: hidden for this page view only */
    }
  }, []);

  const handleAddFromModal = useCallback(
    (product: Product, variations: CartVariation[], quantity: number) => {
      addItem(product, variations, quantity);
      const delta = variations.reduce((sum, v) => sum + v.priceDelta, 0);
      trackAddToCart(product, quantity, product.price + delta);
      setOverlay('cart');
    },
    [addItem]
  );

  // Throws when the server rejects the order; Checkout shows the message.
  const handlePlaceOrder = useCallback(
    async (request: OrderRequest) => {
      const saved: OrderDetails = await recordOrder(request);
      setOrder(saved);
      try {
        trackPurchase(saved);
      } catch (err) {
        console.warn('Purchase tracking failed:', err);
      }
      clearCart();
      setVoucherCode(null);
      setOverlay('confirmation');
      if (customerUser) void refreshCustomer();
    },
    [clearCart, recordOrder, customerUser, refreshCustomer]
  );

  const cartCount = pricedItems.reduce((s, i) => s + i.quantity, 0);

  // show/hide floating cart bar based on scroll + open overlays
  useEffect(() => {
    if (overlay !== null) {
      setBarVisible(false);
      return;
    }
    const onScroll = () => setBarVisible(window.scrollY > 600 || window.scrollY < 120);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [overlay]);

  return (
    <div className="min-h-screen bg-cream-50 overflow-x-clip">
      <Header
        location={location}
        cartCount={cartCount}
        logo={settings.logo}
        brandName={settings.name}
        isAdminLoggedIn={isAdminLoggedIn}
        customerUser={customerUser}
        onOpenLocation={() => setOverlay('location')}
        onOpenCart={() => setOverlay('cart')}
        onOpenAdmin={() => {
          if (isAdminLoggedIn) {
            setOverlay('admin');
          } else {
            setOverlay('auth');
          }
        }}
        onOpenAuth={() => setOverlay('auth')}
        onLogoutAdmin={handleAdminLogout}
        onLogoutCustomer={handleCustomerLogout}
        closedNotice={closedNotice}
      />

      <main>
        <Hero
          variant={heroVariant}
          slides={banners}
          onCta={(slide) => {
            // Scroll to the banner's category; if it is hidden or not set, to the top of the shop.
            const target = (slide.ctaCategoryId && document.getElementById(`category-${slide.ctaCategoryId}`)) || document.getElementById('shop');
            target?.scrollIntoView({ behavior: 'smooth' });
          }}
        />
        <HeroSwitcher variant={heroVariant} onChange={setHeroVariant} />

        {/* Shop */}
        <div
          id="shop"
          className="scroll-mt-20 space-y-10 py-12 sm:space-y-14 sm:py-16"
        >
          {/* promise strip (lines editable in Admin → Hero Banners) */}
          {promiseLines.length > 0 && (
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="reveal flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-3xl bg-palm-700 px-5 py-4 text-center text-sm font-semibold text-cream-50 sm:justify-between">
                {promiseLines.map((line, index) => (
                  <span key={index} className="inline-flex items-center gap-2">
                    <Sparkles size={16} className="text-cream-300" /> {line}
                  </span>
                ))}
              </div>
            </div>
          )}

          {visibleCategories.map(({ category, products: catProducts }) => (
            <CategorySection
              key={category.id}
              category={category}
              products={catProducts}
              onOpenProduct={openProduct}
              onQuickAdd={quickAddOnCards}
              onSeeAll={(cat) => setSelectedSeeAllCategory(cat)}
            />
          ))}
        </div>

        <BlogSection posts={settings.blogPosts} />
        <AboutSection />
      </main>

      <Footer
        logo={settings.logo}
        brandName={settings.name}
        brandAbout={settings.about}
        phone={settings.phone}
        whatsapp={settings.whatsapp}
        email={settings.email}
        address={settings.address}
        addressMapUrl={settings.addressMapUrl}
        facebookUrl={settings.facebookUrl}
        instagramUrl={settings.instagramUrl}
        twitterUrl={settings.twitterUrl}
        onOpenPolicy={setPolicy}
        hasFloatingBar={barVisible && pricedItems.length > 0}
      />

      <FloatingCartBar
        items={pricedItems}
        onOpen={() => setOverlay('cart')}
        visible={barVisible}
      />

      {/* Category Products Full View Modal ("See All") */}
      <CategoryProductsModal
        open={selectedSeeAllCategory !== null}
        category={selectedSeeAllCategory}
        products={
          selectedSeeAllCategory
            ? products.filter(
                (p) =>
                  p.categoryId === selectedSeeAllCategory.id &&
                  isProductVisibleInLocation(p, location)
              )
            : []
        }
        onClose={() => setSelectedSeeAllCategory(null)}
        onOpenProduct={openProduct}
        onQuickAdd={quickAddOnCards}
      />

      {/* Overlays */}
      <LocationSelector
        open={overlay === 'location'}
        onClose={() => setOverlay(null)}
        onSave={saveLocation}
        initial={location}
        forceOpen={needsLocation && overlay === 'location'}
      />

      <ProductModal
        product={overlay === 'product' ? activeProduct : null}
        onClose={() => {
          setActiveProduct(null);
          setOverlay(null);
        }}
        onAdd={handleAddFromModal}
      />

      <CartDrawer
        open={overlay === 'cart'}
        onClose={() => setOverlay(null)}
        items={pricedItems}
        products={products}
        settings={settings}
        voucherCode={voucherCode}
        onApplyVoucher={setVoucherCode}
        location={location}
        onInc={(key) => updateQuantity(key, 1)}
        onDec={(key) => updateQuantity(key, -1)}
        onRemove={removeItem}
        onCheckout={() => {
          trackInitiateCheckout(pricedItems, cartTotal(pricedItems));
          setOverlay('checkout');
        }}
        onEditItem={(p) => {
          setActiveProduct(p);
          setOverlay('product');
        }}
        closedNotice={closedNotice}
      />

      <Checkout
        open={overlay === 'checkout'}
        onClose={() => setOverlay(null)}
        onBack={() => setOverlay('cart')}
        items={pricedItems}
        location={location}
        customerUser={customerUser}
        settings={settings}
        voucherCode={voucherCode}
        onPlaceOrder={handlePlaceOrder}
        onOpenPolicy={setPolicy}
        closedNotice={closedNotice}
      />

      <StoreClosedPopup open={!!closedNotice && !closedPopupSeen && overlay === null} message={closedNotice || ''} onClose={dismissClosedPopup} />

      <PolicyModal
        kind={policy}
        onClose={closePolicy}
        storeName={settings.name}
        phone={settings.whatsapp || settings.phone}
        email={settings.email}
        freeShippingThreshold={settings.freeShippingThreshold}
      />

      <OrderConfirmation
        order={overlay === 'confirmation' ? order : null}
        whatsapp={settings.whatsapp || settings.phone}
        paymentMethods={settings.paymentMethods}
        onClose={() => {
          setOrder(null);
          setOverlay(null);
        }}
      />

      {overlay === 'admin' && (
      <Suspense fallback={null}>
      <AdminDashboard
        open={overlay === 'admin'}
        onClose={() => setOverlay(null)}
        products={products}
        categories={categories}
        banners={banners}
        orders={orders}
        customers={customers}
        settings={settings}
        onSaveSettings={saveSettings}
        onAddProduct={addProduct}
        onEditProduct={editProduct}
        onDeleteProduct={removeProduct}
        onAddCategory={addCategory}
        onEditCategory={editCategory}
        onDeleteCategory={removeCategory}
        onUpdateCategories={updateAllCategories}
        onAddCustomer={addCustomer}
        onEditCustomer={editCustomer}
        onDeleteCustomer={removeCustomer}
        onUpdateBanners={updateAllBanners}
        onUpdateOrderStatus={changeOrderStatus}
        onEditOrder={editOrder}
        onDeleteOrder={removeOrder}
        onRefresh={refreshData}
        onRefreshOrders={refreshOrders}
        onLogout={handleAdminLogout}
      />
      </Suspense>
      )}

      <AuthModal
        open={overlay === 'auth'}
        onClose={() => setOverlay((current) => (current === 'auth' ? null : current))}
        isAdminLoggedIn={isAdminLoggedIn}
        onAdminLogin={handleAdminLogin}
        onLogout={handleAdminLogout}
        customerUser={customerUser}
        onCustomerLogin={saveCustomerSession}
        onCustomerLogout={handleCustomerLogout}
      />
    </div>
  );
}
