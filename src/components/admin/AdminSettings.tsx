import type { AdminDashboardContext } from './AdminContext';
import type { PaymentMethodSetting } from '@/types';
import { AdminContactSettings, AdminOrderSound, AdminPasswordSettings, AdminStoreHours } from './AdminStoreExtras';
type AdminPanelProps = { context: AdminDashboardContext };

export function AdminSettings({ context }: AdminPanelProps) {
  const { onResetCatalog, Activity, AlertCircle, Check, ImageIcon, RefreshCw, Save, Store, Upload, freeShippingThreshold, googleAnalyticsId, handleLogoFileUpload, handleSaveStoreSettings, logoFileInputRef, logoInputUrl, logoUploadError, metaPixelId, onRefresh, savingSettings, setActiveTab, setFreeShippingThreshold, setLogoInputUrl, setStoreAbout, setStoreAddress, setStoreEmail, setStoreLogo, setStoreName, setStorePhone, showToast, storeAbout, storeAddress, storeEmail, storeLogo, storeName, storePhone } = context;
  const paymentMethods = (context.paymentMethods || []) as PaymentMethodSetting[];
  const setPaymentMethods = context.setPaymentMethods as (methods: PaymentMethodSetting[]) => void;
  const updateMethod = (index: number, patch: Partial<PaymentMethodSetting>) => setPaymentMethods(paymentMethods.map((method, i) => i === index ? { ...method, ...patch } : method));
  return (
            <div className="space-y-5 sm:space-y-6 max-w-5xl mx-auto animate-fadeIn">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-palm-900">
                  Website Settings
                </h1>
                <p className="mt-1 text-xs text-palm-600 font-medium">
                  General store contact details, free delivery threshold, and physical location.
                </p>
              </div>

              <div className="rounded-3xl border border-palm-200/80 bg-white p-4 sm:p-6 shadow-card space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-palm-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Store size={18} className="text-palm-700" />
                    <div>
                      <h3 className="font-display text-base font-extrabold text-palm-900">
                        Store Information
                      </h3>
                      <p className="text-xs text-palm-500">Contact hotlines, pickup address, and shipping thresholds</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveStoreSettings}
                    disabled={savingSettings}
                    className="btn-primary py-2 px-5 text-xs font-bold shadow-soft self-start sm:self-auto flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{savingSettings ? 'Saving...' : 'Save Settings'}</span>
                  </button>
                </div>

                {/* BRAND LOGO & ICON CHANGER */}
                <div className="rounded-2xl border-2 border-palm-200 bg-gradient-to-br from-cream-50 via-white to-palm-50/50 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-palm-200/70 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-palm-600 text-white shadow-soft">
                        <ImageIcon size={16} />
                      </div>
                      <div>
                        <h4 className="font-display font-extrabold text-sm text-palm-950">
                          Store Brand Icon & Logo
                        </h4>
                        <p className="text-[11px] text-palm-500 font-medium">
                          This icon updates instantly across both the Navbar and Footer and is saved permanently.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 px-3 py-1 text-[11px] font-extrabold text-emerald-800 self-start sm:self-auto">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      Live Sync: Navbar & Footer
                    </span>
                  </div>

                  {/* CURRENT ICON PREVIEW & QUICK ACTIONS */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 bg-white p-3.5 rounded-2xl border border-palm-200 shadow-xs">
                    {/* Visual Box with Checkered / Pattern Bg */}
                    <div className="relative group shrink-0">
                      <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-palm-300 bg-palm-50/80 p-2 shadow-soft overflow-hidden">
                        <img
                          src={storeLogo || '/logo.png'}
                          alt="Current Store Logo"
                          className="h-full w-full object-contain drop-shadow-sm transition-transform duration-200 group-hover:scale-110"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/logo.png';
                          }}
                        />
                      </div>
                      <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm" title="Active Icon">
                        <Check size={11} className="stroke-[3]" />
                      </span>
                    </div>

                    <div className="flex-1 space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-xs text-palm-900 font-display">
                          Currently Active Icon
                        </span>
                        <span className="chip text-[10px] bg-palm-100 text-palm-800 font-mono">
                          {storeLogo.startsWith('data:') ? 'Custom Upload (Base64)' : storeLogo.startsWith('http') ? 'External Web URL' : 'Default Asset'}
                        </span>
                      </div>
                      <p className="text-[11px] text-palm-600 truncate font-mono">
                        {storeLogo.startsWith('data:') ? 'Embedded image data' : storeLogo}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {/* File Upload Button */}
                        <input
                          ref={logoFileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={handleLogoFileUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => logoFileInputRef.current?.click()}
                          className="btn-primary py-1.5 px-3.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Upload size={13} />
                          <span>Upload New Icon (PNG/JPG)</span>
                        </button>

                        {/* Reset to Default */}
                        <button
                          type="button"
                          onClick={() => {
                            setStoreLogo('/logo.png');
                            showToast('Reverted to default Natura Coco coconut logo!');
                          }}
                          className="btn-ghost py-1.5 px-3 text-xs font-bold text-palm-700 hover:text-palm-900 border border-palm-200 cursor-pointer"
                          title="Reset to default Natura Coco coconut icon"
                        >
                          <RefreshCw size={12} className="text-palm-600" />
                          <span>Reset to Default</span>
                        </button>
                      </div>
                      {logoUploadError && (
                        <p className="text-[11px] font-bold text-coral-600 mt-1">
                          ⚠️ {logoUploadError}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* OPTIONAL: URL INPUT */}
                  <div className="pt-1">
                    <label className="font-bold text-palm-700 block mb-1 text-[11px]">
                      Or Enter Image URL directly:
                    </label>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="url"
                        value={logoInputUrl}
                        onChange={(e) => setLogoInputUrl(e.target.value)}
                        placeholder="e.g. https://i.ibb.co/JR6sdS6h/natura-coco-favicon.png"
                        className="checkout-input py-2 text-base sm:text-xs flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!logoInputUrl.trim()) return;
                          setStoreLogo(logoInputUrl.trim());
                          setLogoInputUrl('');
                          showToast('Logo URL applied to preview! Click "Save Settings" to save.');
                        }}
                        className="rounded-xl bg-palm-700 hover:bg-palm-800 text-white px-4 py-2.5 sm:py-2 text-xs font-bold transition shrink-0 cursor-pointer"
                      >
                        Apply URL
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="font-bold text-palm-700 block mb-1">Brand Name</label>
                    <input
                      type="text"
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      className="checkout-input py-2.5 text-base sm:text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-palm-700 block mb-1">WhatsApp & Phone Hotline</label>
                    <input
                      type="text"
                      value={storePhone}
                      onChange={(e) => setStorePhone(e.target.value)}
                      className="checkout-input py-2.5 text-base sm:text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-palm-700 block mb-1">Customer Support Email</label>
                    <input
                      type="text"
                      value={storeEmail}
                      onChange={(e) => setStoreEmail(e.target.value)}
                      className="checkout-input py-2.5 text-base sm:text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-palm-700 block mb-1">Free Delivery Threshold (Rs.)</label>
                    <input
                      type="number"
                      value={freeShippingThreshold}
                      onChange={(e) => setFreeShippingThreshold(e.target.value)}
                      className="checkout-input py-2.5 text-base sm:text-xs font-bold"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-bold text-palm-700 block mb-1">Store Pickup Flagship Address</label>
                    <input
                      type="text"
                      value={storeAddress}
                      onChange={(e) => setStoreAddress(e.target.value)}
                      className="checkout-input py-2.5 text-base sm:text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-bold text-palm-700 block mb-1">Brand Tagline & Footer Description</label>
                    <textarea
                      rows={2}
                      value={storeAbout}
                      onChange={(e) => setStoreAbout(e.target.value)}
                      placeholder="Pure Nature, Real Hydration. 100% farm-fresh coconuts & natural cold-pressed juices delivered fresh and chilled to your doorstep."
                      className="checkout-input py-2 text-base sm:text-xs"
                    />
                    <p className="mt-1 text-[10px] text-palm-500 font-medium">
                      This tagline appears directly beneath the brand logo in the website footer.
                    </p>
                  </div>
                </div>
              </div>

              <AdminContactSettings settings={context.settings} onSaveSettings={context.onSaveSettings} showToast={showToast} />

              <AdminStoreHours settings={context.settings} onSaveSettings={context.onSaveSettings} showToast={showToast} />

              <AdminOrderSound showToast={showToast} />

              <section className="rounded-3xl border border-palm-200/80 bg-white p-4 sm:p-6 shadow-card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-palm-100 pb-3">
                  <div><h3 className="font-display text-base font-extrabold text-palm-900">Payment &amp; Delivery Methods</h3><p className="text-xs text-palm-500">Edit the options customers see at checkout. Save to publish.</p></div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setPaymentMethods([...paymentMethods, { id: 'method-' + Date.now(), title: 'New Payment Method', label: 'Payment details', details: [], deliveryFee: 200, paymentStatus: 'Pending', orderMethod: 'New Payment Method', etaKarachi: 'Next-Day Delivery', enabled: true }])} className="rounded-full border border-palm-300 px-4 py-2 text-xs font-bold text-palm-800">Add Method</button>
                    <button type="button" onClick={handleSaveStoreSettings} disabled={savingSettings} className="btn-primary flex items-center gap-1.5 px-4 py-2 text-xs font-bold disabled:opacity-50"><Save size={14}/>{savingSettings ? 'Saving...' : 'Save Methods'}</button>
                  </div>
                </div>
                {paymentMethods.map((method, index) => (
                  <div key={method.id} className="rounded-2xl border border-palm-200 bg-cream-50/60 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-palm-900">{method.title || `Payment method ${index + 1}`}</strong><div className="flex items-center gap-3 text-xs font-semibold"><label className="flex items-center gap-1.5"><input type="checkbox" checked={method.enabled} onChange={e => updateMethod(index, { enabled: e.target.checked })}/> Visible at checkout</label><button type="button" onClick={() => setPaymentMethods(paymentMethods.filter((_, i) => i !== index))} className="text-coral-700">Remove</button></div></div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <SettingInput label="Option title" value={method.title} onChange={title => updateMethod(index, { title })}/>
                      <SettingInput label="Short label" value={method.label} onChange={label => updateMethod(index, { label })}/>
                      <SettingInput label="Order payment method text" value={method.orderMethod || ''} onChange={orderMethod => updateMethod(index, { orderMethod })}/>
                      <SettingInput label="Payment status saved to order" value={method.paymentStatus} onChange={paymentStatus => updateMethod(index, { paymentStatus })}/>
                      <SettingInput label="Karachi order method (optional)" value={method.orderMethodKarachi || ''} onChange={orderMethodKarachi => updateMethod(index, { orderMethodKarachi })}/>
                      <SettingInput label="Karachi delivery estimate" value={method.etaKarachi || ''} onChange={etaKarachi => updateMethod(index, { etaKarachi })}/>
                      <label className="text-xs font-bold text-palm-700 sm:col-span-2">Checkout details (one point per line)<textarea rows={4} value={method.details.join('\n')} onChange={e => updateMethod(index, { details: e.target.value.split('\n') })} className="checkout-input mt-1.5 py-2 text-base sm:text-xs"/></label>
                      <SettingInput label="Extra section title (optional, e.g. Bank Details:)" value={method.extraTitle || ''} onChange={extraTitle => updateMethod(index, { extraTitle })}/>
                      <label className="text-xs font-bold text-palm-700 sm:col-span-2">Extra section points (one per line, optional)<textarea rows={4} value={(method.extraDetails || []).join('\n')} onChange={e => updateMethod(index, { extraDetails: e.target.value.split('\n') })} className="checkout-input mt-1.5 py-2 text-base sm:text-xs"/></label>
                      <div className="sm:col-span-2 flex flex-wrap items-center gap-3 text-xs font-semibold text-palm-700"><label className="flex items-center gap-2"><input type="checkbox" checked={method.deliveryFee === null} onChange={e => updateMethod(index, { deliveryFee: e.target.checked ? null : 200 })}/> Confirm delivery fee after order</label>{method.deliveryFee !== null && <label className="flex items-center gap-2">Delivery fee (Rs.) <input type="number" min="0" value={method.deliveryFee} onChange={e => updateMethod(index, { deliveryFee: Math.max(0, Number(e.target.value) || 0) })} className="checkout-input w-28 py-2 text-base sm:text-xs"/></label>}</div>
                    </div>
                  </div>
                ))}
              </section>

              <AdminPasswordSettings showToast={showToast} />

              {/* SECTION: ANALYTICS & TRACKING JUMP CARD */}
              <div className="rounded-3xl border border-palm-200/80 bg-gradient-to-r from-palm-900 via-palm-800 to-palm-950 p-4 sm:p-6 text-white shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 backdrop-blur border border-white/20 text-coral-400">
                    <Activity size={22} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base font-extrabold text-white">
                        Analytics & Tracking Pixels
                      </h3>
                      <span className="rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-extrabold">
                        {googleAnalyticsId || metaPixelId ? 'Connected' : 'Setup Ready'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-palm-200 max-w-xl">
                      Connect Google Analytics 4 (GA4), Google Site Kit / Search Console verification, and Meta (Facebook) Pixel to track live traffic, add-to-carts, and completed orders.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('analytics')}
                  className="btn-primary py-2.5 px-5 text-xs font-bold whitespace-nowrap self-start sm:self-auto cursor-pointer flex items-center gap-2 shadow-lift"
                >
                  <Activity size={15} />
                  <span>Configure Analytics & Pixels</span>
                </button>
              </div>

              {/* SECTION: RESET FACTORY DATA */}
              <div className="rounded-3xl border border-palm-200/80 bg-white p-6 shadow-card space-y-3">
                <div className="flex items-center gap-2 text-coral-600">
                  <AlertCircle size={18} />
                  <h3 className="font-display text-base font-extrabold">Factory Reset Catalog Data</h3>
                </div>
                <p className="text-xs text-palm-600">
                  Restore all products, categories, sizes, benefits, and FAQs to default fresh coconut catalog.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm('Reset ALL products and categories to the factory defaults? Your current products and categories will be deleted.')) return;
                    try {
                      await onResetCatalog();
                      await onRefresh();
                      showToast('Store reset to factory default data');
                    } catch {
                      /* error toast already shown */
                    }
                  }}
                  className="rounded-full border border-coral-200 bg-coral-50 px-5 py-2.5 text-xs font-bold text-coral-700 hover:bg-coral-100 transition active:scale-95 cursor-pointer"
                >
                  Reset All to Factory Defaults
                </button>
              </div>
            </div>
          );
}

function SettingInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="text-xs font-bold text-palm-700">{label}<input value={value} onChange={e => onChange(e.target.value)} className="checkout-input mt-1.5 py-2 text-base sm:text-xs"/></label>;
}
