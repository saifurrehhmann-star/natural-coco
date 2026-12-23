import { useState, useEffect, useMemo, useRef } from 'react';
import { X, ArrowLeft, MapPin, Phone, Banknote, Check, Store, Truck, Zap, Landmark } from 'lucide-react';
import type { CartItem, LocationState, OrderRequest, Customer, StoreSettings } from '@/types';
import { activeCityName, activePickup } from '@/state';
import { cartItemLineTotal, cartTotal, computePricing, enabledPaymentMethods } from '@/pricing';
import { rs } from '@/utils/format';
import { cn } from '@/utils/cn';

interface Props {
  open: boolean;
  onClose: () => void;
  onBack: () => void;
  items: CartItem[];
  location: LocationState;
  customerUser?: Customer | null;
  settings?: StoreSettings;
  voucherCode?: string | null;
  /** Sends the order to the server; rejects with a readable message when it fails. */
  onPlaceOrder: (order: OrderRequest) => Promise<void>;
  onOpenPolicy?: (kind: 'privacy' | 'terms') => void;
  /** Set while the store is closed: Place Order is disabled and this notice is shown. */
  closedNotice?: string | null;
}

export function Checkout({ open, onClose, onBack, items, location, customerUser, settings, voucherCode, onPlaceOrder, onOpenPolicy, closedNotice }: Props) {
  const [address, setAddress] = useState(customerUser?.address || '');
  const [name, setName] = useState(customerUser?.name || '');
  const [phone, setPhone] = useState(customerUser?.phone || location.phone || '');
  const [payment, setPayment] = useState('cod');
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);

  // Auto-fill customer details whenever modal opens or customerUser changes
  useEffect(() => {
    if (open && customerUser) {
      if (customerUser.name) setName(customerUser.name);
      if (customerUser.phone) setPhone(customerUser.phone);
      if (customerUser.address) setAddress(customerUser.address);
    }
  }, [open, customerUser]);

  // When a customer signs out, remove their details from the form
  const previousCustomerId = useRef(customerUser?.id);
  useEffect(() => {
    if (previousCustomerId.current && !customerUser) {
      setName('');
      setAddress('');
      setPhone(location.phone || '');
    }
    previousCustomerId.current = customerUser?.id;
  }, [customerUser, location.phone]);

  // Use the phone number given in the delivery-location popup when none is entered yet
  useEffect(() => {
    if (open && location.phone) setPhone((current) => current || location.phone);
  }, [open, location.phone]);

  const enabledMethods = useMemo(() => enabledPaymentMethods(settings), [settings]);
  const selectedMethod = enabledMethods.find(method => method.id === payment) || enabledMethods[0];
  useEffect(() => {
    if (enabledMethods.length && !enabledMethods.some(method => method.id === payment)) setPayment(enabledMethods[0].id);
  }, [enabledMethods, payment]);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  if (!open) return null;

  const subtotal = cartTotal(items);
  const isPickup = location.mode === 'pickup';
  // Same calculation the server uses when it saves the order.
  const pricing = computePricing({
    subtotal,
    method: selectedMethod,
    isPickup,
    freeShippingThreshold: settings?.freeShippingThreshold,
    voucherCode,
  });
  const { deliveryFee, discount, total, freeShipping } = pricing;
  const feeCommunicated = pricing.feePending;

  const handlePlace = async () => {
    if (placing || closedNotice) return;
    if (!name.trim()) return setError('Please enter your name');
    const phoneDigits = phone.replace(/\D/g, '');
    if (!phone.trim()) return setError('Please enter your phone number');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) return setError('Please enter a valid phone number (e.g. 03XX XXX XXXX)');
    if (!isPickup && !address.trim()) return setError('Please enter your delivery address');
    if (!selectedMethod) return setError('Please choose a payment method');
    setError(null);
    const order: OrderRequest = {
      mode: location.mode,
      coverage: location.coverage,
      cityId: location.cityId,
      deliveryArea: location.deliveryArea || undefined,
      pickupId: location.pickupId,
      address: isPickup ? activePickup(location)?.address ?? '' : [location.deliveryArea, address.trim()].filter(Boolean).join(', '),
      phone: phone.trim(),
      customerName: name.trim(),
      items: items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        variations: item.variations.map((v) => ({ groupId: v.groupId, optionId: v.optionId })),
      })),
      paymentMethodId: selectedMethod.id,
      voucherCode: pricing.voucherCode,
    };
    setPlacing(true);
    try {
      await onPlaceOrder(order);
    } catch (err) {
      setError((err as Error)?.message || 'Could not place your order. Please try again.');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[88] flex justify-end">
      <div className="absolute inset-0 bg-palm-950/50 backdrop-blur-sm touch-none animate-fadeIn" onClick={onClose} />
      <aside className="relative flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-cream-50 shadow-lift animate-sheetUp sm:animate-popIn">
        <div className="flex items-center gap-3 border-b border-palm-100 px-4 sm:px-5 py-3.5 sm:py-4">
          <button
            onClick={onBack}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-palm-100 text-palm-700 active:scale-90 transition"
            aria-label="Back to cart"
          >
            <ArrowLeft size={20} />
          </button>
          <h2 className="flex-1 text-lg font-extrabold text-palm-900">Checkout</h2>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full text-palm-500 hover:bg-palm-100 active:scale-90 transition"
            aria-label="Close"
          >
            <X size={22} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto touch-scroll px-4 sm:px-5 py-4 no-scrollbar">
          {/* mode banner */}
          <div className="mb-4 flex items-center gap-2 rounded-2xl bg-palm-50 px-3 py-2.5 text-xs font-semibold text-palm-700">
            {isPickup ? <Store size={15} className="shrink-0" /> : <Truck size={15} className="shrink-0" />}
            {isPickup ? (
              <span className="min-w-0">
                Pickup at <span className="text-palm-900">{activePickup(location)?.name}</span>
              </span>
            ) : (
              <span className="min-w-0">
                Delivery to <span className="text-palm-900">{activeCityName(location)}</span>{location.deliveryArea && <span className="text-palm-900"> · {location.deliveryArea}</span>} ·{' '}
                {selectedMethod?.etaKarachi || ''}
              </span>
            )}
          </div>

          {customerUser && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-50 border border-emerald-200/90 p-3 text-xs text-emerald-900 shadow-soft animate-fadeIn">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white text-xs font-black shadow-xs">
                  {customerUser.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="font-extrabold text-emerald-900 leading-tight truncate">
                    Welcome, {customerUser.name}
                  </p>
                  <p className="text-[11px] text-emerald-700">
                    Your details have been automatically filled from your profile.
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-200/80 px-2.5 py-1 text-[10px] font-black text-emerald-900 uppercase tracking-wider">
                <Check size={11} className="stroke-[3]" /> Auto-Filled
              </span>
            </div>
          )}

          <h3 className="text-sm font-bold uppercase tracking-wider text-palm-500">
            {isPickup ? 'Contact Details' : 'Delivery Details'}
          </h3>

          <div className="mt-3 space-y-3">
            <Field label="Full Name">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="checkout-input"
              />
            </Field>
            <Field label="Phone Number" icon={<Phone size={16} />}>
              <input
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03XX XXX XXXX"
                className="checkout-input pl-10"
              />
            </Field>
            {!isPickup && (
              <Field label="Delivery Address" icon={<MapPin size={16} />}>
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House #, street, area, nearest landmark"
                  rows={3}
                  className="checkout-input pl-10 resize-none"
                />
              </Field>
            )}
            {isPickup && (
              <div className="rounded-2xl border border-palm-200 bg-white p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-palm-500">
                  Pickup Address
                </p>
                <p className="mt-1 text-sm font-medium text-palm-900">
                  {activePickup(location)?.address}
                </p>
                <a
                  href={activePickup(location)?.mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-palm-600 underline underline-offset-2"
                >
                  <MapPin size={13} /> Open in Maps
                </a>
              </div>
            )}
          </div>

          <h3 className="mt-6 text-sm font-bold uppercase tracking-wider text-palm-500">
            Payment &amp; Delivery Method
          </h3>
          <div className="mt-3 space-y-2.5">
            {enabledMethods.map((method, index) => <PaymentOption
              key={method.id}
              active={selectedMethod?.id === method.id}
              onClick={() => setPayment(method.id)}
              icon={method.id === 'bykea' ? <Zap size={20} /> : method.id.includes('bank') ? <Landmark size={20} /> : <Banknote size={20} />}
              badge={method.title || `Option ${index + 1}`}
              label={method.label}
              points={method.details}
              extraTitle={method.extraTitle}
              extraPoints={method.extraDetails}
            />)}
            {!enabledMethods.length && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">No payment methods are currently available. Please contact the store.</p>}

          </div>

          {/* summary */}
          <h3 className="mt-6 text-sm font-bold uppercase tracking-wider text-palm-500">
            Order Summary
          </h3>
          <div className="mt-3 rounded-2xl bg-white p-4 shadow-soft">
            {items.map((i) => (
              <div key={i.key} className="flex justify-between py-1 text-sm">
                <span className="text-palm-700">
                  {i.quantity}× {i.name}
                </span>
                <span className="font-semibold text-palm-900">
                  {rs(cartItemLineTotal(i))}
                </span>
              </div>
            ))}
            <div className="mt-2 border-t border-palm-100 pt-2">
              <SummaryLine label="Items" value={rs(subtotal)} />
              {discount > 0 && (
                <SummaryLine label={`Discount (${pricing.voucherCode})`} value={`- ${rs(discount)}`} />
              )}
              <SummaryLine
                label={isPickup ? 'Pickup' : 'Delivery Charges'}
                value={
                  isPickup || freeShipping
                    ? 'Free'
                    : feeCommunicated
                      ? 'Communicated with Confirmation'
                      : rs(deliveryFee)
                }
                highlight={feeCommunicated}
              />
              <div className="mt-2 flex items-center justify-between border-t border-palm-100 pt-2">
                <span className="font-extrabold text-palm-900">Total</span>
                <span className="text-lg font-extrabold text-coral-600">{rs(total)}</span>
              </div>
              {feeCommunicated && (
                <p className="mt-2 rounded-xl bg-amber-50 border border-amber-200/80 px-2.5 py-2 text-[11px] font-semibold text-amber-900">
                  {selectedMethod?.paymentStatus}. Delivery charges will be communicated with Order Confirmation.
                </p>
              )}
            </div>
          </div>

          <p className="mt-4 text-center text-[11px] text-palm-400">
            By placing your order you agree to our{' '}
            <button type="button" onClick={() => onOpenPolicy?.('terms')} className="underline underline-offset-2 hover:text-palm-600">Terms</button>
            {' '}&amp;{' '}
            <button type="button" onClick={() => onOpenPolicy?.('privacy')} className="underline underline-offset-2 hover:text-palm-600">Privacy Policy</button>.
          </p>
        </div>

        <div className="shrink-0 border-t border-palm-100 bg-white px-4 sm:px-5 pt-3 pb-safe">
          {closedNotice && (
            <p role="status" className="mb-2.5 rounded-xl bg-coral-50 border border-coral-200 px-3 py-2 text-xs font-semibold text-coral-700">
              {closedNotice}
            </p>
          )}
          {error && !closedNotice && (
            <p className="mb-2.5 rounded-xl bg-coral-50 border border-coral-200 px-3 py-2 text-xs font-semibold text-coral-700 animate-fadeIn">
              {error}
            </p>
          )}
          <button type="button" onClick={handlePlace} disabled={!selectedMethod || placing || !!closedNotice} className="btn-primary w-full py-4 disabled:opacity-50">
            {closedNotice ? 'Store Closed' : <><Check size={18} /> Place Order — {rs(total)}</>}
          </button>
        </div>
      </aside>
    </div>
  );
}

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-xs font-bold uppercase tracking-wider text-palm-500">
        {label}
      </label>
      <div className="relative mt-1.5">
        {icon && (
          <span className="pointer-events-none absolute left-3 top-3.5 text-palm-400">
            {icon}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}

function PaymentOption({
  active,
  onClick,
  icon,
  badge,
  label,
  points,
  extraTitle,
  extraPoints,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  badge: string;
  label: string;
  points: string[];
  extraTitle?: string;
  extraPoints?: string[];
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.99]',
        active
          ? 'border-palm-600 bg-palm-50 shadow-soft'
          : 'border-palm-200 bg-white hover:border-palm-300',
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
          active ? 'bg-palm-600 text-white' : 'bg-palm-100 text-palm-600'
        )}
      >
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[10px] font-extrabold uppercase tracking-wider text-coral-600">
          {badge}
        </span>
        <span className="block text-sm font-extrabold text-palm-900 leading-snug">{label}</span>
        <ul className="mt-1 space-y-0.5 text-xs text-palm-600 list-disc pl-4">
          {points.map((pt) => (
            <li key={pt} className="leading-snug break-words">{pt}</li>
          ))}
        </ul>
        {!!extraPoints?.length && (
          <span className="mt-2 block border-t border-palm-200/80 pt-2">
            {extraTitle && <span className="block text-xs font-extrabold text-palm-900">{extraTitle}</span>}
            <ul className="mt-1 space-y-0.5 text-xs text-palm-600 list-disc pl-4">
              {extraPoints.map((pt) => (
                <li key={pt} className="leading-snug break-words">{pt}</li>
              ))}
            </ul>
          </span>
        )}
      </span>
      {active && (
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-palm-600 text-white">
          <Check size={14} />
        </span>
      )}
    </button>
  );
}

function SummaryLine({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-2 py-0.5 text-sm">
      <span className="text-palm-600 shrink-0">{label}</span>
      <span
        className={cn(
          'text-right font-semibold',
          highlight ? 'text-xs text-amber-800 font-bold' : 'text-palm-900'
        )}
      >
        {value}
      </span>
    </div>
  );
}
