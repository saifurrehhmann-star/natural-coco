export type CityId =
  | 'karachi'
  | 'lahore'
  | 'islamabad'
  | 'rawalpindi'
  | 'faisalabad'
  | 'multan'
  | 'peshawar'
  | 'quetta';

export interface City {
  id: CityId;
  name: string;
  province: string;
  deliveryFee: number;
  deliveryEta: string;
  karachiOnly: boolean;
}

export interface PickupLocation {
  id: string;
  city: string;
  name: string;
  address: string;
  mapUrl: string;
  hours: string;
  readyIn: string;
}

export type VariationType = 'single' | 'multi';

export interface VariationOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface VariationGroup {
  id: string;
  name: string;
  type: VariationType;
  required: boolean;
  options: VariationOption[];
}

export type CategoryId = string;

export interface Category {
  id: string;
  name: string;
  tagline: string;
  nationwide: boolean;
  emoji: string;
}

export interface ProductFAQ {
  question: string;
  answer: string;
}

export type CityVisibility = 'nationwide' | 'karachi_only' | 'custom';

export interface Product {
  id: string;
  categoryId: CategoryId;
  name: string;
  image: string;
  price: number;
  originalPrice?: number;
  unit?: string;
  badge?: string;
  description: string;
  size?: string;
  howToUse?: string;
  benefits?: string[];
  faqs?: ProductFAQ[];
  cityVisibility?: CityVisibility;
  allowedCityIds?: CityId[];
  inStock?: boolean;
  variations?: VariationGroup[];
}

export interface CartVariation {
  groupId: string;
  groupName: string;
  optionId: string;
  label: string;
  priceDelta: number;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  image: string;
  basePrice: number;
  variations: CartVariation[];
  quantity: number;
}

export type FulfillmentMode = 'delivery' | 'pickup';

export interface LocationState {
  mode: FulfillmentMode;
  cityId: CityId | null;
  pickupId: string | null;
  phone: string;
  coverage: 'karachi' | 'nationwide' | null;
  deliveryArea: string;
}

export interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  price: string;
  cta: string;
  /** Category the button scrolls to. Empty: the top of the shop section. */
  ctaCategoryId?: string;
  image: string;
  align?: 'left' | 'right';
  tone: 'palm' | 'cream' | 'coral';
}

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  image: string;
  category: string;
  readTime: string;
  /** Full article, one entry per paragraph (shown when "Read More" is opened). */
  content: string[];
}

export interface OrderDetails {
  ref: string;
  mode: FulfillmentMode;
  cityId: CityId | null;
  deliveryArea?: string;
  pickup: PickupLocation | null;
  address: string;
  phone: string;
  customerName?: string;
  customerEmail?: string;
  customerId?: string;
  items: CartItem[];
  itemsTotal: number;
  discount?: number;
  voucherCode?: string;
  tax: number;
  deliveryFee: number;
  total: number;
  paymentMethod: string;
  paymentMethodId?: string;
  paymentStatus?: string;
  notes?: string;
  placedAt: string;
  eta: string;
  stage?: OrderStage;
  createdAt?: string;
}

export type OrderStage = 'placed' | 'prep' | 'transit' | 'delivered';

/** What the storefront sends when placing an order; the server prices it. */
export interface OrderRequest {
  mode: FulfillmentMode;
  coverage: LocationState['coverage'];
  cityId: CityId | null;
  deliveryArea?: string;
  pickupId: string | null;
  address: string;
  phone: string;
  customerName: string;
  items: { productId: string; quantity: number; variations: { groupId: string; optionId: string }[] }[];
  paymentMethodId: string;
  voucherCode?: string | null;
  notes?: string;
}

/** Public, minimal order status returned by the tracking endpoint. */
export interface OrderTracking {
  ref: string;
  stage: OrderStage;
  paymentStatus?: string;
  deliveryFee: number;
  total: number;
  eta: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  password?: string;
  city?: string;
  address?: string;
  registeredAt: string;
  totalOrders?: number;
  totalSpent?: number;
  status: 'active' | 'blocked';
  notes?: string;
}

export interface StoreSettings {
  name: string;
  logo: string;
  phone: string;
  whatsapp: string;
  email: string;
  about: string;
  address: string;
  freeShippingThreshold: number;
  paymentMethods?: PaymentMethodSetting[];
  // Tracking & Pixels
  googleAnalyticsId?: string;
  googleTagManagerId?: string;
  googleSiteVerification?: string;
  metaPixelId?: string;
  tiktokPixelId?: string;
  customHeadScript?: string;
  trackingEnabled?: boolean;
  // Social links shown in the footer (an empty link hides its icon)
  facebookUrl?: string;
  instagramUrl?: string;
  twitterUrl?: string;
  /** Where new-order emails go. Empty: the store's sending (SMTP) account. */
  orderNotifyEmail?: string;
  /** Blog posts edited in the admin panel. Empty: the built-in posts are shown. */
  blogPosts?: BlogPost[];
  /** Google Maps link: makes the footer address clickable. */
  addressMapUrl?: string;
  /** Lines of the strip under the hero banner. Not set: the built-in lines are shown. */
  promiseStrip?: string[];
  /** "+" quick-add button on product cards. Not set: shown. */
  quickAddEnabled?: boolean;
  /** Daily ordering hours (Pakistan time). Not set or switched off: orders are taken all day. */
  storeHours?: StoreHours;
}

/** Daily ordering hours, edited in Admin → Settings. */
export interface StoreHours {
  /** Off: the store takes orders all day (unless closedNow). */
  enabled: boolean;
  /** "HH:MM", 24-hour, Pakistan time. */
  open: string;
  /** "HH:MM"; earlier than open means the store closes after midnight. */
  close: string;
  /** Manual switch: closes the store right now, whatever the hours. */
  closedNow: boolean;
  /** Optional custom notice; empty uses the built-in one with the hours. */
  closedMessage: string;
}

/** A customer's own order, as shown under "My Orders". */
export interface CustomerOrderSummary {
  ref: string;
  placedAt: string;
  stage: OrderStage;
  total: number;
  deliveryFee: number;
  paymentMethod: string;
  paymentMethodId?: string;
  paymentStatus: string;
  eta?: string;
  items: { name: string; quantity: number }[];
}

export interface PaymentMethodSetting {
  id: string;
  title: string;
  label: string;
  details: string[];
  /** Optional second list shown under the details, e.g. "Bank Details:". */
  extraTitle?: string;
  extraDetails?: string[];
  deliveryFee: number | null;
  paymentStatus: string;
  orderMethod?: string;
  orderMethodKarachi?: string;
  orderMethodNationwide?: string;
  etaKarachi?: string;
  etaNationwide?: string;
  enabled: boolean;
}
