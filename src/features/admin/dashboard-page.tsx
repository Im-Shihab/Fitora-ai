import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Boxes, ClipboardList, Package, TrendingUp, Users } from "lucide-react";
import { formatBdt } from "@/features/catalog/catalog-data";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { adminCustomers } from "@/features/cms/cms-data";
import { useStaffRole } from "@/features/auth/use-staff-role";
import { adminOrders, adminProducts, lowStock } from "./admin-data";
import { AdminEmpty, AdminHeading, AdminState } from "./admin-ui";

type RangeKey = "7d" | "30d" | "90d" | "all";
const ranges: { key: RangeKey; label: string; days: number | null }[] = [
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "90d", label: "Last 90 days", days: 90 },
  { key: "all", label: "All time", days: null },
];

export function DashboardPage() {
  const [range, setRange] = useState<RangeKey>("30d");
  const { role } = useStaffRole();
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const orders = useQuery({ queryKey: ["admin", "orders"], queryFn: ({ signal }) => adminOrders(signal) });
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: ({ signal }) => adminProducts(signal) });
  const stock = useQuery({ queryKey: ["admin", "low-stock"], queryFn: ({ signal }) => lowStock(signal) });
  const customers = useQuery({
    queryKey: ["admin", "customers"],
    queryFn: adminCustomers,
    enabled: mode.isSuccess && !mode.data && (role === "super_admin" || role === "admin" || role === "order_manager"),
    retry: 0,
  });

  const filteredOrders = useMemo(() => {
    const list = orders.data ?? [];
    const days = ranges.find(r => r.key === range)?.days;
    if (!days) return list;
    const cutoff = Date.now() - days * 86_400_000;
    return list.filter(o => Date.parse(o.created_at) >= cutoff);
  }, [orders.data, range]);

  const stats = useMemo(() => {
    const activeOrders = filteredOrders.filter(o => o.status !== "cancelled");
    const paidOrders = activeOrders.filter(o => o.payment_status === "paid");
    const paidRevenue = paidOrders.reduce((s, o) => s + Math.round(o.total_bdt * 100), 0) / 100;
    const grossRevenue = activeOrders.reduce((s, o) => s + Math.round(o.total_bdt * 100), 0) / 100;
    const pending = filteredOrders.filter(o => o.status === "pending").length;
    const delivered = filteredOrders.filter(o => o.status === "delivered").length;
    const cancelled = filteredOrders.filter(o => o.status === "cancelled").length;
    const allProducts = products.data ?? [];
    const activeProducts = allProducts.filter(p => p.is_active).length;
    const outOfStock = allProducts.reduce((n, p) => n + p.product_variants.filter(v => !v.stock_confirmed || v.stock === 0).length, 0);
    return { paidRevenue, grossRevenue, pending, delivered, cancelled, totalProducts: allProducts.length, activeProducts, outOfStock };
  }, [filteredOrders, products.data]);

  const dailyBuckets = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of filteredOrders) {
      if (o.status === "cancelled") continue;
      const day = o.created_at.slice(0, 10);
      map.set(day, (map.get(day) ?? 0) + o.total_bdt);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-14);
  }, [filteredOrders]);

  const maxBucket = Math.max(1, ...dailyBuckets.map(([, v]) => v));

  return <div className="admin-page">
    <AdminHeading
      title="Dashboard"
      description="Live business overview powered by Supabase orders, inventory, catalog, and customer records."
      action={<div className="admin-actions">
        {ranges.map(item => (
          <button key={item.key} type="button" className="admin-tab" aria-pressed={range === item.key} onClick={() => setRange(item.key)}>
            {item.label}
          </button>
        ))}
      </div>}
    />

    <AdminState loading={orders.isPending} error={orders.error} retry={() => void orders.refetch()}>
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card"><span><TrendingUp size={15} /> Paid revenue</span><strong>{formatBdt(stats.paidRevenue)}</strong><small>Gross non-cancelled: {formatBdt(stats.grossRevenue)}</small></div>
        <div className="admin-kpi-card"><span><ClipboardList size={15} /> Orders</span><strong>{filteredOrders.length}</strong><small>{stats.pending} pending · {stats.delivered} delivered · {stats.cancelled} cancelled</small></div>
        <div className="admin-kpi-card"><span><Users size={15} /> Customers</span><strong>{customers.data ? customers.data.length : "—"}</strong><small>{customers.isError ? "Apply CMS migration to load" : "Registered profiles"}</small></div>
        <div className="admin-kpi-card"><span><Package size={15} /> Catalog</span><strong>{stats.activeProducts} / {stats.totalProducts}</strong><small>{stats.outOfStock} variants unavailable or unconfirmed</small></div>
      </div>
    </AdminState>

    <div className="admin-two-col">
      <section className="admin-panel">
        <h2>Revenue trend</h2>
        <p className="admin-note">Daily non-cancelled order totals ({ranges.find(r => r.key === range)?.label.toLowerCase()}).</p>
        {!dailyBuckets.length ? <AdminEmpty>No order activity in this period.</AdminEmpty> : (
          <svg className="admin-chart" viewBox="0 0 420 160" role="img" aria-label="Revenue trend bar chart">
            {dailyBuckets.map(([day, total], idx) => {
              const barW = Math.max(8, Math.floor(380 / dailyBuckets.length) - 6);
              const x = 20 + idx * (barW + 6);
              const h = Math.max(4, Math.round((total / maxBucket) * 115));
              return <g key={day}>
                <rect x={x} y={130 - h} width={barW} height={h} rx={3} fill="var(--brand)" opacity={0.9}>
                  <title>{day}: {formatBdt(total)}</title>
                </rect>
                {(dailyBuckets.length <= 7 || idx % 2 === 0) && (
                  <text x={x + barW / 2} y={148} textAnchor="middle" fontSize="9" fill="var(--muted)">{day.slice(5)}</text>
                )}
              </g>;
            })}
          </svg>
        )}
      </section>

      <section className="admin-panel">
        <h2>Recent orders</h2>
        <AdminState loading={orders.isPending} error={orders.error} retry={() => void orders.refetch()}>
          {!filteredOrders.length ? <AdminEmpty>No orders yet in this date range.</AdminEmpty> : (
            <div className="admin-order-list">
              {filteredOrders.slice(0, 6).map(o => (
                <Link key={o.id} to={`/fitora/admin/orders/${o.id}`}>
                  <span>#{o.id.slice(0, 8)} · <span className="admin-badge">{o.status}</span></span>
                  <strong>{formatBdt(o.total_bdt)}</strong>
                  <ArrowRight size={15} />
                </Link>
              ))}
            </div>
          )}
        </AdminState>
      </section>
    </div>

    <section className="admin-section">
      <div className="admin-section-head">
        <div><h2><Boxes size={18} className="inline mr-1" /> Low & unconfirmed stock</h2><p className="admin-note">Active product variants with 5 or fewer units.</p></div>
        <Link to="/fitora/admin/inventory">Open inventory <ArrowRight size={14} className="inline" /></Link>
      </div>
      <AdminState loading={stock.isPending} error={stock.error} retry={() => void stock.refetch()}>
        {!stock.data?.length ? <AdminEmpty>No low-stock variants.</AdminEmpty> : (
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Product</th><th>SKU</th><th>Variant</th><th>Stock</th><th></th></tr></thead>
            <tbody>{stock.data.slice(0, 10).map(v => <tr key={v.id}><td>{v.products.name}</td><td><code>{v.sku}</code></td><td>{v.size} / {v.color}</td><td>{v.stock}</td>
              <td><Link to={`/fitora/admin/products/${v.product_id}/edit`}>Manage <ArrowRight size={14} className="inline" /></Link></td></tr>)}</tbody></table></div>
        )}
      </AdminState>
    </section>
  </div>;
}
