import type { HeroSlide } from '@/types';
import type { AdminDashboardContext } from './AdminContext';
import { AdminPromiseStrip } from './AdminStoreExtras';
type AdminPanelProps = { context: AdminDashboardContext };

export function AdminBanners({ context }: AdminPanelProps) {
  const { BannerSlideEditor, Plus, Save, handleAddNewSlide, handleDeleteSlide, handleMoveSlide, handleSaveSingleSlide, localBanners, onUpdateBanners, savingBanners, setLocalBanners, setSavingBanners, showToast } = context;
  return (
            <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-palm-900">
                    Hero Banners
                  </h1>
                  <p className="mt-1 text-xs text-palm-600 font-medium">
                    Manage homepage slider slides ({localBanners.length} active), pictures, discounts, headlines, and calls to action.
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      setSavingBanners(true);
                      try {
                        await onUpdateBanners(localBanners);
                        showToast('All Hero Banners saved and published live to homepage!');
                      } catch {
                        /* error toast already shown */
                      } finally {
                        setSavingBanners(false);
                      }
                    }}
                    disabled={savingBanners}
                    className="btn-primary py-2.5 px-6 text-xs font-bold shadow-soft flex items-center gap-2 cursor-pointer"
                  >
                    <Save size={15} />
                    <span>{savingBanners ? 'Publishing...' : 'Save All Banners Live'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6">
                {localBanners.map((slide, sIndex) => (
                  <BannerSlideEditor
                    key={slide.id || `slide-${sIndex}`}
                    slide={slide}
                    index={sIndex}
                    totalSlides={localBanners.length}
                    categories={context.categories}
                    canMoveUp={sIndex > 0}
                    canMoveDown={sIndex < localBanners.length - 1}
                    onMoveUp={() => handleMoveSlide(sIndex, 'up')}
                    onMoveDown={() => handleMoveSlide(sIndex, 'down')}
                    onDelete={() => handleDeleteSlide(sIndex)}
                    onSaveThisSlide={() => handleSaveSingleSlide(sIndex)}
                    onChange={(updatedSlide: HeroSlide) => {
                      const copy = [...localBanners];
                      copy[sIndex] = updatedSlide;
                      setLocalBanners(copy);
                    }}
                  />
                ))}
              </div>

              <div className="flex items-center justify-center pt-2">
                <button
                  type="button"
                  onClick={handleAddNewSlide}
                  className="flex items-center gap-2 rounded-2xl border-2 border-dashed border-palm-300 bg-white/80 px-6 py-3 text-xs font-bold text-palm-800 hover:border-palm-500 hover:bg-palm-50 shadow-soft transition cursor-pointer"
                >
                  <Plus size={16} className="text-coral-500" />
                  <span>Add Another Banner Slide</span>
                </button>
              </div>

              {context.settings && <AdminPromiseStrip settings={context.settings} onSaveSettings={context.onSaveSettings} showToast={showToast} />}
            </div>
          );
}
