import { useState } from 'react';
import {
  X,
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  Tag,
  ArrowRight,
  Pencil,
} from 'lucide-react';
import type { CartItem, LocationState, Product, StoreSettings } from '@/types';
import { getEta, activeCityName, activePickup } from '@/state';
import {
  cartItemLineTotal,
  cartTotal,
  computePricing,
  defaultPaymentMethod,
  isProductVisibleInLocation,
  normalizeVoucher,
} from '@/pricing';
import { rs } from '@/utils/format';
import { cn } from '@/utils/cn';

interface Props {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  /** Live catalog from the database (used for "edit item" and suggestions). */
  products: Product[];
  settings?: StoreSettings;
  voucherCode: string | null;
  onApplyVoucher: (code: string | null) => void;
  location: LocationState;
  onInc: (key: string) => void;
  onDec: (key: string) => void;
  onRemove: (key: string) => void;
  onCheckout: () => void;
  onEditItem: (p: Product) => void;
  /** Set while the store is closed: checkout is disabled and this notice is shown. */
  closedNotice?: string | null;
}

const UPSERT_IDS = ['x-cookie', 'x-water'];

export function CartDrawer({
  open,
  onClose,
  items,
  products,
  settings,
  voucherCode,
  onApplyVoucher,
  location,
  onInc,
  onDec,
  onRemove,
  onCheckout,
  onEditItem,
  closedNotice,
}: Props) {
  const [voucher, setVoucher] = useState(voucherCode ?? '');
  const [attemptedVoucher, setAttemptedVoucher] = useState<string | null>(voucherCode);

  if (!open) return null;

  const appliedVoucher = attemptedVoucher;
  const subtotal = cartTotal(items);
  // Estimate with the payment method checkout pre-selects; checkout shows the final amount.
  const pricing = computePricing({
    subtotal,
    method: defaultPaymentMethod(settings),
    isPickup: location.mode === 'pickup',
    freeShippingThreshold: settings?.freeShippingThreshold,
    voucherCode,
  });
  const { deliveryFee, discount, total } = pricing;

  const applyVoucher = () => {
    const code = voucher.trim().toUpperCase() || null;
    setAttemptedVoucher(code);
    onApplyVoucher(normalizeVoucher(code));
  };

  const upsells = products.filter(
    (p) => UPSERT_IDS.includes(p.id) && isProductVisibleInLocation(p, location) && !items.some((i) => i.productId === p.id)
  );

  return (
    <div className="fixed inset-0 z-[85] flex justify-end">
      <div className="absolute inset-0 bg-palm-950/50 backdrop-blur-sm touch-none animate-fadeIn" onClick={onClose} />
      <aside className="relative flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-cream-50 shadow-lift animate-sheetUp sm:animate-popIn">
        {/* header */}
        <div className="flex items-center justify-between border-b border-palm-100 px-4 sm:px-5 py-3.5 sm:py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag size={20} className="text-palm-700" />
            <h2 className="text-lg font-extrabold text-palm-900">Your Order</h2>
            <span className="chip bg-palm-100 text-palm-700">
              {items.reduce((s, i) => s + i.quantity, 0)}
            </span>
          </div>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full text-palm-500 hover:bg-palm-100 active:scale-90 transition"
            aria-label="Close cart"
          >
            <X size={22} />
          </button>
        </div>

        {/* delivery mode line */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-palm-50 px-4 sm:px-5 py-2.5 text-xs font-semibold text-palm-700">
          <span className="min-w-0 truncate">
            {location.mode === 'pickup' ? 'Pickup from' : 'Delivering to'}{' '}
            <span className="text-palm-900">
              {location.mode === 'pickup'
                ? activePickup(location)?.name ?? 'Karachi store'
                : activeCityName(location) ?? '—'}
            </span>
          </span>
          {location.deliveryArea && <span className="w-full text-palm-600">Area: <strong className="text-palm-900">{location.deliveryArea}</strong></span>}
          <span className="shrink-0 text-palm-500">{getEta(location)}</span>
        </div>

        {/* items */}
        <div className="flex-1 min-h-0 overflow-y-auto touch-scroll px-4 sm:px-5 py-4 no-scrollbar">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-palm-100 text-palm-400">
                <ShoppingBag size={28} />
              </span>
              <p className="text-sm font-medium text-palm-600">
                Your cart is empty.<br />Add some fresh coconuts to get started.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => {
                const product = products.find((p) => p.id === item.productId);
                const variationText = item.variations
                  .map((v) => v.label)
                  .join(' · ');
                return (
                  <li
                    key={item.key}
                    className="flex gap-3 rounded-2xl bg-white p-3 shadow-soft"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-16 w-16 shrink-0 rounded-xl object-cover"
                    />
                    <div className="flex flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold leading-tight text-palm-900">
                          {item.name}
                        </h3>
                        <button
                          onClick={() => onRemove(item.key)}
                          className="text-palm-400 hover:text-coral-600 transition"
                          aria-label="Remove item"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      {variationText && (
                        <p className="mt-0.5 text-xs text-palm-500">{variationText}</p>
                      )}
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="flex items-center gap-1 rounded-full border border-palm-200 bg-cream-50 p-0.5">
                          <button
                            onClick={() => onDec(item.key)}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-palm-700 active:scale-90 transition"
                            aria-label="Decrease"
                          >
                            <Minus size={15} />
                          </button>
                          <span className="w-6 text-center text-sm font-bold text-palm-900">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => onInc(item.key)}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-palm-700 active:scale-90 transition"
                            aria-label="Increase"
                          >
                            <Plus size={15} />
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          {product && (
                            <button
                              onClick={() => onEditItem(product)}
                              className="text-palm-400 hover:text-palm-700 transition"
                              aria-label="Edit item"
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          <span className="text-sm font-extrabold text-palm-900">
                            {rs(cartItemLineTotal(item))}
                          </span>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* upsells */}
          {items.length > 0 && upsells.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-palm-500">
                Complete your order
              </p>
              <div className="flex gap-2 overflow-x-auto overscroll-x-contain touch-pan-x touch-pan-y no-scrollbar">
                {upsells.map((p) => (
                  <UpsertCard key={p.id} product={p} onAdd={() => onEditItem(p)} />
                ))}
              </div>
            </div>
          )}

          {/* voucher */}
          {items.length > 0 && (
            <div className="mt-5">
              <div className="flex items-center gap-2 rounded-2xl border border-palm-200 bg-white p-1.5">
                <Tag size={16} className="ml-2 text-palm-400" />
                <input
                  value={voucher}
                  onChange={(e) => setVoucher(e.target.value.toUpperCase())}
                  placeholder="Promo code (try COCO10)"
                  className="flex-1 min-w-0 bg-transparent px-1 py-2 text-base sm:text-sm font-medium text-palm-900 outline-none placeholder:text-slate-400"
                />
                <button
                  onClick={applyVoucher}
                  className="shrink-0 rounded-xl bg-palm-100 px-3 py-2 text-xs font-bold text-palm-800 active:scale-95 transition"
                >
                  Apply
                </button>
              </div>
              {appliedVoucher && voucherCode === appliedVoucher && (
                <p className="mt-2 text-xs font-semibold text-palm-600">
                  Code {voucherCode} applied — 10% off
                </p>
              )}
              {appliedVoucher && voucherCode !== appliedVoucher && (
                <p className="mt-2 text-xs font-semibold text-coral-600">
                  Invalid code
                </p>
              )}
            </div>
          )}
        </div>

        {/* totals + checkout */}
        {items.length > 0 && (
          <div className="border-t border-palm-100 bg-white px-4 sm:px-5 pt-4 pb-safe">
            <Line label="Items Total" value={rs(subtotal)} />
            {discount > 0 && (
              <Line label="Discount" value={`- ${rs(discount)}`} accent />
            )}
            <Line
              label={location.mode === 'pickup' ? 'Pickup' : 'Delivery Charges'}
              value={
                location.mode === 'pickup' || pricing.freeShipping
                  ? 'Free'
                  : pricing.feePending
                    ? 'Communicated with Confirmation'
                    : rs(deliveryFee)
              }
            />
            <div className="mt-2 flex items-center justify-between border-t border-palm-100 pt-2">
              <span className="text-base font-extrabold text-palm-900">Total Payable</span>
              <span className="text-xl font-extrabold text-coral-600">{rs(total)}</span>
            </div>
            {closedNotice && (
              <p role="status" className="mt-3 rounded-xl bg-coral-50 border border-coral-200 px-3 py-2 text-xs font-semibold text-coral-700">
                {closedNotice}
              </p>
            )}
            <button onClick={onCheckout} disabled={!!closedNotice} className="btn-primary mt-3 w-full py-4 disabled:opacity-50">
              {closedNotice ? 'Store Closed' : <>Checkout <ArrowRight size={18} /></>}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

function Line({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-1 text-sm">
      <span className="text-palm-600">{label}</span>
      <span className={cn('font-semibold', accent ? 'text-palm-600' : 'text-palm-900')}>
        {value}
      </span>
    </div>
  );
}

function UpsertCard({
  product,
  onAdd,
}: {
  product: Product;
  onAdd: () => void;
}) {
  return (
    <button
      onClick={onAdd}
      className="flex w-36 shrink-0 items-center gap-2 rounded-2xl bg-palm-50 p-2 text-left transition hover:bg-palm-100 active:scale-95"
    >
      <img src={product.image} alt={product.name} className="h-11 w-11 rounded-lg object-cover" />
      <span className="flex flex-col">
        <span className="text-xs font-bold leading-tight text-palm-900 line-clamp-1">
          {product.name}
        </span>
        <span className="text-xs font-semibold text-coral-600">{rs(product.price)}</span>
        <span className="text-[10px] font-semibold text-palm-500">+ Add</span>
      </span>
    </button>
  );
}
