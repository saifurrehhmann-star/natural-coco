import type { AdminDashboardContext } from './AdminContext';
type AdminPanelProps = { context: AdminDashboardContext };

export function AdminProducts({ context }: AdminPanelProps) {
  const { Edit2, Plus, Search, Trash2, categories, cn, filteredProducts, onEditProduct, productCategoryFilter, productCityFilter, products, rs, searchQuery, setDeletingProduct, setEditingProduct, setIsCreatingProduct, setProductCategoryFilter, setProductCityFilter, setSearchQuery, showToast, unassignedProducts } = context;
  return (
            <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-palm-900">
                    Products & Inventory ({products.length})
                  </h1>
                  <p className="mt-1 text-xs text-palm-600 font-medium">
                    Add new products, upload pictures from your computer/mobile, manage city visibility, size details, and FAQs.
                  </p>
                </div>
                <button
                  onClick={() => setIsCreatingProduct(true)}
                  className="btn-primary py-2.5 px-6 text-xs font-bold shadow-soft self-start sm:self-auto cursor-pointer"
                >
                  <Plus size={16} /> Add New Product
                </button>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-3xl border border-palm-200/80 shadow-soft">
                <div className="relative flex-1 max-w-md">
                  <Search size={16} className="absolute left-3.5 top-3.5 sm:top-3 text-palm-400" />
                  <input
                    type="text"
                    placeholder="Search by name, category, or badge..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full rounded-2xl border border-palm-200 bg-cream-50/60 py-2.5 pl-9 pr-3 text-base sm:text-xs font-medium text-palm-900 outline-none focus:border-palm-500 focus:bg-white"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 justify-start sm:justify-end self-stretch sm:self-auto">
                  {unassignedProducts.length > 0 && (
                    <button
                      onClick={() =>
                        setProductCategoryFilter(
                          productCategoryFilter === 'no-category' ? 'all' : 'no-category'
                        )
                      }
                      className={cn(
                        'chip transition cursor-pointer font-black',
                        productCategoryFilter === 'no-category'
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200'
                      )}
                    >
                      ⚠️ No Category ({unassignedProducts.length})
                    </button>
                  )}
                  <span className="text-xs font-bold text-palm-600 mr-1">City Filter:</span>
                  <button
                    onClick={() => setProductCityFilter('all')}
                    className={cn(
                      'chip transition cursor-pointer',
                      productCityFilter === 'all'
                        ? 'bg-palm-800 text-cream-50'
                        : 'bg-palm-50 text-palm-700 hover:bg-palm-100'
                    )}
                  >
                    All ({products.length})
                  </button>
                  <button
                    onClick={() => setProductCityFilter('nationwide')}
                    className={cn(
                      'chip transition cursor-pointer',
                      productCityFilter === 'nationwide'
                        ? 'bg-coral-500 text-white'
                        : 'bg-palm-50 text-palm-700 hover:bg-palm-100'
                    )}
                  >
                    Nationwide
                  </button>
                  <button
                    onClick={() => setProductCityFilter('karachi_only')}
                    className={cn(
                      'chip transition cursor-pointer',
                      productCityFilter === 'karachi_only'
                        ? 'bg-palm-600 text-white'
                        : 'bg-palm-50 text-palm-700 hover:bg-palm-100'
                    )}
                  >
                    Karachi Only
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProducts.map((p) => {
                  const isNationwide = p.cityVisibility === 'nationwide';
                  const isKarachi = p.cityVisibility === 'karachi_only';
                  const isUnassigned =
                    !p.categoryId ||
                    p.categoryId === 'no-category' ||
                    !categories.some((c) => c.id === p.categoryId);
                  const catName = categories.find((c) => c.id === p.categoryId)?.name;

                  return (
                    <div
                      key={p.id}
                      className={cn(
                        "flex flex-col justify-between rounded-3xl border bg-white p-4 shadow-card hover:shadow-lift transition-all duration-300",
                        isUnassigned ? "border-amber-300 ring-2 ring-amber-100" : "border-palm-200/80"
                      )}
                    >
                      <div>
                        <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-palm-100">
                          <img
                            src={p.image}
                            alt={p.name}
                            className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                          />
                          <div className="absolute top-2 left-2 flex flex-col gap-1">
                            <span
                              className={cn(
                                'chip text-[10px] uppercase font-bold tracking-wider backdrop-blur shadow-soft',
                                isNationwide
                                  ? 'bg-coral-500 text-white'
                                  : isKarachi
                                  ? 'bg-palm-700/90 text-cream-50'
                                  : 'bg-blue-600 text-white'
                              )}
                            >
                              {isNationwide ? 'Nationwide' : isKarachi ? 'Karachi Only' : 'Custom'}
                            </span>
                          </div>
                          <span className="absolute bottom-2 right-2 rounded-xl bg-black/70 px-2.5 py-1 text-xs font-extrabold text-white backdrop-blur">
                            {rs(p.price)}
                          </span>
                        </div>

                        <div className="mt-3.5">
                          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                            {isUnassigned ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 text-[10px] font-black tracking-normal lowercase first-letter:uppercase">
                                ⚠️ No Category
                              </span>
                            ) : (
                              <span className="text-palm-600 font-bold">{catName || p.categoryId.replace(/-/g, ' ')}</span>
                            )}
                            <span className="text-palm-500">{p.size || p.unit || 'Standard'}</span>
                          </div>

                          {isUnassigned && (
                            <div className="mt-2 p-2 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[10px] font-black text-amber-900 shrink-0">Assign:</span>
                              <select
                                value=""
                                onChange={async (e) => {
                                  const newCatId = e.target.value;
                                  if (!newCatId) return;
                                  await onEditProduct(p.id, { categoryId: newCatId });
                                  const targetCat = categories.find((c) => c.id === newCatId);
                                  showToast(`Assigned "${p.name}" to category "${targetCat?.name || newCatId}"!`);
                                }}
                                className="min-w-0 flex-1 sm:flex-initial rounded-lg border border-amber-300 bg-white py-1.5 px-2 text-xs font-bold text-amber-950 cursor-pointer outline-none"
                              >
                                <option value="" disabled>Select Category...</option>
                                {categories.map((c) => (
                                  <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                              </select>
                            </div>
                          )}
                          <h3 className="mt-1 font-display text-base font-extrabold text-palm-900 line-clamp-1">
                            {p.name}
                          </h3>
                          <p className="mt-1 text-xs text-palm-600 line-clamp-2 leading-relaxed">
                            {p.description}
                          </p>

                          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-palm-700">
                            <span className="chip bg-palm-50 border border-palm-200 py-0.5">
                              {p.faqs?.length || 0} FAQs
                            </span>
                            <span className="chip bg-palm-50 border border-palm-200 py-0.5">
                              {p.benefits?.length || 0} Benefits
                            </span>
                            {p.inStock === false && (
                              <span className="chip bg-coral-50 text-coral-600 border border-coral-200 font-bold py-0.5">
                                Out of Stock
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Action buttons with reliable in-app delete modal trigger */}
                      <div className="mt-4 pt-3 border-t border-palm-100 flex items-center justify-between gap-2">
                        <button
                          onClick={() => setEditingProduct(p)}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-palm-200 bg-palm-50/80 py-2.5 text-xs font-bold text-palm-900 hover:bg-palm-100 hover:border-palm-300 transition cursor-pointer"
                        >
                          <Edit2 size={13} /> Edit Specs & Picture
                        </button>
                        <button
                          onClick={() => setDeletingProduct(p)}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-coral-200 text-coral-600 hover:bg-coral-50 active:scale-95 transition cursor-pointer"
                          title="Delete Product"
                          aria-label="Delete Product"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
}
