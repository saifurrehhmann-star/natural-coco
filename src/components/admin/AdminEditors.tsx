import type React from 'react';
import { useRef, useState } from 'react';
import { FolderTree, ShoppingBag, MapPin, Plus, Trash2, Edit2, CheckCircle2, Save, X, Sliders, Sparkles, Upload, Image as ImageIcon, AlertCircle, ArrowUp, ArrowDown, Receipt, UserPlus, Lock } from 'lucide-react';
import type { Product, Category, HeroSlide, OrderDetails, OrderStage, CityVisibility, CityId, Customer } from '@/types';
import { CITIES } from '@/data';
import { rs } from '@/utils/format';
import { cn } from '@/utils/cn';
import { CategoryIcon, CATEGORY_ICON_OPTIONS, getCategoryIconMeta, POPULAR_CATEGORY_EMOJIS, isCustomImageIcon, isPresetIcon } from '@/utils/icons';
import { readAndOptimizeImage } from '@/utils/image';
import { PRESET_IMAGES } from './constants';

// Banner Slide Editor Component
export function BannerSlideEditor({
  slide,
  index,
  totalSlides,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onDelete,
  onSaveThisSlide,
  onChange,
}: {
  slide: HeroSlide;
  index: number;
  totalSlides: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onSaveThisSlide: () => void;
  onChange: (s: HeroSlide) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDeviceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const optimized = await readAndOptimizeImage(file, {
        maxWidth: 1600,
        maxHeight: 1200,
        quality: 0.84,
      });
      onChange({ ...slide, image: optimized });
    } catch {
      // Fallback ignored cleanly if image cannot be read
    }
    e.target.value = '';
  };

  return (
    <div className="rounded-3xl border border-palm-200/80 bg-white p-4 sm:p-6 shadow-card space-y-4 hover:border-palm-300 transition">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-palm-100 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="chip bg-palm-800 text-cream-50 font-bold text-xs px-2.5 py-1">
            Slide #{index + 1} of {totalSlides}
          </span>
          <span className="font-display text-sm sm:text-base font-extrabold text-palm-900 truncate max-w-[12rem] sm:max-w-xs">
            {slide.title || 'Untitled Banner'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl bg-palm-50 border border-palm-200 p-0.5">
            <button
              type="button"
              disabled={!canMoveUp}
              onClick={onMoveUp}
              title="Move Slide Up"
              className="p-1 text-palm-700 hover:text-palm-900 disabled:opacity-30 disabled:hover:text-palm-700 cursor-pointer"
            >
              <ArrowUp size={15} />
            </button>
            <button
              type="button"
              disabled={!canMoveDown}
              onClick={onMoveDown}
              title="Move Slide Down"
              className="p-1 text-palm-700 hover:text-palm-900 disabled:opacity-30 disabled:hover:text-palm-700 cursor-pointer"
            >
              <ArrowDown size={15} />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-xs font-bold text-palm-600 hidden sm:inline">Color Tone:</label>
            <select
              value={slide.tone}
              onChange={(e) => onChange({ ...slide, tone: e.target.value as HeroSlide['tone'] })}
              className="rounded-xl border border-palm-200 bg-cream-50 px-2.5 py-1 text-xs font-bold text-palm-900 cursor-pointer"
            >
              <option value="palm">Palm Green</option>
              <option value="cream">Cream Natural</option>
              <option value="coral">Coral Vibrant</option>
            </select>
          </div>

          <button
            type="button"
            onClick={onDelete}
            title="Delete this banner slide"
            className="flex h-7 w-7 items-center justify-center rounded-xl border border-coral-200 bg-coral-50/70 text-coral-600 hover:bg-coral-100 transition active:scale-95 cursor-pointer"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="space-y-3">
          <label className="text-xs font-extrabold uppercase tracking-wider text-palm-600 block">
            Banner Picture & Preview
          </label>

          <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-palm-100 border border-palm-200 shadow-soft">
            <img
              src={slide.image}
              alt={slide.title}
              className="h-full w-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = PRESET_IMAGES[0].url;
              }}
            />
            <span className="absolute bottom-2 left-2 chip bg-black/70 text-white text-[10px] backdrop-blur font-bold">
              Current Live Photo
            </span>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            onChange={handleDeviceUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 rounded-2xl border border-palm-200 bg-palm-50/80 py-2.5 text-xs font-extrabold text-palm-900 hover:bg-palm-100 hover:border-palm-300 transition shadow-soft cursor-pointer"
          >
            <Upload size={14} className="text-coral-500" />
            <span>Upload Picture from Computer / Mobile</span>
          </button>

          <div>
            <span className="text-[10px] font-bold text-palm-500 block mb-1">Or Paste Image URL:</span>
            <input
              type="url"
              value={slide.image}
              onChange={(e) => onChange({ ...slide, image: e.target.value })}
              className="checkout-input py-2 text-base sm:text-xs"
              placeholder="https://..."
            />
          </div>
        </div>

        <div className="space-y-3 md:col-span-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-palm-700 block mb-1">Badge / Eyebrow</label>
              <input
                type="text"
                value={slide.eyebrow}
                onChange={(e) => onChange({ ...slide, eyebrow: e.target.value })}
                placeholder="e.g. Bundle Deal, Fresh Squeeze"
                className="checkout-input py-2 text-base sm:text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-palm-700 block mb-1">Price Tag Text</label>
              <input
                type="text"
                value={slide.price}
                onChange={(e) => onChange({ ...slide, price: e.target.value })}
                placeholder="e.g. From Rs. 1,200"
                className="checkout-input py-2 text-base sm:text-xs font-bold"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-palm-700 block mb-1">Headline Title</label>
            <input
              type="text"
              value={slide.title}
              onChange={(e) => onChange({ ...slide, title: e.target.value })}
              placeholder="e.g. Coconut Water 6-Pack"
              className="checkout-input py-2 text-base sm:text-xs font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-palm-700 block mb-1">Subtitle Text</label>
            <input
              type="text"
              value={slide.subtitle}
              onChange={(e) => onChange({ ...slide, subtitle: e.target.value })}
              placeholder="e.g. Six chilled bottles of pure coconut water delivered across Pakistan."
              className="checkout-input py-2 text-base sm:text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-palm-700 block mb-1">CTA Button Text</label>
              <input
                type="text"
                value={slide.cta}
                onChange={(e) => onChange({ ...slide, cta: e.target.value })}
                placeholder="e.g. Order Bundle Now"
                className="checkout-input py-2 text-base sm:text-xs font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-palm-700 block mb-1">Image Alignment</label>
              <select
                value={slide.align || 'right'}
                onChange={(e) => onChange({ ...slide, align: e.target.value as HeroSlide['align'] })}
                className="checkout-input py-2 text-base sm:text-xs cursor-pointer"
              >
                <option value="right">Right Side</option>
                <option value="left">Left Side</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end">
            <button
              type="button"
              onClick={onSaveThisSlide}
              className="btn-primary py-2 px-5 text-xs font-bold shadow-soft flex items-center gap-1.5 cursor-pointer"
            >
              <Save size={13} />
              <span>Save This Slide Live</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Sidebar Item
export function SidebarItem({
  active,
  onClick,
  icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'group flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-xs font-bold transition-all duration-200 cursor-pointer',
        active
          ? 'bg-palm-800 text-cream-50 shadow-soft font-extrabold'
          : 'text-palm-700 hover:bg-palm-100/70 hover:text-palm-950'
      )}
    >
      <span className="flex items-center gap-3">
        <span className={cn('transition-colors', active ? 'text-cream-300' : 'text-palm-500 group-hover:text-palm-800')}>
          {icon}
        </span>
        <span className="font-display">{label}</span>
      </span>
      {badge && (
        <span
          className={cn(
            'chip text-[10px] font-bold py-0.5 px-2',
            active ? 'bg-palm-700 text-cream-100' : 'bg-palm-100 text-palm-700'
          )}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

// Metric Card
export function NaturaMetricCard({ label, value, badge }: { label: string; value: string; badge?: string }) {
  return (
    <div className="relative rounded-3xl border border-palm-200/80 bg-white p-3.5 sm:p-5 shadow-card hover:shadow-lift transition-all duration-300">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-palm-500">{label}</span>
        {badge && (
          <span className="hidden min-[400px]:inline-flex chip bg-palm-50 text-palm-700 text-[10px] py-0.5 font-bold border border-palm-200">
            {badge}
          </span>
        )}
      </div>
      <div className="mt-2 font-display text-lg sm:text-3xl font-extrabold tracking-tight text-palm-900 break-words">
        {value}
      </div>
    </div>
  );
}

// Action Card
export function NaturaActionCard({
  title,
  highlight,
  actionText,
  onClick,
}: {
  title: string;
  highlight: string;
  actionText: string;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="group cursor-pointer rounded-3xl border border-palm-200/80 bg-white p-3.5 sm:p-5 shadow-card hover:border-coral-400 hover:shadow-lift transition-all duration-300"
    >
      <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-palm-500">{title}</span>
      <div className="mt-1.5 sm:mt-2 font-display text-lg sm:text-2xl font-extrabold text-coral-600">
        {highlight}
      </div>
      <div className="mt-2.5 sm:mt-3 flex items-center gap-1 text-[11px] font-bold text-palm-800 group-hover:text-coral-600 transition">
        <span>{actionText}</span>
      </div>
    </div>
  );
}

// Full Product Specs Editor Modal
export function ProductEditorModal({
  product,
  categories,
  onClose,
  onSave,
}: {
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSave: (p: Partial<Product>) => Promise<Product | unknown>;
}) {
  const isEdit = !!product;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(product?.name || '');
  const [categoryId, setCategoryId] = useState(product?.categoryId || categories[0]?.id || 'fresh-coconuts');
  const [price, setPrice] = useState(product?.price !== undefined ? product.price.toString() : '');
  const [originalPrice, setOriginalPrice] = useState(product?.originalPrice ? product.originalPrice.toString() : '');
  const [unit, setUnit] = useState(product?.unit || '');
  const [badge, setBadge] = useState(product?.badge || '');
  const [image, setImage] = useState(product?.image || '');
  const [size, setSize] = useState(product?.size || '');
  const [description, setDescription] = useState(product?.description || '');
  const [howToUse, setHowToUse] = useState(product?.howToUse || '');
  const [cityVisibility, setCityVisibility] = useState<CityVisibility>(product?.cityVisibility || 'nationwide');
  const [allowedCityIds, setAllowedCityIds] = useState<CityId[]>(product?.allowedCityIds || ['karachi']);
  const [inStock, setInStock] = useState(product?.inStock !== false);

  const [benefits, setBenefits] = useState<string[]>(product?.benefits ? product.benefits : []);
  const [newBenefitText, setNewBenefitText] = useState('');

  const [faqs, setFaqs] = useState<{ question: string; answer: string }[]>(
    product?.faqs ? product.faqs : []
  );

  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleDeviceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const optimized = await readAndOptimizeImage(file, {
        maxWidth: 1400,
        maxHeight: 1400,
        quality: 0.84,
      });
      setImage(optimized);
      setFormError(null);
    } catch {
      setFormError('Could not read the selected image file. Please try another.');
    }
    e.target.value = '';
  };

  const handleAddBenefit = () => {
    if (!newBenefitText.trim()) return;
    setBenefits([...benefits, newBenefitText.trim()]);
    setNewBenefitText('');
  };

  const handleRemoveBenefit = (idx: number) => {
    setBenefits(benefits.filter((_, i) => i !== idx));
  };

  const handleAddFaq = () => {
    setFaqs([...faqs, { question: '', answer: '' }]);
  };

  const handleUpdateFaq = (index: number, field: 'question' | 'answer', value: string) => {
    const updated = [...faqs];
    updated[index][field] = value;
    setFaqs(updated);
  };

  const handleRemoveFaq = (index: number) => {
    setFaqs(faqs.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError('Please enter product name');
      return;
    }
    if (!price.trim()) {
      setFormError('Please enter product price (Rs.)');
      return;
    }
    if (!image.trim()) {
      setFormError('Please upload a product picture from your computer/phone or enter an image URL');
      return;
    }

    setSaving(true);
    try {
      await onSave({
      name: name.trim(),
      categoryId: categoryId as Product['categoryId'],
      price: parseFloat(price) || 0,
      originalPrice: originalPrice.trim() ? parseFloat(originalPrice) : undefined,
      unit: unit.trim() || undefined,
      badge: badge.trim() || undefined,
      image: image.trim(),
      size: size.trim() || undefined,
      description: description.trim(),
      howToUse: howToUse.trim() || undefined,
      benefits: benefits.filter((b) => b.trim().length > 0),
      faqs: faqs.filter((f) => f.question.trim().length > 0 && f.answer.trim().length > 0),
      cityVisibility,
      allowedCityIds: cityVisibility === 'custom' ? allowedCityIds : undefined,
      inStock,
    });
    } catch (err) {
      setFormError((err as Error)?.message || 'Could not save the product. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-6 bg-palm-950/60 backdrop-blur-sm overscroll-contain animate-fadeIn">
      <div className="relative flex flex-col h-full max-h-[92dvh] w-full max-w-4xl bg-cream-50 rounded-3xl sm:rounded-4xl shadow-lift overflow-hidden border border-palm-200">
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-palm-200 px-4 sm:px-6 py-3.5 sm:py-4 bg-white">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-palm-900 truncate">
              {isEdit ? `Edit Product: ${product?.name}` : 'Add New Product'}
            </h2>
            <p className="text-xs text-palm-500 line-clamp-1">
              Set category, city visibility, picture, size specs, description, benefits, and FAQs
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-palm-100 text-palm-700 hover:bg-palm-200 transition cursor-pointer"
            aria-label="Close product editor"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto touch-scroll p-4 sm:p-6 space-y-5 sm:space-y-6 pb-safe no-scrollbar">
          {formError && (
            <div className="rounded-2xl bg-coral-50 border border-coral-200 p-3 text-xs font-bold text-coral-700 animate-fadeIn flex items-center gap-2">
              <AlertCircle size={16} className="text-coral-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="rounded-3xl border border-palm-200 bg-white p-4 sm:p-5 space-y-4 shadow-soft">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-palm-500">
              1. Basic Information & Pricing
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-palm-700 block mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Tender Young Coconuts"
                  className="checkout-input py-2.5 text-base sm:text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-palm-700 block mb-1">Category *</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="checkout-input py-2.5 text-base sm:text-xs font-bold cursor-pointer"
                >
                  {(!categoryId || categoryId === 'no-category' || !categories.some((cat) => cat.id === categoryId)) && (
                    <option value={categoryId || 'no-category'} disabled>
                      ⚠️ Currently No Category — Please select category
                    </option>
                  )}
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.nationwide ? 'Nationwide' : 'Karachi'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-palm-700 block mb-1">Price (Rs.) *</label>
                <input
                  type="number"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="checkout-input py-2.5 text-base sm:text-xs font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-palm-700 block mb-1">Original Price (Rs.) (for discount tag)</label>
                <input
                  type="number"
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  placeholder="e.g. 1500"
                  className="checkout-input py-2.5 text-base sm:text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-palm-700 block mb-1">Unit / Packaging</label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="e.g. pack of 6 or 500ml bottle"
                  className="checkout-input py-2.5 text-base sm:text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-palm-700 block mb-1">Badge Tag</label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="e.g. Nationwide, Bestseller"
                  className="checkout-input py-2.5 text-base sm:text-xs"
                />
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-palm-200 bg-white p-4 sm:p-5 space-y-4 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-palm-500">
                2. City Visibility & Availability
              </h3>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => setInStock(e.target.checked)}
                  className="h-4 w-4 rounded text-palm-600 focus:ring-palm-500 cursor-pointer"
                />
                <span className="text-xs font-bold text-palm-800">In Stock</span>
              </label>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-bold text-palm-700 block">Target Delivery Area:</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setCityVisibility('nationwide')}
                  className={cn(
                    'flex flex-col items-center justify-center p-3.5 rounded-2xl border text-center transition cursor-pointer',
                    cityVisibility === 'nationwide'
                      ? 'border-coral-500 bg-coral-50 text-coral-700 font-bold shadow-soft'
                      : 'border-palm-200 bg-white text-palm-700 hover:border-palm-300'
                  )}
                >
                  <MapPin size={18} className="text-coral-500 mb-1" />
                  <span className="text-xs font-extrabold">Nationwide</span>
                  <span className="text-[10px] text-palm-500">All Pakistan Cities</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCityVisibility('karachi_only')}
                  className={cn(
                    'flex flex-col items-center justify-center p-3.5 rounded-2xl border text-center transition cursor-pointer',
                    cityVisibility === 'karachi_only'
                      ? 'border-palm-600 bg-palm-50 text-palm-800 font-bold shadow-soft'
                      : 'border-palm-200 bg-white text-palm-700 hover:border-palm-300'
                  )}
                >
                  <MapPin size={18} className="text-palm-600 mb-1" />
                  <span className="text-xs font-extrabold">Karachi Only</span>
                  <span className="text-[10px] text-palm-500">Express / Pickup</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCityVisibility('custom')}
                  className={cn(
                    'flex flex-col items-center justify-center p-3.5 rounded-2xl border text-center transition cursor-pointer',
                    cityVisibility === 'custom'
                      ? 'border-palm-800 bg-palm-100 text-palm-900 font-bold shadow-soft'
                      : 'border-palm-200 bg-white text-palm-700 hover:border-palm-300'
                  )}
                >
                  <Sliders size={18} className="text-palm-700 mb-1" />
                  <span className="text-xs font-extrabold">Custom Selected</span>
                  <span className="text-[10px] text-palm-500">Pick specific cities</span>
                </button>
              </div>

              {cityVisibility === 'custom' && (
                <div className="mt-3 p-3.5 rounded-2xl bg-cream-50 border border-palm-200">
                  <span className="text-xs font-bold text-palm-800 block mb-2">Select Allowed Cities:</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {CITIES.map((c) => {
                      const selected = allowedCityIds.includes(c.id);
                      return (
                        <label key={c.id} className="flex items-center gap-1.5 text-xs text-palm-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setAllowedCityIds([...allowedCityIds, c.id]);
                              } else {
                                setAllowedCityIds(allowedCityIds.filter((id) => id !== c.id));
                              }
                            }}
                            className="rounded text-palm-600 cursor-pointer"
                          />
                          <span>{c.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-palm-200 bg-white p-4 sm:p-5 space-y-4 shadow-soft">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-palm-500">
              3. Picture & Size Specification
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-3">
                <label className="text-xs font-bold text-palm-700 block">
                  Product Picture (Live Preview & Upload)
                </label>

                <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-palm-100 border-2 border-dashed border-palm-300 shadow-soft flex items-center justify-center">
                  {image ? (
                    <img
                      src={image}
                      alt="Product preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 p-4 text-center text-palm-400">
                      <ImageIcon size={32} className="text-palm-300" />
                      <span className="text-xs font-bold text-palm-700">No picture selected yet</span>
                      <span className="text-[11px] text-palm-500">Upload from computer/phone or enter image URL below</span>
                    </div>
                  )}
                  {image && (
                    <span className="absolute top-2 left-2 chip bg-palm-900/80 text-cream-50 text-[10px] backdrop-blur font-bold">
                      {isEdit ? 'Current Photo' : 'Selected Photo'}
                    </span>
                  )}
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleDeviceImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl border border-palm-200 bg-palm-50/80 py-2.5 text-xs font-extrabold text-palm-900 hover:bg-palm-100 hover:border-palm-300 transition shadow-soft cursor-pointer"
                >
                  <Upload size={15} className="text-coral-500" />
                  <span>Upload Picture from Computer / Phone</span>
                </button>

                <div>
                  <span className="text-[10px] font-bold text-palm-500 block mb-1">Or Paste Image URL:</span>
                  <input
                    type="text"
                    value={image.startsWith('data:') ? '' : image}
                    onChange={(e) => setImage(e.target.value)}
                    placeholder={image.startsWith('data:') ? 'Image uploaded from device (ready)' : 'https://...'}
                    className="checkout-input py-2 text-base sm:text-xs"
                  />
                </div>

                <div>
                  <span className="text-[10px] text-palm-400 font-bold block mb-1.5">Preset Coconut Photos (Click to Select):</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {PRESET_IMAGES.slice(0, 4).map((preset, idx) => (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => setImage(preset.url)}
                        className={cn(
                          'relative aspect-square rounded-xl overflow-hidden border-2 transition cursor-pointer',
                          image === preset.url ? 'border-coral-500 ring-2 ring-coral-300' : 'border-palm-200 opacity-70 hover:opacity-100'
                        )}
                        title={preset.label}
                      >
                        <img src={preset.url} alt={preset.label} className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-palm-700 block mb-1">Size / Volume Details *</label>
                  <input
                    type="text"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="e.g. Pack of 6 (Approx 2L Water) or 500ml Bottle"
                    className="checkout-input py-2.5 text-base sm:text-xs"
                  />
                  <p className="mt-1 text-[11px] text-palm-500">
                    Displayed prominently on the product card and modal (e.g. 500ml, 1 Litre, Pack of 6).
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-palm-200 bg-white p-4 sm:p-5 space-y-4 shadow-soft">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-palm-500">
              4. Description & How to Use
            </h3>
            <div>
              <label className="text-xs font-bold text-palm-700 block mb-1">Full Description *</label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write rich details about coconut sourcing, sweetness, taste, and freshness..."
                className="checkout-input py-2.5 text-base sm:text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-palm-700 block mb-1">How to Use / Serving Instructions</label>
              <textarea
                rows={2}
                value={howToUse}
                onChange={(e) => setHowToUse(e.target.value)}
                placeholder="e.g. Chill in fridge for 2 hours, cut top crown with knife, drink chilled..."
                className="checkout-input py-2.5 text-base sm:text-xs"
              />
            </div>
          </div>

          <div className="rounded-3xl border border-palm-200 bg-white p-4 sm:p-5 space-y-3 shadow-soft">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-coral-500" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-palm-500">
                5. Product Benefits ({benefits.length})
              </h3>
            </div>
            {benefits.length === 0 ? (
              <p className="text-xs text-palm-400 italic py-1">No benefits added yet. Type below and press Enter or click &quot;Add Benefit&quot;.</p>
            ) : (
              <div className="space-y-2">
                {benefits.map((b, bIdx) => (
                  <div key={bIdx} className="flex items-center gap-2 rounded-2xl bg-cream-50 p-2.5 text-xs border border-palm-100">
                    <CheckCircle2 size={16} className="text-palm-600 shrink-0" />
                    <input
                      type="text"
                      value={b}
                      onChange={(e) => {
                        const updated = [...benefits];
                        updated[bIdx] = e.target.value;
                        setBenefits(updated);
                      }}
                      className="flex-1 min-w-0 bg-transparent text-base sm:text-xs font-medium text-palm-900 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveBenefit(bIdx)}
                      className="text-palm-400 hover:text-coral-600 cursor-pointer shrink-0 p-1"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2">
              <input
                type="text"
                placeholder="Add another key health benefit..."
                value={newBenefitText}
                onChange={(e) => setNewBenefitText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddBenefit();
                  }
                }}
                className="checkout-input py-2 text-base sm:text-xs flex-1"
              />
              <button
                type="button"
                onClick={handleAddBenefit}
                className="btn-ghost py-2.5 sm:py-2 px-4 text-xs cursor-pointer justify-center shrink-0"
              >
                <Plus size={14} /> Add Benefit
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-palm-200 bg-white p-4 sm:p-5 space-y-4 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-palm-500">
                  6. Unique FAQs ({faqs.length} configured)
                </h3>
                <p className="text-[11px] text-palm-400">Each product can have its own custom FAQs</p>
              </div>
              <button
                type="button"
                onClick={handleAddFaq}
                className="btn-ghost py-1.5 px-3 text-xs cursor-pointer shrink-0"
              >
                <Plus size={14} /> Add FAQ
              </button>
            </div>

            {faqs.length === 0 ? (
              <p className="text-xs text-palm-400 italic py-1">No FAQs added yet. Click &quot;Add FAQ&quot; above.</p>
            ) : (
              <div className="space-y-3">
                {faqs.map((faq, fIdx) => (
                  <div key={fIdx} className="rounded-2xl border border-palm-100 bg-cream-50/70 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-palm-800">FAQ #{fIdx + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveFaq(fIdx)}
                        className="text-palm-400 hover:text-coral-600 text-xs font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      value={faq.question}
                      onChange={(e) => handleUpdateFaq(fIdx, 'question', e.target.value)}
                      placeholder="Question?"
                      className="checkout-input py-2 text-base sm:text-xs font-bold"
                    />
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) => handleUpdateFaq(fIdx, 'answer', e.target.value)}
                      placeholder="Detailed answer..."
                      className="checkout-input py-2 text-base sm:text-xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-3 pb-safe">
            <button type="button" onClick={onClose} className="btn-ghost py-3 px-6 text-xs cursor-pointer justify-center">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary py-3 px-8 text-xs font-bold shadow-soft cursor-pointer justify-center">
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Category Editor Modal (Create & Edit)
export function CategoryEditorModal({
  category,
  onClose,
  onSave,
}: {
  category: Category | null;
  onClose: () => void;
  onSave: (c: Category) => Promise<void>;
}) {
  const isEdit = !!category;
  const [name, setName] = useState(category?.name || '');
  const [tagline, setTagline] = useState(category?.tagline || '');
  const [nationwide, setNationwide] = useState(category?.nationwide ?? true);
  const [emoji, setEmoji] = useState(category?.emoji || 'coconut');
  const [iconTab, setIconTab] = useState<'preset' | 'emoji' | 'image'>(() => {
    if (isCustomImageIcon(category?.emoji)) return 'image';
    if (category?.emoji && !isPresetIcon(category?.emoji)) return 'emoji';
    return 'preset';
  });
  const [customEmojiInput, setCustomEmojiInput] = useState(() => {
    if (category?.emoji && !isPresetIcon(category?.emoji) && !isCustomImageIcon(category?.emoji)) {
      return category.emoji;
    }
    return '';
  });
  const [imageUrlInput, setImageUrlInput] = useState(() => {
    if (isCustomImageIcon(category?.emoji)) return category?.emoji || '';
    return '';
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide category name');
      return;
    }
    setSaving(true);
    const id = category?.id || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    try {
      await onSave({
        id: id || 'cat-' + Date.now(),
        name: name.trim(),
        tagline: tagline.trim() || 'Fresh and 100% natural',
        nationwide,
        emoji: emoji || 'coconut',
      });
    } catch (err) {
      setError((err as Error)?.message || 'Could not save the category. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-2.5 sm:p-4 bg-palm-950/60 backdrop-blur-sm overscroll-contain animate-fadeIn">
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto touch-scroll no-scrollbar rounded-3xl bg-white p-4 sm:p-6 shadow-lift border border-palm-200 space-y-4 sm:space-y-5">
        <div className="flex items-center justify-between gap-2 border-b border-palm-100 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-palm-600 text-white">
              <FolderTree size={18} />
            </span>
            <h3 className="font-display text-base font-extrabold text-palm-900 truncate">
              {isEdit ? `Edit Category: ${category?.name}` : 'Add New Category'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-palm-100 text-palm-700 hover:bg-palm-200 cursor-pointer"
            aria-label="Close category editor"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="rounded-2xl bg-coral-50 border border-coral-200 p-3 text-xs font-bold text-coral-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-bold text-palm-700 block mb-1">Category Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Organic Coconut Snacks"
              className="checkout-input py-2.5 text-base sm:text-xs font-bold"
            />
          </div>

          <div>
            <label className="font-bold text-palm-700 block mb-1">Tagline / Brief Subtitle</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Sourced pure, delivered fresh across Pakistan"
              className="checkout-input py-2.5 text-base sm:text-xs"
            />
          </div>

          <div>
            <label className="font-bold text-palm-700 block mb-1">Delivery Scope</label>
            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setNationwide(true)}
                className={cn(
                  'p-3 rounded-2xl border text-center transition cursor-pointer',
                  nationwide
                    ? 'border-coral-500 bg-coral-50 text-coral-700 font-bold'
                    : 'border-palm-200 bg-white text-palm-700'
                )}
              >
                <div className="font-extrabold">Nationwide</div>
                <div className="text-[10px] text-palm-500">Shippable to all cities</div>
              </button>

              <button
                type="button"
                onClick={() => setNationwide(false)}
                className={cn(
                  'p-3 rounded-2xl border text-center transition cursor-pointer',
                  !nationwide
                    ? 'border-palm-600 bg-palm-50 text-palm-800 font-bold'
                    : 'border-palm-200 bg-white text-palm-700'
                )}
              >
                <div className="font-extrabold">Karachi Only</div>
                <div className="text-[10px] text-palm-500">Chilled express delivery</div>
              </button>
            </div>
          </div>

          {/* Category Icon Chooser with Presets, Custom Emoji, and Upload/URL */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-palm-700">Category Icon</label>
              {(() => {
                const currentMeta = getCategoryIconMeta(emoji);
                return (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-coral-50 px-2.5 py-0.5 text-[11px] font-extrabold text-coral-700 border border-coral-200">
                    <CategoryIcon emoji={emoji} size={14} />
                    <span>{currentMeta.label}</span>
                  </span>
                );
              })()}
            </div>

            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-palm-100/70 rounded-2xl text-[10px] sm:text-[11px] font-extrabold">
              <button
                type="button"
                onClick={() => setIconTab('preset')}
                className={cn(
                  'py-1.5 px-1.5 sm:px-2 rounded-xl transition text-center cursor-pointer',
                  iconTab === 'preset'
                    ? 'bg-white text-palm-900 shadow-xs'
                    : 'text-palm-600 hover:text-palm-900'
                )}
              >
                Presets ({CATEGORY_ICON_OPTIONS.length})
              </button>
              <button
                type="button"
                onClick={() => setIconTab('emoji')}
                className={cn(
                  'py-1.5 px-1.5 sm:px-2 rounded-xl transition text-center cursor-pointer',
                  iconTab === 'emoji'
                    ? 'bg-white text-palm-900 shadow-xs'
                    : 'text-palm-600 hover:text-palm-900'
                )}
              >
                Emoji (🥥)
              </button>
              <button
                type="button"
                onClick={() => setIconTab('image')}
                className={cn(
                  'py-1.5 px-1.5 sm:px-2 rounded-xl transition text-center cursor-pointer',
                  iconTab === 'image'
                    ? 'bg-white text-palm-900 shadow-xs'
                    : 'text-palm-600 hover:text-palm-900'
                )}
              >
                Upload / Image
              </button>
            </div>

            {/* TAB 1: PRESET ICONS */}
            {iconTab === 'preset' && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto p-2 rounded-2xl border border-palm-200 bg-cream-50/60">
                {CATEGORY_ICON_OPTIONS.map((opt) => {
                  const IconComponent = opt.icon;
                  const isSelected = emoji === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEmoji(opt.id)}
                      className={cn(
                        'flex flex-col items-center gap-1 p-2 rounded-xl border text-center transition cursor-pointer text-[11px]',
                        isSelected
                          ? 'border-coral-500 bg-coral-50 text-coral-800 font-extrabold shadow-xs ring-2 ring-coral-300'
                          : 'border-palm-200/80 bg-white hover:bg-palm-50 text-palm-700'
                      )}
                    >
                      <span className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-lg transition',
                        isSelected ? 'bg-coral-600 text-white' : 'bg-palm-100 text-palm-700'
                      )}>
                        <IconComponent size={15} />
                      </span>
                      <span className="truncate max-w-full leading-tight font-medium">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* TAB 2: CUSTOM EMOJI */}
            {iconTab === 'emoji' && (
              <div className="rounded-2xl border border-palm-200 bg-cream-50/60 p-3 space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-palm-700 block mb-1">
                    Type or paste any custom emoji or symbol of your choice:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={customEmojiInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomEmojiInput(val);
                        if (val.trim()) {
                          setEmoji(val.trim());
                        }
                      }}
                      placeholder="e.g. 🥥, 🥤, 🌴, 🍹, 🍯, 🍦..."
                      className="checkout-input py-2 text-base sm:text-sm font-bold flex-1"
                    />
                    {customEmojiInput && (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-palm-200 text-xl shadow-xs">
                        {customEmojiInput}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-palm-500 block mb-1.5">
                    Popular Quick-Pick Emojis:
                  </span>
                  <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
                    {POPULAR_CATEGORY_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setCustomEmojiInput(em);
                          setEmoji(em);
                        }}
                        className={cn(
                          'h-9 rounded-xl border flex items-center justify-center text-lg transition active:scale-90 cursor-pointer',
                          emoji === em
                            ? 'border-coral-500 bg-coral-100 shadow-xs ring-2 ring-coral-300'
                            : 'border-palm-200 bg-white hover:bg-palm-50'
                        )}
                        title={`Choose ${em}`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: CUSTOM IMAGE / UPLOAD */}
            {iconTab === 'image' && (
              <div className="rounded-2xl border border-palm-200 bg-cream-50/60 p-3 space-y-3">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const optimized = await readAndOptimizeImage(file, {
                        maxWidth: 512,
                        maxHeight: 512,
                        quality: 0.88,
                      });
                      setEmoji(optimized);
                      setImageUrlInput(optimized);
                    } catch {
                      setError('Could not read the selected icon file.');
                    }
                    e.target.value = '';
                  }}
                />

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 rounded-xl border border-palm-300 bg-white hover:bg-palm-50 py-2.5 px-3 text-xs font-bold text-palm-800 flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
                  >
                    <Upload size={14} className="text-palm-600" />
                    <span>Upload Image Icon from Device</span>
                  </button>

                  {isCustomImageIcon(emoji) && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmoji('coconut');
                        setImageUrlInput('');
                      }}
                      className="rounded-xl border border-coral-200 bg-coral-50 text-coral-700 py-2.5 px-3 text-xs font-bold hover:bg-coral-100 transition cursor-pointer"
                    >
                      Clear Image
                    </button>
                  )}
                </div>

                <div>
                  <label className="text-[11px] font-bold text-palm-700 block mb-1">
                    Or Enter Icon Image URL (Online Link):
                  </label>
                  <input
                    type="url"
                    value={imageUrlInput.startsWith('data:image') ? 'Uploaded image file' : imageUrlInput}
                    disabled={imageUrlInput.startsWith('data:image')}
                    onChange={(e) => {
                      setImageUrlInput(e.target.value);
                      if (e.target.value.trim()) {
                        setEmoji(e.target.value.trim());
                      }
                    }}
                    placeholder="https://example.com/icon.png"
                    className="checkout-input py-2 text-base sm:text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Live Storefront Appearance Preview */}
          <div className="rounded-2xl border border-dashed border-palm-300 bg-palm-50/50 p-3">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-palm-500 block mb-1.5">
              Live Storefront Preview
            </span>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-palm-600 to-palm-700 text-white shadow-soft overflow-hidden">
                <CategoryIcon emoji={emoji} size={22} className="text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="font-display font-extrabold text-palm-900 text-sm truncate">
                    {name.trim() || 'Category Name'}
                  </h4>
                  <span className={cn(
                    'rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider',
                    nationwide ? 'bg-coral-100 text-coral-800' : 'bg-palm-200 text-palm-800'
                  )}>
                    {nationwide ? 'Nationwide' : 'Karachi Only'}
                  </span>
                </div>
                <p className="text-[11px] text-palm-600 truncate">
                  {tagline.trim() || 'Category tagline will appear here on storefront'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 pb-safe border-t border-palm-100">
            <button
              type="button"
              onClick={onClose}
              className="btn-ghost py-2.5 px-5 text-xs font-bold cursor-pointer justify-center"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary py-2.5 px-6 text-xs font-bold shadow-soft cursor-pointer justify-center"
            >
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Category'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Order Editor Modal (Edit stage, phone, address, notes, payment)
export function OrderEditorModal({
  order,
  onClose,
  onSave,
}: {
  order: OrderDetails;
  onClose: () => void;
  onSave: (updates: Partial<OrderDetails>) => Promise<void>;
}) {
  const [stage, setStage] = useState<OrderStage>(order.stage || 'placed');
  const [phone, setPhone] = useState(order.phone || '');
  const [address, setAddress] = useState(order.address || '');
  const [paymentMethod, setPaymentMethod] = useState(
    order.paymentMethod || 'COD - Next-Day Delivery'
  );
  const [paymentStatus, setPaymentStatus] = useState(
    order.paymentStatus || 'Pending on Delivery (COD)'
  );
  const [notes, setNotes] = useState(order.notes || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        stage,
        phone: phone.trim(),
        address: address.trim(),
        paymentMethod,
        paymentStatus,
        notes: notes.trim(),
      });
    } catch {
      /* the admin panel shows the error message */
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-2.5 sm:p-4 bg-palm-950/60 backdrop-blur-sm overscroll-contain animate-fadeIn">
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto touch-scroll no-scrollbar rounded-3xl bg-white p-4 sm:p-6 shadow-lift border border-palm-200 space-y-4 sm:space-y-5">
        <div className="flex items-center justify-between gap-2 border-b border-palm-100 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-palm-600 text-white">
              <ShoppingBag size={18} />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-base font-extrabold text-palm-900 truncate">
                Edit Order: {order.ref}
              </h3>
              <p className="text-[11px] text-palm-500">Placed on {order.placedAt}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-palm-100 text-palm-700 hover:bg-palm-200 cursor-pointer"
            aria-label="Close order editor"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">

                    {/* Existing Order Summary */}
          <div className="rounded-2xl border border-palm-200 bg-palm-50/50 p-4 space-y-4">
            <div>
              <h3 className="font-extrabold text-palm-900 text-sm">
                Order Summary
              </h3>
              <p className="text-palm-500 mt-1">
                Order Ref: {order.ref}
              </p>
            </div>

            <div className="space-y-3">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-palm-200 bg-white">
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-palm-900">{item.name}</p>
                    <p className="text-palm-500">
                      Qty: {item.quantity}
                    </p>
                    {item.variations?.map((variation, vIdx) => (
                      <p key={vIdx} className="text-palm-500">
                        {variation.groupName}: {variation.label}
                      </p>
                    ))}
                  </div>

                  <span className="font-bold text-palm-900">
                    {rs(item.basePrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-palm-200 pt-3 space-y-2">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{rs(order.itemsTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax</span>
                <span>{rs(order.tax)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Fee</span>
                <span>{rs(order.deliveryFee)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-palm-900 text-sm">
                <span>Grand Total</span>
                <span>{rs(order.total)}</span>
              </div>
            </div>

            <div className="border-t border-palm-200 pt-3 space-y-2">
              <h4 className="font-bold text-palm-800">Customer Information</h4>
              <p>Name: {order.customerName || 'Not provided'}</p>
              <p>Email: {order.customerEmail || 'Not provided'}</p>
              <p>Phone: {order.phone || 'Not provided'}</p>
              <p>Address: {order.address || 'Not provided'}</p>
              <p>Payment: {order.paymentMethod}</p>
              <p>Payment Status: {order.paymentStatus || 'Not provided'}</p>
              <p>
                Fulfillment: {order.mode === 'pickup' ? 'Store Pickup' : 'Delivery'}
              </p>
              {order.mode === 'pickup' && order.pickup?.name && (
                <p>Pickup Location: {order.pickup.name}</p>
              )}
            </div>
          </div>
          <div>
            <label className="font-bold text-palm-700 block mb-1">Order Fulfillment Stage *</label>
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value as OrderStage)}
              className="checkout-input py-2.5 text-base sm:text-xs font-bold cursor-pointer"
            >
              <option value="placed">1. Placed (Order Confirmed)</option>
              <option value="prep">2. In Preparation (Kitchen Scrapes Malai & Bottles)</option>
              <option value="transit">3. In Transit / Ready for Store Pickup</option>
              <option value="delivered">4. Delivered / Collected by Customer</option>
            </select>
            <p className="mt-1 text-[11px] text-palm-500">
              Live updates to customer confirmation screen in real time.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-palm-700 block mb-1">Customer Mobile</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="checkout-input py-2 text-base sm:text-xs font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-palm-700 block mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="checkout-input py-2 text-base sm:text-xs font-bold cursor-pointer"
              >
                <option value="Same-Day Delivery - Via Bykea">Same-Day Delivery - Via Bykea</option>
                <option value="COD - Next-Day Delivery">COD - Next-Day Delivery</option>
                <option value="Cash on Delivery (COD)">Cash on Delivery (COD)</option>
                <option value="Direct Bank Transfer">Direct Bank Transfer</option>
                <option value="JazzCash / EasyPaisa">JazzCash / EasyPaisa</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="font-bold text-palm-700 block mb-1">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="checkout-input py-2 text-base sm:text-xs font-bold cursor-pointer"
              >
                <option value="Advance Payment Needed">Advance Payment Needed (Bykea)</option>
                <option value="Advance Payment Received">Advance Payment Received</option>
                <option value="Pending on Delivery (COD)">Pending on Delivery (COD)</option>
                <option value="Paid in Cash">Paid in Cash</option>
                <option value="Bank / JazzCash Transferred">Bank / JazzCash Transferred</option>
              </select>
            </div>
          </div>

          <div>
            <label className="font-bold text-palm-700 block mb-1">Delivery Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="checkout-input py-2 text-base sm:text-xs"
            />
          </div>

          <div>
            <label className="font-bold text-palm-700 block mb-1">Admin / Fulfillment Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Customer requested extra cold bottles or morning dispatch..."
              className="checkout-input py-2 text-base sm:text-xs"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 pb-safe border-t border-palm-100">
            <button
              type="button"
              onClick={onClose}
              className="btn-ghost py-2.5 px-5 text-xs font-bold cursor-pointer justify-center"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary py-2.5 px-6 text-xs font-bold shadow-soft cursor-pointer justify-center"
            >
              {saving ? 'Updating...' : 'Save Order Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =========================================================================
// CUSTOMER EDITOR MODAL (ADD & EDIT CUSTOMER PROFILES)
// =========================================================================
export function CustomerEditorModal({
  customer,
  onClose,
  onSave,
}: {
  customer: Customer | null;
  onClose: () => void;
  onSave: (data: Partial<Customer>) => Promise<void>;
}) {
  const isEditing = !!customer;
  const [name, setName] = useState(customer?.name || '');
  const [email, setEmail] = useState(customer?.email || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [city, setCity] = useState(customer?.city || 'Karachi');
  const [address, setAddress] = useState(customer?.address || '');
  const [status, setStatus] = useState<'active' | 'blocked'>(customer?.status || 'active');
  const [notes, setNotes] = useState(customer?.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Please provide customer full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please provide a valid email address.');
      return;
    }
    if (!phone.trim()) {
      setError('Please provide a phone / mobile number.');
      return;
    }
    if ((!isEditing || password.trim()) && password.trim().length < 6) {
      setError('Please set a password of at least 6 characters.');
      return;
    }

      setSaving(true);
    try {
      const customerData = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        city: city.trim(),
        address: address.trim(),
        status,
        notes: notes.trim(),
        registeredAt: customer?.registeredAt || new Date().toISOString().split('T')[0],
        totalOrders: customer?.totalOrders || 0,
        totalSpent: customer?.totalSpent || 0,
      };

      await onSave({
        ...customerData,
        ...(!isEditing || password.trim()
          ? { password: password.trim() }
          : {}),
      });
    } catch (err) {
      setError((err as Error)?.message || 'An error occurred while saving customer profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-2.5 sm:p-4 bg-palm-950/60 backdrop-blur-sm overscroll-contain animate-fadeIn">
      <div className="w-full max-w-lg rounded-3xl bg-white p-4 sm:p-6 shadow-lift border border-palm-200 space-y-4 max-h-[92dvh] overflow-y-auto touch-scroll no-scrollbar">
        <div className="flex items-center justify-between gap-2 border-b border-palm-100 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-palm-100 text-palm-700">
              {isEditing ? <Edit2 size={18} /> : <UserPlus size={18} />}
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-base font-extrabold text-palm-900 truncate">
                {isEditing ? 'Edit Customer Profile' : 'Add New Customer'}
              </h3>
              <p className="text-[11px] text-palm-500 truncate">
                {isEditing
                  ? `Update info and credentials for ${customer.name}`
                  : 'Register a new store customer directly from admin portal'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-palm-100 text-palm-700 hover:bg-palm-200 cursor-pointer"
            aria-label="Close customer editor"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="rounded-2xl bg-coral-50 border border-coral-200 p-3 text-xs text-coral-700 flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-bold text-palm-700 block mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Bilal Ahmed"
              className="checkout-input py-2 text-base sm:text-xs font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-palm-700 block mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. bilal@gmail.com"
                className="checkout-input py-2 text-base sm:text-xs"
              />
            </div>
            <div>
              <label className="font-bold text-palm-700 block mb-1">Mobile / WhatsApp *</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 0300-1234567"
                className="checkout-input py-2 text-base sm:text-xs font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-palm-700 block mb-1">
                Account Password {isEditing && <span className="font-normal text-palm-400">(leave blank to keep)</span>}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  autoComplete="new-password"
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isEditing ? 'Leave blank to keep current password' : 'Set a password (min. 6 characters)'}
                  className="checkout-input py-2 pr-9 text-base sm:text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-3 sm:top-2.5 text-palm-400 hover:text-palm-700 cursor-pointer"
                >
                  <Lock size={13} />
                </button>
              </div>
              <p className="mt-1 text-[10px] text-palm-500">
                Customer logs in with this password + Email or Phone (minimum 6 characters).
              </p>
            </div>

            <div>
              <label className="font-bold text-palm-700 block mb-1">City *</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="checkout-input py-2 text-base sm:text-xs font-bold cursor-pointer"
              >
                {CITIES.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name} ({c.province})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="font-bold text-palm-700 block mb-1">Delivery Street Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. House 42, Block 5, Clifton, Karachi"
              className="checkout-input py-2 text-base sm:text-xs"
            />
          </div>

          <div>
            <label className="font-bold text-palm-700 block mb-1.5">Account Status</label>
            <div className="flex flex-col min-[400px]:flex-row items-start min-[400px]:items-center gap-2.5 sm:gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="customer_status"
                  value="active"
                  checked={status === 'active'}
                  onChange={() => setStatus('active')}
                  className="text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span className="font-bold text-emerald-800">Active (Can Login & Order)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="customer_status"
                  value="blocked"
                  checked={status === 'blocked'}
                  onChange={() => setStatus('blocked')}
                  className="text-coral-600 focus:ring-coral-500 cursor-pointer"
                />
                <span className="font-bold text-coral-700">Blocked / Suspended</span>
              </label>
            </div>
          </div>

          <div>
            <label className="font-bold text-palm-700 block mb-1">Admin CRM Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. VIP regular customer, prefers fresh malai coconuts on Sundays..."
              className="checkout-input py-2 text-base sm:text-xs"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 pb-safe border-t border-palm-100">
            <button
              type="button"
              onClick={onClose}
              className="btn-ghost py-2.5 px-5 text-xs font-bold cursor-pointer justify-center"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary py-2.5 px-6 text-xs font-bold shadow-soft cursor-pointer justify-center"
            >
              {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// =========================================================================
// CUSTOMER ORDERS PREVIEW MODAL
// =========================================================================
export function CustomerOrdersModal({
  customer,
  orders,
  onClose,
  onViewSlip,
}: {
  customer: Customer;
  orders: OrderDetails[];
  onClose: () => void;
  onViewSlip: (order: OrderDetails) => void;
}) {
  return (
    <div className="fixed inset-0 z-[125] flex items-center justify-center p-2.5 sm:p-4 bg-palm-950/60 backdrop-blur-sm overscroll-contain animate-fadeIn">
      <div className="w-full max-w-2xl rounded-3xl bg-white p-4 sm:p-6 shadow-lift border border-palm-200 space-y-4 max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="shrink-0 flex items-start sm:items-center justify-between gap-2 border-b border-palm-100 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-palm-100 text-palm-800 font-display font-extrabold text-base shadow-soft">
              {customer.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-palm-900 truncate">
                  {customer.name}
                </h3>
                <span
                  className={cn(
                    'chip text-[10px] font-bold py-0.5 px-2',
                    customer.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-coral-50 text-coral-700 border border-coral-200'
                  )}
                >
                  {customer.status === 'active' ? 'Active' : 'Blocked'}
                </span>
              </div>
              <p className="text-xs text-palm-500 break-words">
                {customer.phone} · {customer.email} · {customer.city}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-palm-100 text-palm-700 hover:bg-palm-200 cursor-pointer"
            aria-label="Close customer orders"
          >
            <X size={16} />
          </button>
        </div>

        {/* Orders summary bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-cream-50 rounded-2xl p-3 border border-palm-100 text-xs">
          <div>
            <span className="text-palm-500 font-medium">Total Orders: </span>
            <strong className="text-palm-900 font-bold">{orders.length}</strong>
          </div>
          <div>
            <span className="text-palm-500 font-medium">Total Spend: </span>
            <strong className="text-coral-600 font-extrabold">
              {rs(orders.reduce((sum, o) => sum + (o.total || 0), 0))}
            </strong>
          </div>
        </div>

        {/* Orders list */}
        <div className="flex-1 min-h-0 overflow-y-auto touch-scroll space-y-3 no-scrollbar pr-1">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-palm-200 p-8 text-center text-palm-500 text-xs">
              <ShoppingBag size={32} className="mx-auto text-palm-300 mb-2" />
              <p className="font-bold text-palm-800">No orders placed under this customer phone yet</p>
              <p className="mt-1 text-[11px] text-palm-400">
                Orders matching {customer.phone} will appear here with instant printable slips.
              </p>
            </div>
          ) : (
            orders.map((o) => (
              <div
                key={o.ref}
                className="rounded-2xl border border-palm-200 bg-white p-3.5 sm:p-4 shadow-soft space-y-2.5 hover:border-palm-300 transition text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-palm-100 pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chip bg-palm-100 font-mono text-[11px] font-bold text-palm-900">
                      {o.ref}
                    </span>
                    <span className="text-palm-400 text-[11px]">{o.placedAt}</span>
                    <span
                      className={cn(
                        'chip text-[10px] font-bold py-0.5 px-2',
                        o.stage === 'delivered'
                          ? 'bg-palm-100 text-palm-800'
                          : o.stage === 'transit'
                          ? 'bg-blue-50 text-blue-700'
                          : o.stage === 'prep'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-coral-50 text-coral-700'
                      )}
                    >
                      {o.stage === 'delivered'
                        ? 'Delivered'
                        : o.stage === 'transit'
                        ? 'In Transit'
                        : o.stage === 'prep'
                        ? 'Preparation'
                        : 'Placed'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onViewSlip(o)}
                    className="flex items-center gap-1 rounded-full border border-palm-200 bg-palm-50 px-2.5 py-1 text-[11px] font-bold text-palm-800 hover:bg-palm-100 transition cursor-pointer"
                  >
                    <Receipt size={12} className="text-palm-600" />
                    <span>View Slip</span>
                  </button>
                </div>

                <div className="flex justify-between items-start text-palm-700 text-[11px]">
                  <div>
                    {o.items.map((item, idx) => (
                      <div key={idx} className="leading-snug">
                        {item.quantity}x {item.name}
                      </div>
                    ))}
                  </div>
                  <div className="text-right">
                    <span className="text-palm-400 block">{o.paymentMethod || 'COD'}</span>
                    <span className="font-extrabold text-coral-600 text-xs">{rs(o.total)}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="pt-2 border-t border-palm-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost py-2 px-5 text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

