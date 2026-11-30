import type { AdminDashboardContext } from './AdminContext';
type AdminPanelProps = { context: AdminDashboardContext };

export function AdminOverview({ context }: AdminPanelProps) {
  const { NaturaActionCard, NaturaMetricCard, RefreshCw, onRefresh, orders, rs, setActiveTab, showToast, stats } = context;
  return (
            <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-palm-900">
                    Admin Dashboard
                  </h1>
                  <p className="mt-1 text-xs text-palm-600 font-medium">
                    Overview of fresh coconuts, categories, city visibility, banners, and customer orders.
                  </p>
                </div>
                <button
                  onClick={() => {
                    onRefresh();
                    showToast('Stats updated');
                  }}
                  className="btn-ghost py-2 px-4 text-xs font-bold self-start sm:self-auto cursor-pointer"
                >
                  <RefreshCw size={14} className="text-palm-600" />
                  <span>Refresh Stats</span>
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <NaturaMetricCard label="Total Products" value={stats.totalProducts.toString()} badge="Catalog Active" />
                <NaturaMetricCard label="Categories" value={stats.totalCategories.toString()} badge="Sections" />
                <NaturaMetricCard label="Nationwide" value={stats.nationwideCount.toString()} badge="Coconuts" />
                <NaturaMetricCard label="Karachi Express" value={stats.karachiOnlyCount.toString()} badge="Juices & Shakes" />
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <NaturaMetricCard label="In-Stock Rate" value={`${stats.stockRate}%`} badge="Inventory" />
                <NaturaMetricCard label="Hero Banners" value={stats.activeBanners.toString()} badge="Homepage" />
                <NaturaMetricCard label="Pending Orders" value={stats.pendingOrders.toString()} badge="Fulfillment" />
                <NaturaMetricCard label="Gross Revenue" value={rs(stats.totalRevenue)} badge="Orders Total" />
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <NaturaActionCard
                  title="Manage Products"
                  highlight={`${stats.totalProducts} Items`}
                  actionText="View catalog →"
                  onClick={() => setActiveTab('products')}
                />
                <NaturaActionCard
                  title="Categories Setup"
                  highlight={`${stats.totalCategories} Groups`}
                  actionText="Edit categories →"
                  onClick={() => setActiveTab('categories')}
                />
                <NaturaActionCard
                  title="Customer Orders"
                  highlight={`${orders.length} Placed`}
                  actionText="Review orders →"
                  onClick={() => setActiveTab('orders')}
                />
                <NaturaActionCard
                  title="Hero Banners"
                  highlight={`${stats.activeBanners} Live`}
                  actionText="Update sliders →"
                  onClick={() => setActiveTab('banners')}
                />
              </div>
            </div>
          );
}
