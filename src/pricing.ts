/**
 * Shared pricing & catalog rules.
 *
 * This module is pure (no React, no DOM) so the storefront, the checkout and
 * the Express server all compute prices, fees and product visibility with the
 * exact same logic. The server is the source of truth: it re-prices every
 * order with these functions using the products stored in MongoDB.
 */
import type {
  CartItem,
  CartVariation,
  LocationState,
  PaymentMethodSetting,
  Product,
  StoreSettings,
} from './types';
import { DEFAULT_PAYMENT_METHODS } from './paymentMethods';

/** Promo codes accepted by the store (code -> fraction of the items total). */
export const VOUCHERS: Record<string, number> = {
  COCO10: 0.1,
};

export function normalizeVoucher(code?: string | null): string | null {
  const value = String(code || '').trim().toUpperCase();
  return value && value in VOUCHERS ? value : null;
}

/** Payment methods saved by the admin, or the defaults when none are configured. */
export function resolvePaymentMethods(settings?: Pick<StoreSettings, 'paymentMethods'> | null): PaymentMethodSetting[] {
  const saved = settings?.paymentMethods;
  return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_PAYMENT_METHODS;
}

export function enabledPaymentMethods(settings?: Pick<StoreSettings, 'paymentMethods'> | null): PaymentMethodSetting[] {
  return resolvePaymentMethods(settings).filter((method) => method.enabled);
}

/** The method checkout pre-selects: COD when available, otherwise the first enabled one. */
export function defaultPaymentMethod(settings?: Pick<StoreSettings, 'paymentMethods'> | null): PaymentMethodSetting | undefined {
  const methods = enabledPaymentMethods(settings);
  return methods.find((method) => method.id === 'cod') ?? methods[0];
}

export interface PricingInput {
  subtotal: number;
  method?: PaymentMethodSetting | null;
  isPickup: boolean;
  freeShippingThreshold?: number;
  voucherCode?: string | null;
}

export interface PricingResult {
  subtotal: number;
  discount: number;
  voucherCode: string | null;
  /** Always 0 now (the store charges no tax). Kept so older orders that recorded a tax still read correctly. */
  tax: number;
  deliveryFee: number;
  /** True when the delivery fee is confirmed by the store after the order. */
  feePending: boolean;
  /** True when the free-shipping threshold removed the delivery fee. */
  freeShipping: boolean;
  total: number;
}

export function computePricing({
  subtotal,
  method,
  isPickup,
  freeShippingThreshold = 0,
  voucherCode,
}: PricingInput): PricingResult {
  const voucher = normalizeVoucher(voucherCode);
  const discount = voucher ? Math.round(subtotal * VOUCHERS[voucher]) : 0;
  const tax = 0;
  const feePending = !isPickup && (method?.deliveryFee === null || method?.deliveryFee === undefined) && !!method;
  const baseFee = isPickup || feePending ? 0 : Math.max(0, Number(method?.deliveryFee) || 0);
  const freeShipping = baseFee > 0 && freeShippingThreshold > 0 && subtotal >= freeShippingThreshold;
  const deliveryFee = freeShipping ? 0 : baseFee;
  const total = Math.max(0, subtotal + deliveryFee - discount);
  return { subtotal, discount, voucherCode: voucher, tax, deliveryFee, feePending, freeShipping, total };
}

export function cartItemUnitPrice(item: Pick<CartItem, 'basePrice' | 'variations'>): number {
  return item.basePrice + item.variations.reduce((sum, v) => sum + (Number(v.priceDelta) || 0), 0);
}

export function cartItemLineTotal(item: Pick<CartItem, 'basePrice' | 'variations' | 'quantity'>): number {
  return cartItemUnitPrice(item) * item.quantity;
}

export function cartTotal(items: Pick<CartItem, 'basePrice' | 'variations' | 'quantity'>[]): number {
  return items.reduce((sum, item) => sum + cartItemLineTotal(item), 0);
}

export function cartKey(productId: string, variations: Pick<CartVariation, 'groupId' | 'optionId'>[]): string {
  const v = variations
    .map((x) => `${x.groupId}:${x.optionId}`)
    .sort()
    .join('|');
  return `${productId}__${v}`;
}

export class OrderValidationError extends Error {}

export interface OrderItemRequest {
  productId: string;
  quantity: number;
  variations?: { groupId: string; optionId: string }[];
}

/**
 * Builds priced cart lines from the live catalog. Unknown products, sold-out
 * products and invalid variation choices raise an OrderValidationError.
 */
export function buildOrderItems(requested: OrderItemRequest[], products: Product[]): CartItem[] {
  if (!Array.isArray(requested) || requested.length === 0) {
    throw new OrderValidationError('Your cart is empty.');
  }
  if (requested.length > 50) {
    throw new OrderValidationError('Too many different items in one order.');
  }
  return requested.map((line) => {
    const product = products.find((p) => p.id === String(line?.productId));
    if (!product) {
      throw new OrderValidationError('An item in your cart is no longer available. Please remove it and try again.');
    }
    if (product.inStock === false) {
      throw new OrderValidationError(`"${product.name}" is currently out of stock.`);
    }
    const quantity = Math.floor(Number(line.quantity));
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 99) {
      throw new OrderValidationError(`Please choose a quantity between 1 and 99 for "${product.name}".`);
    }
    const groups = product.variations || [];
    const chosen = Array.isArray(line.variations) ? line.variations : [];
    const variations: CartVariation[] = [];
    for (const choice of chosen) {
      const group = groups.find((g) => g.id === String(choice?.groupId));
      const option = group?.options.find((o) => o.id === String(choice?.optionId));
      if (!group || !option) {
        throw new OrderValidationError(`An option selected for "${product.name}" is no longer available. Please re-add it to your cart.`);
      }
      if (group.type === 'single' && variations.some((v) => v.groupId === group.id)) {
        throw new OrderValidationError(`Please choose only one ${group.name} for "${product.name}".`);
      }
      if (!variations.some((v) => v.groupId === group.id && v.optionId === option.id)) {
        variations.push({ groupId: group.id, groupName: group.name, optionId: option.id, label: option.label, priceDelta: option.priceDelta });
      }
    }
    for (const group of groups) {
      if (group.required && group.options.length > 0 && !variations.some((v) => v.groupId === group.id)) {
        throw new OrderValidationError(`Please choose a ${group.name} for "${product.name}".`);
      }
    }
    return {
      key: cartKey(product.id, variations),
      productId: product.id,
      name: product.name,
      image: product.image,
      basePrice: product.price,
      variations,
      quantity,
    };
  });
}

/**
 * Refreshes cart lines with the latest catalog prices (for display). Lines
 * whose product is missing keep their stored values.
 */
export function repriceCartItems(items: CartItem[], products: Product[]): CartItem[] {
  if (products.length === 0) return items;
  return items.map((item) => {
    const product = products.find((p) => p.id === item.productId);
    if (!product) return item;
    return {
      ...item,
      name: product.name,
      image: product.image,
      basePrice: product.price,
      variations: item.variations.map((v) => {
        const option = product.variations?.find((g) => g.id === v.groupId)?.options.find((o) => o.id === v.optionId);
        return option ? { ...v, label: option.label, priceDelta: option.priceDelta } : v;
      }),
    };
  });
}

export function isKarachiLocation(location: Pick<LocationState, 'mode' | 'coverage' | 'cityId'>): boolean {
  return location.mode === 'pickup' || location.coverage === 'karachi' || location.cityId === 'karachi';
}

export function isProductVisibleInLocation(
  product: Product,
  location: Pick<LocationState, 'mode' | 'coverage' | 'cityId'>
): boolean {
  if (product.inStock === false) return false;
  const isKarachi = isKarachiLocation(location);

  if (product.cityVisibility === 'nationwide') return true;
  if (product.cityVisibility === 'karachi_only') return isKarachi;
  if (product.cityVisibility === 'custom') {
    const allowed = product.allowedCityIds || [];
    if (isKarachi) return allowed.includes('karachi');
    // Nationwide customers do not pick a specific city, so a custom product is
    // offered to them when it is enabled for at least one city outside Karachi.
    if (location.coverage === 'nationwide' || !location.cityId) return allowed.some((id) => id !== 'karachi');
    return allowed.includes(location.cityId);
  }
  // Legacy products without a visibility setting
  if (product.categoryId === 'fresh-coconuts') return true;
  return isKarachi;
}
