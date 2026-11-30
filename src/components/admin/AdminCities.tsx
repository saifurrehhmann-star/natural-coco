import type { AdminDashboardContext } from './AdminContext';
type AdminPanelProps = { context: AdminDashboardContext };

export function AdminCities({ context }: AdminPanelProps) {
  const { CITIES, PICKUP_LOCATIONS, cn, rs } = context;
  return (
            <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-palm-900">
                  City Coverage & Delivery
                </h1>
                <p className="mt-1 text-xs text-palm-600 font-medium">
                  Delivery rules for Karachi vs Nationwide cities across Pakistan.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                <div className="rounded-3xl border border-palm-200/80 bg-white p-4 sm:p-6 shadow-card space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="chip bg-palm-100 text-palm-800 font-bold">
                      Local Hub — Express Delivery
                    </span>
                    <span className="text-xs font-bold text-palm-500">30–45 mins</span>
                  </div>
                  <h3 className="font-display text-lg font-extrabold text-palm-900">Karachi City</h3>
                  <p className="text-xs text-palm-600 leading-relaxed">
                    Full product line available: Fresh whole coconuts, cold bottled coconut waters, Sindhri mango and natural juices, bundles, and freshly scraped malai tubs.
                  </p>
                  <div className="rounded-2xl bg-cream-50 border border-palm-100 p-3.5 text-xs text-palm-800">
                    <strong>Pickup Store:</strong> {PICKUP_LOCATIONS[0].name} ({PICKUP_LOCATIONS[0].address})
                  </div>
                </div>

                <div className="rounded-3xl border border-palm-200/80 bg-white p-4 sm:p-6 shadow-card space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="chip bg-coral-50 text-coral-600 font-bold">
                      Nationwide Shipping
                    </span>
                    <span className="text-xs font-bold text-palm-500">2–3 Days</span>
                  </div>
                  <h3 className="font-display text-lg font-extrabold text-palm-900">Nationwide Pakistan</h3>
                  <p className="text-xs text-palm-600 leading-relaxed">
                    Whole tender coconuts and malai coconuts shipped in shock-absorbing crates to Lahore, Islamabad, Rawalpindi, Faisalabad, Multan, Peshawar, and Quetta.
                  </p>
                  <div className="rounded-2xl bg-cream-50 border border-palm-100 p-3.5 text-xs text-palm-800">
                    <strong>Protective Packing:</strong> Heavy-duty ventilated crates with 100% freshness guarantee.
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-palm-200/80 bg-white p-4 sm:p-6 shadow-card">
                <h3 className="font-display text-base font-extrabold text-palm-900 mb-3">Serviceable Cities</h3>

                {/* MOBILE CARDS (< md) */}
                <div className="md:hidden space-y-2.5">
                  {CITIES.map((c) => (
                    <div
                      key={`mob-city-${c.id}`}
                      className="rounded-2xl border border-palm-100 bg-cream-50/60 p-3.5 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-extrabold text-sm text-palm-900">{c.name}</span>
                          <span className="text-palm-500 ml-1.5">({c.province})</span>
                        </div>
                        <span className="font-extrabold text-palm-900">{rs(c.deliveryFee)}</span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-palm-600">ETA: {c.deliveryEta}</span>
                        <span className={cn('chip py-0.5 text-[10px] font-bold', c.karachiOnly ? 'bg-palm-100 text-palm-800' : 'bg-coral-50 text-coral-600')}>
                          {c.karachiOnly ? 'Full Catalog' : 'Fresh Coconuts'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* DESKTOP TABLE (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-palm-200 text-palm-400 uppercase font-bold tracking-wider">
                        <th className="py-2.5">City Name</th>
                        <th className="py-2.5">Province</th>
                        <th className="py-2.5">Delivery ETA</th>
                        <th className="py-2.5">Delivery Fee</th>
                        <th className="py-2.5">Eligible Products</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-palm-100 font-medium text-palm-900">
                      {CITIES.map((c) => (
                        <tr key={c.id}>
                          <td className="py-3 font-bold">{c.name}</td>
                          <td className="py-3 text-palm-500">{c.province}</td>
                          <td className="py-3">{c.deliveryEta}</td>
                          <td className="py-3 font-extrabold text-palm-900">{rs(c.deliveryFee)}</td>
                          <td className="py-3">
                            <span className={cn('chip py-0.5 text-[10px] font-bold', c.karachiOnly ? 'bg-palm-100 text-palm-800' : 'bg-coral-50 text-coral-600')}>
                              {c.karachiOnly ? 'All Items (Full Catalog)' : 'Nationwide Fresh Coconuts'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
}
