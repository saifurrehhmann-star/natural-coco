import type { Category, City, Customer, HeroSlide, OrderDetails, Product } from '@/types';

export interface AdminDashboardContext {
  // This adapter bridges the existing parent controller to focused tab views.
  // Common data collections remain typed below; the rest are UI callbacks and elements.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
  products: Product[];
  categories: Category[];
  banners: HeroSlide[];
  orders: OrderDetails[];
  customers: Customer[];
  CITIES: City[];
  localBanners: HeroSlide[];
  localCategories: Category[];
  filteredProducts: Product[];
  filteredCategories: Category[];
  filteredCustomers: Customer[];
  unassignedProducts: Product[];
}
