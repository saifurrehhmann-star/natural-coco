import type { OrderStage } from '@/types';
import type { AdminDashboardContext } from './AdminContext';
type AdminPanelProps = { context: AdminDashboardContext };

export function AdminOrders({ context }: AdminPanelProps) {
  const { Check, CheckCircle2, Edit2, Receipt, ShoppingBag, Trash2, cn, onUpdateOrderStatus, orders, rs, setDeletingOrder, setEditingOrder, setViewingSlipOrder, showToast } = context;
  return (
            <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-palm-900">
                    Customer Orders ({orders.length})
                  </h1>
                  <p className="mt-1 text-xs text-palm-600 font-medium">
                    Review and update order stages in real time (instant live sync to customer confirmation screen), edit details, print invoice slips, or remove orders.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                  <span className="text-xs font-bold text-palm-700">Real-Time Sync Active</span>
                </div>
              </div>

              {orders.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-palm-200 bg-white p-10 sm:p-12 text-center shadow-soft">
                  <ShoppingBag size={40} className="mx-auto text-palm-300" />
                  <h3 className="mt-3 font-display text-base font-extrabold text-palm-900">No orders placed yet</h3>
                  <p className="mt-1 text-xs text-palm-500">
                    When customers place orders from the store, they will appear here in real time.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((o) => (
                    <div
                      key={o.ref}
                      className={cn(
                        "rounded-3xl border p-4 sm:p-5 shadow-card space-y-4 transition",
                        o.stage === 'delivered'
                          ? 'border-emerald-300 bg-emerald-50/20 hover:border-emerald-400'
                          : 'border-palm-200/80 bg-white hover:border-palm-300'
                      )}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-palm-100 pb-3">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                          <span className="chip bg-palm-100 font-mono text-xs font-bold text-palm-900">
                            {o.ref}
                          </span>
                          <span className="text-xs text-palm-400 font-medium">{o.placedAt}</span>
                          {o.stage === 'delivered' ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 py-1 px-3 text-xs font-black shadow-xs">
                              <CheckCircle2 size={14} className="text-emerald-600" />
                              <span>Done (Completed)</span>
                            </span>
                          ) : (
                            <span
                              className={cn(
                                'chip text-[10px] font-bold py-0.5 px-2.5',
                                o.stage === 'transit'
                                  ? 'bg-blue-50 text-blue-700'
                                  : o.stage === 'prep'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-coral-50 text-coral-700'
                              )}
                            >
                              {o.stage === 'transit'
                                ? 'In Transit / Ready'
                                : o.stage === 'prep'
                                ? 'In Preparation'
                                : 'Order Placed'}
                            </span>
                          )}
                        </div>

                        {/* Order Action Controls: Stage Dropdown + Quick Done + Edit + Slip + Delete */}
                        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                          <span className="text-xs font-bold text-palm-600 hidden sm:inline">Stage:</span>
                          <select
                            value={o.stage || 'placed'}
                            onChange={async (e) => {
                              const newStage = e.target.value as OrderStage;
                              try {
                                await onUpdateOrderStatus(o.ref, newStage);
                              } catch {
                                return; // the error toast is already shown
                              }
                              showToast(
                                newStage === 'delivered'
                                  ? `Order ${o.ref} marked as Done & Delivered!`
                                  : `Order ${o.ref} status set to ${newStage} (Live updated)`
                              );
                            }}
                            className={cn(
                              "min-w-0 basis-full sm:basis-auto sm:flex-initial max-w-full rounded-full border px-3 py-1.5 text-xs font-bold cursor-pointer transition",
                              o.stage === 'delivered'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-black'
                                : 'border-palm-200 bg-cream-50 text-palm-900'
                            )}
                          >
                            <option value="placed">1. Placed (Confirmed)</option>
                            <option value="prep">2. In Preparation</option>
                            <option value="transit">3. In Transit / Pickup</option>
                            <option value="delivered">4. Delivered (✅ Done)</option>
                          </select>

                          {/* Quick Done Toggle / Indicator */}
                          {o.stage === 'delivered' ? (
                            <span
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-1.5 text-xs font-extrabold text-emerald-800 shrink-0"
                              title="Order is marked as complete"
                            >
                              <Check size={13} className="stroke-[3] text-emerald-600" />
                              <span>Done</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                await onUpdateOrderStatus(o.ref, 'delivered');
                                showToast(`Order ${o.ref} marked as Done & Delivered!`);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition cursor-pointer active:scale-95 shadow-xs shrink-0"
                              title="Click to instantly complete order (Mark as Done)"
                            >
                              <CheckCircle2 size={13} className="text-emerald-600" />
                              <span className="hidden sm:inline">Mark as</span> Done
                            </button>
                          )}

                          {/* Print / View Slip Icon Button */}
                          <button
                            onClick={() => setViewingSlipOrder(o)}
                            className="flex items-center gap-1.5 rounded-full border border-palm-200 bg-palm-50 px-3 py-1.5 text-xs font-bold text-palm-800 hover:bg-palm-100 transition cursor-pointer shrink-0"
                            title="Print Tax Slip / PDF Invoice"
                          >
                            <Receipt size={14} className="text-palm-600" />
                            <span>Slip</span>
                          </button>

                          {/* Edit Order Icon Button */}
                          <button
                            onClick={() => setEditingOrder(o)}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-palm-200 text-palm-700 hover:bg-palm-100 transition cursor-pointer"
                            title="Edit Order Details"
                            aria-label="Edit Order"
                          >
                            <Edit2 size={13} />
                          </button>

                          {/* Delete Order Icon Button */}
                          <button
                            onClick={() => setDeletingOrder(o)}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-coral-200 text-coral-600 hover:bg-coral-50 transition cursor-pointer"
                            title="Delete Order"
                            aria-label="Delete Order"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        <div>
                          <span className="font-bold text-palm-500 uppercase tracking-wider block">Customer</span>
                          {o.customerName && (
                            <div className="mt-1 flex items-center gap-1.5 font-extrabold text-palm-900">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-coral-500 text-[10px] text-white font-black">
                                {o.customerName.charAt(0).toUpperCase()}
                              </span>
                              <span>{o.customerName}</span>
                              {o.customerEmail && (
                                <span className="text-palm-400 font-normal text-[10px]">({o.customerEmail})</span>
                              )}
                            </div>
                          )}
                          <p className={cn("text-xs font-bold text-palm-800", o.customerName ? "mt-0.5" : "mt-1")}>
                            {o.phone}
                          </p>
                          <p className="mt-0.5 text-palm-600">
                            {o.mode === 'pickup' ? 'Flagship Store Pickup' : `Address: ${o.address || 'Karachi'}`}
                          </p>
                          {o.notes && (
                            <p className="mt-1 text-[11px] text-palm-500 italic">Notes: {o.notes}</p>
                          )}
                        </div>

                        <div>
  <span className="font-bold text-palm-500 uppercase tracking-wider block">
    Items Ordered
  </span>

  <div className="mt-2 space-y-3">
    {o.items.map((item, idx) => (
      <div key={idx} className="flex items-center gap-3">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-palm-100 bg-palm-50">
          {item.image ? (
            <img
              src={item.image}
              alt={item.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <ShoppingBag size={20} className="text-palm-300" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-bold text-palm-900">{item.name}</p>
          <p className="text-palm-500">Quantity: {item.quantity}</p>
        </div>

        <span className="shrink-0 font-bold text-palm-800">
          {rs(item.basePrice * item.quantity)}
        </span>
      </div>
    ))}
  </div>
</div>

                        <div>
                          <span className="font-bold text-palm-500 uppercase tracking-wider block">Total & Payment</span>
                          <p className="mt-1 text-palm-700">Payment: <strong className="text-palm-900">{o.paymentMethod || 'COD'}</strong></p>
                          <p className="text-palm-700">
                            Delivery Fee:{' '}
                            {o.mode !== 'pickup' &&
                            o.paymentMethod?.toLowerCase().includes('bykea') &&
                            o.deliveryFee === 0
                              ? 'With Order Confirmation (Bykea)'
                              : rs(o.deliveryFee)}
                          </p>
                          <p className="mt-1 font-display text-base font-extrabold text-coral-600">
                            Total: {rs(o.total)}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
}
