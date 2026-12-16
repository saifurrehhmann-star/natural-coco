import { ChevronRight } from 'lucide-react';
import type { Category, Product } from '@/types';
import { ProductCard } from './ProductCard';
import { CategoryIcon } from '@/utils/icons';

interface Props {
  category: Category;
  products: Product[];
  onOpenProduct: (p: Product) => void;
  onQuickAdd?: (p: Product) => void;
  onSeeAll?: (category: Category) => void;
}

export function CategorySection({ category, products, onOpenProduct, onQuickAdd, onSeeAll }: Props) {
  if (products.length === 0) return null;

  return (
    <section id={`category-${category.id}`} className="mx-auto max-w-6xl scroll-mt-20 px-4 sm:px-6">
      <div className="reveal mb-4 flex items-center justify-between gap-2.5 sm:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <span className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-2xl bg-palm-100 text-palm-700">
            <CategoryIcon emoji={category.emoji} size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg sm:text-2xl font-extrabold text-palm-900 truncate">
              {category.name}
            </h2>
            <p className="text-xs text-palm-500 sm:text-sm truncate">
              {products.length} {products.length === 1 ? 'item' : 'items'} · {category.tagline}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSeeAll?.(category)}
          className="shrink-0 whitespace-nowrap flex items-center gap-1 rounded-full border border-palm-200 bg-white/90 hover:bg-palm-50 px-3 py-1.5 text-xs sm:text-sm font-bold text-palm-700 hover:text-palm-900 shadow-2xs transition active:scale-95 cursor-pointer"
        >
          <span>See All</span>
          <ChevronRight size={15} />
        </button>
      </div>

      {/* horizontal scroll on mobile, grid on desktop */}
      <div className="-mx-4 px-4 scroll-px-4 sm:mx-0 sm:px-0 sm:scroll-px-0 flex gap-3 overflow-x-auto overscroll-x-contain touch-pan-x touch-pan-y pb-2 no-scrollbar snap-x sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible lg:grid-cols-4 sm:snap-none sm:pb-0">
        {products.map((p, i) => (
          <div key={p.id} className="snap-start flex">
            <ProductCard
              product={p}
              onOpen={onOpenProduct}
              onQuickAdd={onQuickAdd}
              index={i}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
