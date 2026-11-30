import type { AdminDashboardContext } from './AdminContext';
type AdminPanelProps = { context: AdminDashboardContext };

export function AdminCustomers({ context }: AdminPanelProps) {
  const { Edit2, History, Lock, Mail, NaturaMetricCard, Phone, Search, Trash2, UserCheck, UserPlus, UserX, Users, cn, customerSearch, customerStatusFilter, customers, filteredCustomers, onEditCustomer, orders, rs, setCustomerSearch, setCustomerStatusFilter, setDeletingCustomer, setEditingCustomer, setIsCreatingCustomer, setViewingCustomerOrders, showToast, stats } = context;
  return (
            <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-palm-900">
                    Customer Accounts ({customers.length})
                  </h1>
                  <p className="mt-1 text-xs text-palm-600 font-medium">
                    Manage customer accounts, track orders and spend, edit contact details, reset passwords, or activate/block access.
                  </p>
                </div>
                <button
                  onClick={() => setIsCreatingCustomer(true)}
                  className="btn-primary py-2.5 px-6 text-xs font-bold shadow-soft self-start sm:self-auto cursor-pointer flex items-center gap-2"
                >
                  <UserPlus size={16} /> Add New Customer
                </button>
              </div>

              {/* Customer Metric Highlights */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <NaturaMetricCard label="Total Customers" value={stats.totalCustomers.toString()} badge="Registered" />
                <NaturaMetricCard label="Active Accounts" value={stats.activeCustomers.toString()} badge="Verified" />
                <NaturaMetricCard label="Blocked" value={stats.blockedCustomers.toString()} badge="Suspended" />
                <NaturaMetricCard label="Total Spend" value={rs(stats.customerSpendTotal)} badge="Lifetime GMV" />
              </div>

              {/* Search and Status Filters */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-3xl border border-palm-200/80 shadow-soft">
                <div className="relative flex-1 max-w-md">
                  <Search size={16} className="absolute left-3.5 top-3.5 sm:top-3 text-palm-400" />
                  <input
                    type="text"
                    placeholder="Search by name, email, phone, or city..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="w-full rounded-2xl border border-palm-200 bg-cream-50/60 py-2.5 pl-9 pr-14 text-base sm:text-xs font-medium text-palm-900 outline-none focus:border-palm-500 focus:bg-white"
                  />
                  {customerSearch && (
                    <button
                      onClick={() => setCustomerSearch('')}
                      className="absolute right-3 top-3 text-xs text-palm-400 hover:text-palm-700 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 justify-start sm:justify-end self-stretch sm:self-auto">
                  <span className="text-xs font-bold text-palm-600 mr-1">Status:</span>
                  <button
                    onClick={() => setCustomerStatusFilter('all')}
                    className={cn(
                      'chip transition cursor-pointer',
                      customerStatusFilter === 'all'
                        ? 'bg-palm-800 text-cream-50'
                        : 'bg-palm-50 text-palm-700 hover:bg-palm-100'
                    )}
                  >
                    All ({customers.length})
                  </button>
                  <button
                    onClick={() => setCustomerStatusFilter('active')}
                    className={cn(
                      'chip transition cursor-pointer',
                      customerStatusFilter === 'active'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-palm-50 text-palm-700 hover:bg-palm-100'
                    )}
                  >
                    Active ({stats.activeCustomers})
                  </button>
                  <button
                    onClick={() => setCustomerStatusFilter('blocked')}
                    className={cn(
                      'chip transition cursor-pointer',
                      customerStatusFilter === 'blocked'
                        ? 'bg-coral-600 text-white'
                        : 'bg-palm-50 text-palm-700 hover:bg-palm-100'
                    )}
                  >
                    Blocked ({stats.blockedCustomers})
                  </button>
                </div>
              </div>

              {/* Customer List / Mobile Cards + Desktop Table */}
              {filteredCustomers.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-palm-200 bg-white p-10 sm:p-12 text-center shadow-soft">
                  <Users size={40} className="mx-auto text-palm-300" />
                  <h3 className="mt-3 font-display text-base font-extrabold text-palm-900">
                    No customers found
                  </h3>
                  <p className="mt-1 text-xs text-palm-500">
                    {customerSearch
                      ? `No customer matched your search query "${customerSearch}".`
                      : 'No customer profiles in this category.'}
                  </p>
                  <button
                    onClick={() => {
                      setCustomerSearch('');
                      setCustomerStatusFilter('all');
                      setIsCreatingCustomer(true);
                    }}
                    className="mt-4 btn-primary py-2 px-5 text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <UserPlus size={14} /> Add Customer
                  </button>
                </div>
              ) : (
                <div className="rounded-3xl border border-palm-200/80 bg-white shadow-card overflow-hidden">
                  {/* MOBILE CARD VIEW (< md) */}
                  <div className="md:hidden divide-y divide-palm-100">
                    {filteredCustomers.map((c) => {
                      const cleanCustPhone = (c.phone || '').replace(/\D/g, '');
                      const customerOrders = orders.filter((o) => {
                        if (o.customerId && o.customerId === c.id) return true;
                        if (o.customerEmail && c.email && o.customerEmail.toLowerCase() === c.email.toLowerCase()) return true;
                        const cleanOrderPhone = (o.phone || '').replace(/\D/g, '');
                        if (cleanCustPhone.length >= 7 && cleanOrderPhone.length >= 7) {
                          if (cleanOrderPhone.endsWith(cleanCustPhone.slice(-7)) || cleanCustPhone.endsWith(cleanOrderPhone.slice(-7))) {
                            return true;
                          }
                        }
                        return false;
                      });
                      const sumOrdersSpend = customerOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
                      const calculatedOrders = Math.max(c.totalOrders || 0, customerOrders.length);
                      const calculatedSpend = Math.max(c.totalSpent || 0, sumOrdersSpend);

                      return (
                        <div key={`mob-${c.id}`} className="p-4 space-y-3 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-palm-100 text-palm-800 font-display font-extrabold text-sm shadow-soft">
                                {c.name.slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-display font-extrabold text-sm text-palm-900 truncate">
                                  {c.name}
                                </h4>
                                <span className="text-[11px] text-palm-400 font-medium block">
                                  Joined {c.registeredAt || 'Recently'}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={async () => {
                                const nextStatus = c.status === 'active' ? 'blocked' : 'active';
                                await onEditCustomer(c.id, { status: nextStatus });
                                showToast(
                                  `Customer ${c.name} status updated to ${nextStatus.toUpperCase()}`
                                );
                              }}
                              className={cn(
                                'shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer active:scale-95',
                                c.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-coral-50 text-coral-700 border-coral-200'
                              )}
                            >
                              {c.status === 'active' ? <UserCheck size={12} /> : <UserX size={12} />}
                              <span>{c.status === 'active' ? 'Active' : 'Blocked'}</span>
                            </button>
                          </div>

                          <div className="rounded-2xl bg-cream-50/70 border border-palm-100 p-3 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <a
                                href={`tel:${c.phone}`}
                                className="flex items-center gap-1.5 font-bold text-palm-900 hover:text-coral-600"
                              >
                                <Phone size={12} className="text-palm-500 shrink-0" />
                                <span>{c.phone}</span>
                              </a>
                              <div className="flex items-center gap-1 text-[11px] text-palm-600">
                                <Lock size={11} className="text-palm-400" />
                                <code className="bg-palm-100 text-palm-800 font-mono font-bold px-1.5 py-0.5 rounded text-[10px] select-all">
                                  {c.password || '123456'}
                                </code>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 text-palm-700 text-[11px] break-all">
                              <Mail size={12} className="text-palm-400 shrink-0" />
                              <span>{c.email}</span>
                            </div>
                            <p className="text-[11px] text-palm-600 pt-0.5">
                              <strong className="text-palm-800">{c.city || 'Karachi'}:</strong>{' '}
                              {c.address || 'Standard City Delivery'}
                            </p>
                            {c.notes && (
                              <p className="text-[10px] text-amber-700 italic">Note: {c.notes}</p>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <div>
                              <span className="text-palm-500 font-medium">Orders: </span>
                              <strong className="text-palm-900">{calculatedOrders}</strong>
                              <span className="mx-1.5 text-palm-300">·</span>
                              <strong className="text-coral-600 font-extrabold">{rs(calculatedSpend)}</strong>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingCustomerOrders(c)}
                                className="flex items-center gap-1 rounded-xl bg-palm-50 border border-palm-200 px-2.5 py-2 text-xs font-bold text-palm-700 hover:bg-palm-100 transition cursor-pointer"
                              >
                                <History size={13} />
                                <span>Orders</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCustomer(c)}
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-palm-200 text-palm-700 hover:bg-palm-100 transition cursor-pointer"
                                aria-label="Edit customer"
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingCustomer(c)}
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-coral-200 text-coral-600 hover:bg-coral-50 transition cursor-pointer"
                                aria-label="Delete customer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* DESKTOP TABLE VIEW (>= md) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-palm-200/80 bg-palm-50/50 text-palm-600 uppercase font-bold tracking-wider">
                          <th className="py-3.5 px-5">Customer</th>
                          <th className="py-3.5 px-4">Contact</th>
                          <th className="py-3.5 px-4">City & Address</th>
                          <th className="py-3.5 px-4">Orders & Spend</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-palm-100 font-medium text-palm-900">
                        {filteredCustomers.map((c) => {
                          const cleanCustPhone = (c.phone || '').replace(/\D/g, '');
                          const customerOrders = orders.filter((o) => {
                            if (o.customerId && o.customerId === c.id) return true;
                            if (o.customerEmail && c.email && o.customerEmail.toLowerCase() === c.email.toLowerCase()) return true;
                            const cleanOrderPhone = (o.phone || '').replace(/\D/g, '');
                            if (cleanCustPhone.length >= 7 && cleanOrderPhone.length >= 7) {
                              if (cleanOrderPhone.endsWith(cleanCustPhone.slice(-7)) || cleanCustPhone.endsWith(cleanOrderPhone.slice(-7))) {
                                return true;
                              }
                            }
                            return false;
                          });
                          const sumOrdersSpend = customerOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
                          const calculatedOrders = Math.max(c.totalOrders || 0, customerOrders.length);
                          const calculatedSpend = Math.max(c.totalSpent || 0, sumOrdersSpend);

                          return (
                            <tr key={c.id} className="hover:bg-palm-50/40 transition">
                              {/* Customer Identity */}
                              <td className="py-3.5 px-5">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-palm-100 text-palm-800 font-display font-extrabold text-sm shadow-soft">
                                    {c.name.slice(0, 2).toUpperCase()}
                                  </div>
                                  <div>
                                    <h4 className="font-display font-extrabold text-sm text-palm-900 leading-tight">
                                      {c.name}
                                    </h4>
                                    <span className="text-[11px] text-palm-400 font-medium">
                                      Joined {c.registeredAt || 'Recently'}
                                    </span>
                                    {c.notes && (
                                      <p className="text-[10px] text-amber-700 italic max-w-xs truncate">
                                        Note: {c.notes}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* Contact Information */}
                              <td className="py-3.5 px-4">
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-1.5 text-palm-800 font-bold">
                                    <Phone size={12} className="text-palm-400" />
                                    <span>{c.phone}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-palm-600 text-[11px]">
                                    <Mail size={12} className="text-palm-400" />
                                    <span>{c.email}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-palm-600 text-[11px] pt-0.5">
                                    <Lock size={11} className="text-palm-400" />
                                    <span>Password: <code className="bg-palm-100 text-palm-800 font-mono font-bold px-1.5 py-0.5 rounded text-[10px] select-all">{c.password || '123456'}</code></span>
                                  </div>
                                </div>
                              </td>

                              {/* Location */}
                              <td className="py-3.5 px-4">
                                <div>
                                  <span className="font-bold text-palm-900 block">{c.city || 'Karachi'}</span>
                                  <p className="text-[11px] text-palm-500 line-clamp-1 max-w-xs">
                                    {c.address || 'Standard City Delivery'}
                                  </p>
                                </div>
                              </td>

                              {/* Orders & Total Spend */}
                              <td className="py-3.5 px-4">
                                <div>
                                  <span className="font-bold text-palm-900 block">
                                    {calculatedOrders} {calculatedOrders === 1 ? 'Order' : 'Orders'}
                                  </span>
                                  <span className="font-extrabold text-coral-600 text-xs">
                                    {rs(calculatedSpend)}
                                  </span>
                                </div>
                              </td>

                              {/* Status with Quick Toggle */}
                              <td className="py-3.5 px-4">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const nextStatus = c.status === 'active' ? 'blocked' : 'active';
                                    await onEditCustomer(c.id, { status: nextStatus });
                                    showToast(
                                      `Customer ${c.name} status updated to ${nextStatus.toUpperCase()}`
                                    );
                                  }}
                                  className={cn(
                                    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer active:scale-95',
                                    c.status === 'active'
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                      : 'bg-coral-50 text-coral-700 border-coral-200 hover:bg-coral-100'
                                  )}
                                  title="Click to toggle status"
                                >
                                  {c.status === 'active' ? (
                                    <>
                                      <UserCheck size={12} />
                                      <span>Active</span>
                                    </>
                                  ) : (
                                    <>
                                      <UserX size={12} />
                                      <span>Blocked</span>
                                    </>
                                  )}
                                </button>
                              </td>

                              {/* Action Buttons: Orders History, Edit, Delete */}
                              <td className="py-3.5 px-5 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {/* View Customer Orders */}
                                  <button
                                    type="button"
                                    onClick={() => setViewingCustomerOrders(c)}
                                    className="flex items-center gap-1 rounded-xl bg-palm-50 border border-palm-200 px-2.5 py-1.5 text-xs font-bold text-palm-700 hover:bg-palm-100 transition cursor-pointer"
                                    title="View Customer Order History"
                                  >
                                    <History size={13} />
                                    <span className="hidden sm:inline">Orders</span>
                                  </button>

                                  {/* Edit Customer Modal */}
                                  <button
                                    type="button"
                                    onClick={() => setEditingCustomer(c)}
                                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-palm-200 text-palm-700 hover:bg-palm-100 transition cursor-pointer"
                                    title="Edit Customer Profile"
                                  >
                                    <Edit2 size={13} />
                                  </button>

                                  {/* Delete Customer Confirmation */}
                                  <button
                                    type="button"
                                    onClick={() => setDeletingCustomer(c)}
                                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-coral-200 text-coral-600 hover:bg-coral-50 transition cursor-pointer"
                                    title="Delete Customer"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          );
}
