import type { AdminDashboardContext } from './AdminContext';
type AdminPanelProps = { context: AdminDashboardContext };

export function AdminCategories({ context }: AdminPanelProps) {
  const { AlertCircle, ArrowDown, ArrowUp, CategoryIcon, Edit2, Plus, Save, Search, Trash2, categories, categorySearch, cn, filteredCategories, getCategoryIconMeta, handleMoveCategory, handleSaveCategoriesOrder, localCategories, onEditProduct, products, rs, savingCategories, setCategorySearch, setDeletingCategory, setEditingCategory, setIsCreatingCategory, showToast, unassignedProducts } = context;
  return (
            <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-palm-900">
                    Categories Management ({localCategories.length})
                  </h1>
                  <p className="mt-1 text-xs text-palm-600 font-medium">
                    Reorder category positions on the live storefront, set custom visual icons, and view or move products between categories.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={handleSaveCategoriesOrder}
                    disabled={savingCategories}
                    className="btn-primary flex-1 sm:flex-initial justify-center py-2.5 px-4 sm:px-5 text-xs font-bold shadow-soft flex items-center gap-2 cursor-pointer bg-palm-800 hover:bg-palm-900"
                    title="Save categories display order live to website"
                  >
                    <Save size={15} />
                    <span>{savingCategories ? 'Syncing...' : 'Save Sequence Live'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCreatingCategory(true)}
                    className="btn-primary flex-1 sm:flex-initial justify-center py-2.5 px-4 sm:px-5 text-xs font-bold shadow-soft flex items-center gap-2 cursor-pointer"
                  >
                    <Plus size={16} /> Add Category
                  </button>
                </div>
              </div>

              {/* Search & Stats Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-3xl border border-palm-200/80 shadow-soft">
                <div className="relative flex-1 max-w-md">
                  <Search size={16} className="absolute left-3.5 top-3.5 sm:top-3 text-palm-400" />
                  <input
                    type="text"
                    placeholder="Search categories by name, tagline, or id..."
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    className="w-full rounded-2xl border border-palm-200 bg-cream-50/60 py-2.5 pl-9 pr-3 text-base sm:text-xs font-medium text-palm-900 outline-none focus:border-palm-500 focus:bg-white"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs font-bold text-palm-600">
                  <span>Store Sequence: <span className="font-extrabold text-palm-900">Top to Bottom</span></span>
                  <span className="text-palm-300 hidden min-[380px]:inline">|</span>
                  <span>Total Groups: <span className="font-extrabold text-palm-900">{localCategories.length}</span></span>
                </div>
              </div>

              {/* Unassigned / No-Category Products Section (if any category was deleted) */}
              {unassignedProducts.length > 0 && (
                <div className="rounded-3xl border-2 border-dashed border-amber-300 bg-amber-50/80 p-4 sm:p-5 shadow-soft space-y-4 animate-fadeIn">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200/80 pb-3">
                    <div className="flex items-start sm:items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-soft">
                        <AlertCircle size={20} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-sm sm:text-base font-black text-amber-950">
                            Unassigned Products ({unassignedProducts.length}) — No Category
                          </h3>
                          <span className="chip bg-amber-200 text-amber-900 text-[10px] font-black border border-amber-300">
                            Needs Assignment
                          </span>
                        </div>
                        <p className="text-xs text-amber-800 mt-0.5">
                          These products belong to categories that were deleted. You can reassign or move them to any active category below:
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {unassignedProducts.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2.5 rounded-2xl bg-white p-3 border border-amber-200 shadow-2xs hover:border-amber-300 transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={p.image}
                            alt={p.name}
                            className="h-10 w-10 rounded-xl object-cover shrink-0 shadow-2xs border border-palm-100"
                          />
                          <div className="min-w-0">
                            <h4 className="font-extrabold text-xs text-palm-900 truncate">{p.name}</h4>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="font-extrabold text-coral-600 text-[11px]">{rs(p.price)}</span>
                              <span className="text-[9px] font-black text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-200">
                                No Category
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          <select
                            value=""
                            onChange={async (e) => {
                              const newCatId = e.target.value;
                              if (!newCatId) return;
                              await onEditProduct(p.id, { categoryId: newCatId });
                              const targetCat = categories.find((c) => c.id === newCatId);
                              showToast(`Product "${p.name}" assigned to "${targetCat?.name || newCatId}"!`);
                            }}
                            className="rounded-xl border border-amber-300 bg-amber-50/90 hover:bg-amber-100 py-1.5 px-2.5 text-xs font-black text-amber-950 cursor-pointer outline-none shadow-2xs transition"
                            title="Assign to a category"
                          >
                            <option value="" disabled>Assign to...</option>
                            {categories.map((targetCat) => (
                              <option key={targetCat.id} value={targetCat.id}>
                                {targetCat.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                {filteredCategories.map((c) => {
                  const originalIndex = localCategories.findIndex((item) => item.id === c.id);
                  const catProducts = products.filter((p) => p.categoryId === c.id);
                  const iconMeta = getCategoryIconMeta(c.emoji);

                  return (
                    <div
                      key={c.id}
                      className="rounded-3xl border border-palm-200/80 bg-white p-4 sm:p-6 shadow-card hover:shadow-lift transition-all duration-300 space-y-4"
                    >
                      {/* Category Header */}
                      <div className="flex flex-col min-[440px]:flex-row items-start justify-between gap-3 border-b border-palm-100 pb-3">
                        <div className="flex items-center gap-3 min-w-0 w-full min-[440px]:w-auto">
                          {/* Visual Category Icon Container */}
                          <div
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-palm-700 text-white shadow-soft ring-2 ring-palm-100 overflow-hidden"
                            title={`Icon: ${iconMeta.label}`}
                          >
                            <CategoryIcon emoji={c.emoji} size={24} className="text-white" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-base font-extrabold text-palm-900 truncate">
                                {c.name}
                              </h3>
                              <span
                                className={cn(
                                  'chip text-[10px] font-bold py-0.5 px-2',
                                  c.nationwide
                                    ? 'bg-coral-50 text-coral-600 border border-coral-200'
                                    : 'bg-palm-50 text-palm-700 border border-palm-200'
                                )}
                              >
                                {c.nationwide ? 'Nationwide' : 'Karachi Only'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="inline-flex items-center gap-1 rounded-md bg-palm-100/90 text-palm-800 px-2 py-0.5 text-[10px] font-extrabold">
                                <CategoryIcon emoji={c.emoji} size={12} />
                                <span>{iconMeta.label}</span>
                              </span>
                              <p className="text-xs text-palm-500 truncate">{c.tagline}</p>
                            </div>
                          </div>
                        </div>

                        {/* Category Reordering & Action Controls */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {/* Move Up / Down Buttons for storefront sequence */}
                          <div className="flex items-center gap-0.5 bg-palm-50 p-1 rounded-xl border border-palm-200">
                            <button
                              type="button"
                              disabled={originalIndex <= 0}
                              onClick={() => handleMoveCategory(originalIndex, 'up')}
                              className={cn(
                                "flex h-7 w-7 items-center justify-center rounded-lg transition",
                                originalIndex <= 0
                                  ? "text-palm-300 cursor-not-allowed"
                                  : "text-palm-700 hover:bg-white hover:shadow-xs active:scale-95 cursor-pointer"
                              )}
                              title="Move category up in storefront order"
                            >
                              <ArrowUp size={13} />
                            </button>
                            <span className="text-[10px] font-mono font-black text-palm-700 px-1">
                              #{originalIndex + 1}
                            </span>
                            <button
                              type="button"
                              disabled={originalIndex >= localCategories.length - 1}
                              onClick={() => handleMoveCategory(originalIndex, 'down')}
                              className={cn(
                                "flex h-7 w-7 items-center justify-center rounded-lg transition",
                                originalIndex >= localCategories.length - 1
                                  ? "text-palm-300 cursor-not-allowed"
                                  : "text-palm-700 hover:bg-white hover:shadow-xs active:scale-95 cursor-pointer"
                              )}
                              title="Move category down in storefront order"
                            >
                              <ArrowDown size={13} />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setEditingCategory(c)}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-palm-200 text-palm-700 hover:bg-palm-50 transition cursor-pointer"
                            title="Edit Category & Change Icon"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingCategory(c)}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-coral-200 text-coral-600 hover:bg-coral-50 transition cursor-pointer"
                            title="Delete Category"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      {/* Products preview & direct move/reassignment */}
                      <div>
                        <div className="flex items-center justify-between text-xs font-bold text-palm-700 mb-2">
                          <span>Products in this Category:</span>
                          <span className="chip bg-palm-50 border border-palm-200 text-palm-900 text-[11px] font-extrabold py-0.5">
                            {catProducts.length} {catProducts.length === 1 ? 'Product' : 'Products'}
                          </span>
                        </div>

                        {catProducts.length === 0 ? (
                          <div className="rounded-2xl border border-dashed border-palm-200 bg-cream-50/50 p-4 text-center text-xs text-palm-500">
                            No products currently assigned to this category.
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-56 overflow-y-auto no-scrollbar pr-1">
                            {catProducts.map((p) => (
                              <div
                                key={p.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl bg-cream-50 p-2.5 text-xs border border-palm-100/90 hover:border-palm-300 transition"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <img
                                    src={p.image}
                                    alt={p.name}
                                    className="h-8 w-8 rounded-xl object-cover shrink-0 shadow-2xs"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-bold text-palm-900 truncate leading-snug">{p.name}</p>
                                    <div className="flex items-center gap-2">
                                      <span className="font-extrabold text-coral-600 text-[11px]">
                                        {rs(p.price)}
                                      </span>
                                      {p.inStock === false && (
                                        <span className="text-[9px] font-bold text-coral-600 bg-coral-50 px-1 rounded">Out of stock</span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Direct Product Move to Another Category */}
                                <div className="flex items-center justify-between sm:justify-start gap-1.5 w-full sm:w-auto shrink-0 bg-white/90 p-1.5 rounded-xl border border-palm-200/80 shadow-2xs">
                                  <span className="text-[10px] text-palm-500 font-bold pl-1 shrink-0">Move to:</span>
                                  <select
                                    value={p.categoryId}
                                    onChange={async (e) => {
                                      const newCatId = e.target.value;
                                      if (newCatId === p.categoryId) return;
                                      await onEditProduct(p.id, { categoryId: newCatId });
                                      const targetCat = categories.find((cat) => cat.id === newCatId);
                                      showToast(`Moved "${p.name}" to category "${targetCat?.name || newCatId}"!`);
                                    }}
                                    className="min-w-0 flex-1 sm:flex-initial rounded-lg border border-palm-200 bg-cream-50 py-1 px-2 text-xs sm:text-[11px] font-bold text-palm-900 hover:border-palm-400 cursor-pointer outline-none transition"
                                    title="Move product into another category"
                                  >
                                    <option value={c.id} disabled>Change Category...</option>
                                    {categories.map((targetCat) => (
                                      <option key={targetCat.id} value={targetCat.id} disabled={targetCat.id === c.id}>
                                        {targetCat.name} {targetCat.id === c.id ? '(Current)' : ''}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
}
