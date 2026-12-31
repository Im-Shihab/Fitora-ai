import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity, ArrowRight, Boxes, ClipboardList, Clock3, FileText, MessageCircle,
  Package, Plus, ShoppingBag, TicketPercent, TrendingUp, Users, Warehouse,
} from "lucide-react";
import { formatBdt, imageUrl } from "@/features/catalog/catalog-data";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { adminCustomers } from "@/features/cms/cms-data";
import { useStaffRole } from "@/features/auth/use-staff-role";
import {
  adminOrders, adminProducts, adminRecentMessages, adminRecentStaffActivity,
  adminTopProducts, lowStock,
} from "./admin-data";
import { AdminBadge, AdminEmpty, AdminHeading, AdminKpiCard, AdminState, statusTone } from "./admin-ui";

type ChartWindow = 14 | 30;

function shortDayLabel(isoDay: string) {
  const dt = new Date(`${isoDay}T00:00:00Z`);
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
}

function formatAxisTick(value: number) {
  if (value >= 1000) return `৳${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  return `৳${Math.round(value)}`;
}

export function DashboardPage() {
  const [chartDays, setChartDays] = useState<ChartWindow>(14);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const { role } = useStaffRole();

  const canReadCustomers = role === "super_admin" || role === "admin" || role === "order_manager";
  const canReadMessages = role === "super_admin" || role === "admin" || role === "order_manager" || role === "customer_support";
  const canReadActivity = role === "super_admin" || role === "admin";

  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const orders = useQuery({ queryKey: ["admin", "orders"], queryFn: ({ signal }) => adminOrders(signal) });
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: ({ signal }) => adminProducts(signal) });
  const stock = useQuery({ queryKey: ["admin", "low-stock"], queryFn: ({ signal }) => lowStock(signal) });
  const topProducts = useQuery({
    queryKey: ["admin", "top-products", 30],
    queryFn: ({ signal }) => adminTopProducts(30, signal),
    retry: 0,
  });
  const customers = useQuery({
    queryKey: ["admin", "customers"],
    queryFn: adminCustomers,
    enabled: mode.isSuccess && !mode.data && canReadCustomers,
    retry: 0,
  });
  const messages = useQuery({
    queryKey: ["admin", "recent-messages"],
    queryFn: ({ signal }) => adminRecentMessages(signal),
    enabled: mode.isSuccess && !mode.data && canReadMessages,
    retry: 0,
  });
  const activity = useQuery({
    queryKey: ["admin", "recent-activity"],
    queryFn: ({ signal }) => adminRecentStaffActivity(signal),
    enabled: mode.isSuccess && !mode.data && canReadActivity,
    retry: 0,
  });

  const stats = useMemo(() => {
    const allOrders = orders.data ?? [];
    const activeOrders = allOrders.filter(o => o.status !== "cancelled");
    const paidOrders = activeOrders.filter(o => o.payment_status === "paid");
    const paidRevenue = paidOrders.reduce((s, o) => s + Math.round(o.total_bdt * 100), 0) / 100;
    const grossRevenue = activeOrders.reduce((s, o) => s + Math.round(o.total_bdt * 100), 0) / 100;
    const pendingOrders = allOrders.filter(o => o.status === "pending").length;
    const deliveredOrders = allOrders.filter(o => o.status === "delivered").length;
    const cancelledOrders = allOrders.filter(o => o.status === "cancelled").length;
    const allProducts = products.data ?? [];
    const activeProducts = allProducts.filter(p => p.is_active).length;
    const unconfirmedCount = (stock.data ?? []).filter(v => !v.stock_confirmed).length;
    const lowStockCount = stock.data?.length ?? 0;
    return {
      paidRevenue,
      grossRevenue,
      totalOrders: allOrders.length,
      pendingOrders,
      deliveredOrders,
      cancelledOrders,
      activeProducts,
      totalProducts: allProducts.length,
      lowStockCount,
      unconfirmedCount,
    };
  }, [orders.data, products.data, stock.data]);

  const series = useMemo(() => {
    const buckets = new Map<string, { day: string; revenue: number; orders: number }>();
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    for (let i = chartDays - 1; i >= 0; i--) {
      const dt = new Date(today.getTime() - i * 86_400_000);
      const key = dt.toISOString().slice(0, 10);
      buckets.set(key, { day: key, revenue: 0, orders: 0 });
    }
    for (const order of orders.data ?? []) {
      if (order.status === "cancelled") continue;
      const key = order.created_at.slice(0, 10);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.revenue = (Math.round(bucket.revenue * 100) + Math.round(order.total_bdt * 100)) / 100;
        bucket.orders += 1;
      }
    }
    return [...buckets.values()];
  }, [orders.data, chartDays]);

  const periodTotals = useMemo(() => {
    const revenue = series.reduce((sum, item) => sum + Math.round(item.revenue * 100), 0) / 100;
    const count = series.reduce((sum, item) => sum + item.orders, 0);
    return { revenue, count };
  }, [series]);

  const maxRevenue = Math.max(0, ...series.map(d => d.revenue));
  const chartCeiling = maxRevenue > 0 ? Math.ceil(maxRevenue / 500) * 500 : 1000;
  const ticks = [0, chartCeiling / 2, chartCeiling];

  const productMetaByVariant = useMemo(() => {
    const map = new Map<string, { productId: string; img: string | null }>();
    for (const product of products.data ?? []) {
      const firstImg = [...product.product_images].sort((a, b) => a.sort_order - b.sort_order)[0]?.storage_path ?? null;
      const resolved = firstImg ? (imageUrl(firstImg) ?? null) : null;
      for (const variant of product.product_variants) {
        map.set(variant.id, { productId: product.id, img: resolved });
      }
    }
    return map;
  }, [products.data]);

  const recentFeed = useMemo(() => {
    const items: { id: string; title: string; detail: string; time: string; to: string; unread?: boolean }[] = [];
    for (const msg of messages.data ?? []) {
      items.push({
        id: `msg-${msg.id}`,
        title: msg.staff_read_at ? "Customer message" : "Unread customer message",
        detail: msg.body,
        time: msg.created_at,
        to: "/fitora/admin/messages",
        unread: !msg.staff_read_at,
      });
    }
    for (const log of activity.data ?? []) {
      items.push({
        id: `log-${log.id}`,
        title: log.action.replaceAll("_", " "),
        detail: `${log.entity_type}${log.entity_id ? ` · ${log.entity_id.slice(0, 8)}` : ""}`,
        time: log.created_at,
        to: "/fitora/admin/reports",
      });
    }
    return items.sort((a, b) => Date.parse(b.time) - Date.parse(a.time)).slice(0, 5);
  }, [messages.data, activity.data]);

  const hoveredBar = hoveredIdx !== null ? series[hoveredIdx] : null;
  const recentOrders = (orders.data ?? []).slice(0, 8);

  return (
    <div className="admin-page">
      <AdminHeading
        title="Overview"
        description="Live store metrics powered by Supabase orders, inventory, catalog, and customer records."
      />

      <AdminState
        loading={orders.isPending || products.isPending || stock.isPending}
        error={orders.error ?? products.error ?? stock.error}
        retry={() => {
          void orders.refetch();
          void products.refetch();
          void stock.refetch();
        }}
      >
        <div className="adm-kpi-grid">
          <AdminKpiCard
            label="Total revenue"
            value={formatBdt(stats.paidRevenue)}
            sublabel={`Gross non-cancelled: ${formatBdt(stats.grossRevenue)}`}
            icon={TrendingUp}
            tone="good"
            to="/fitora/admin/reports"
          />
          <AdminKpiCard
            label="Total orders"
            value={stats.totalOrders}
            sublabel={`${stats.deliveredOrders} delivered · ${stats.cancelledOrders} cancelled`}
            icon={ClipboardList}
            tone="info"
            to="/fitora/admin/orders"
          />
          <AdminKpiCard
            label="Total customers"
            value={customers.data ? customers.data.length : canReadCustomers ? "0" : "—"}
            sublabel={canReadCustomers ? "Registered customer profiles" : "Restricted to order staff"}
            icon={Users}
            tone="brand"
            to="/fitora/admin/customers"
          />
          <AdminKpiCard
            label="Total products"
            value={`${stats.activeProducts} / ${stats.totalProducts}`}
            sublabel="Active products in catalog"
            icon={Package}
            tone="brand"
            to="/fitora/admin/products"
          />
          <AdminKpiCard
            label="Pending orders"
            value={stats.pendingOrders}
            sublabel={stats.pendingOrders > 0 ? "Awaiting confirmation" : "All caught up"}
            icon={Clock3}
            tone="warn"
            to="/fitora/admin/orders"
          />
          <AdminKpiCard
            label="Low / unconfirmed stock"
            value={stats.lowStockCount}
            sublabel={stats.unconfirmedCount > 0 ? `${stats.unconfirmedCount} variants unconfirmed` : "Variants with 5 or fewer units"}
            icon={Boxes}
            tone={stats.lowStockCount > 0 ? "danger" : "good"}
            to="/fitora/admin/inventory"
          />
        </div>
      </AdminState>

      {/* Quick Actions (RBAC-filtered) */}
      <div className="adm-quick-actions" aria-label="Quick actions">
        {(role === "super_admin" || role === "admin" || role === "product_manager") && (
          <Link to="/fitora/admin/products/new" className="adm-quick-chip"><Plus size={14} /> Add product</Link>
        )}
        <Link to="/fitora/admin/orders" className="adm-quick-chip"><ClipboardList size={14} /> Manage orders</Link>
        {(role === "super_admin" || role === "admin" || role === "product_manager" || role === "inventory_manager") && (
          <Link to="/fitora/admin/inventory" className="adm-quick-chip"><Warehouse size={14} /> Confirm inventory</Link>
        )}
        {(role === "super_admin" || role === "admin") && (
          <Link to="/fitora/admin/coupons" className="adm-quick-chip"><TicketPercent size={14} /> Coupons</Link>
        )}
        {(role === "super_admin" || role === "admin") && (
          <Link to="/fitora/admin/cms" className="adm-quick-chip"><FileText size={14} /> Website CMS</Link>
        )}
      </div>

      {/* Row 1: Revenue Analytics Chart + Top-Selling Products */}
      <div className="adm-dash-row">
        <section className="admin-panel" aria-labelledby="rev-chart-title">
          <div className="adm-panel-head">
            <div>
              <div className="adm-panel-title-row">
                <h2 id="rev-chart-title">Sales — last {chartDays} days</h2>
                <span className="adm-summary-pill">
                  {formatBdt(periodTotals.revenue)} · {periodTotals.count} {periodTotals.count === 1 ? "order" : "orders"}
                </span>
              </div>
              <p className="admin-note">Daily non-cancelled order revenue from Supabase.</p>
            </div>
            <div className="admin-actions">
              <div className="adm-chart-range" role="group" aria-label="Chart date range">
                <button type="button" aria-pressed={chartDays === 14} onClick={() => setChartDays(14)}>14d</button>
                <button type="button" aria-pressed={chartDays === 30} onClick={() => setChartDays(30)}>30d</button>
              </div>
              <Link to="/fitora/admin/reports" className="adm-soft-link">
                Full reports <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          <div className="adm-chart-wrap" onMouseLeave={() => setHoveredIdx(null)}>
            {hoveredBar && (
              <div className="adm-chart-tooltip" role="status">
                <strong>{shortDayLabel(hoveredBar.day)}</strong>
                {formatBdt(hoveredBar.revenue)} · {hoveredBar.orders} {hoveredBar.orders === 1 ? "order" : "orders"}
              </div>
            )}
            <svg className="adm-chart-svg" viewBox="0 0 600 220" role="img" aria-label={`Sales bar chart for the last ${chartDays} days`}>
              {ticks.map(tick => {
                const y = 186 - (tick / chartCeiling) * 150;
                return (
                  <g key={tick}>
                    <line x1={48} x2={588} y1={y} y2={y} stroke="var(--adm-line)" strokeDasharray={tick === 0 ? undefined : "4 4"} />
                    <text x={42} y={y + 4} textAnchor="end" fontSize="10" fill="var(--adm-subtle)">
                      {formatAxisTick(tick)}
                    </text>
                  </g>
                );
              })}
              {series.map((point, idx) => {
                const slot = 532 / series.length;
                const barW = Math.max(6, Math.min(24, slot * 0.62));
                const x = 52 + idx * slot + (slot - barW) / 2;
                const h = point.revenue > 0 ? Math.max(4, (point.revenue / chartCeiling) * 150) : 2;
                const y = 186 - h;
                const showTick = chartDays === 14 ? idx % 2 === 0 || idx === series.length - 1 : idx % 5 === 0 || idx === series.length - 1;
                const isActive = hoveredIdx === idx;
                return (
                  <g
                    key={point.day}
                    tabIndex={0}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onFocus={() => setHoveredIdx(idx)}
                    onBlur={() => setHoveredIdx(null)}
                    aria-label={`${shortDayLabel(point.day)}: ${formatBdt(point.revenue)}, ${point.orders} orders`}
                  >
                    <rect x={52 + idx * slot} y={24} width={slot} height={172} fill="transparent" />
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx={3}
                      className={`adm-chart-bar${isActive ? " is-active" : ""}`}
                      fill={point.revenue > 0 ? "var(--adm-brand)" : "var(--adm-line)"}
                      opacity={point.revenue > 0 ? (isActive ? 1 : 0.86) : 0.7}
                    />
                    {showTick && (
                      <text
                        x={x + barW / 2}
                        y={206}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight={isActive ? 700 : 500}
                        fill={isActive ? "var(--adm-brand)" : "var(--adm-subtle)"}
                      >
                        {shortDayLabel(point.day)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
            {periodTotals.count === 0 && (
              <p className="admin-note" style={{ textAlign: "center", marginTop: 4 }}>
                No non-cancelled orders recorded in the last {chartDays} days.
              </p>
            )}
          </div>
        </section>

        <section className="admin-panel" aria-labelledby="top-products-title">
          <div className="adm-panel-head">
            <div>
              <h2 id="top-products-title">Top-selling products</h2>
              <p className="admin-note">Last 30 days by order revenue.</p>
            </div>
            <Link to="/fitora/admin/products" className="adm-text-link">All products</Link>
          </div>
          <AdminState loading={topProducts.isPending} error={topProducts.error} retry={() => void topProducts.refetch()}>
            {!topProducts.data?.length ? (
              <AdminEmpty>No product sales recorded in the last 30 days.</AdminEmpty>
            ) : (
              <div className="adm-rank-list">
                {topProducts.data.map((item, idx) => {
                  const meta = item.variant_id ? productMetaByVariant.get(item.variant_id) : undefined;
                  const target = meta?.productId ? `/fitora/admin/products/${meta.productId}/edit` : "/fitora/admin/products";
                  return (
                    <Link key={item.key} to={target} className="adm-rank-row">
                      <span className={`adm-rank-num${idx === 0 ? " is-top" : ""}`}>#{idx + 1}</span>
                      {meta?.img ? (
                        <img src={meta.img} alt="" className="adm-rank-thumb" loading="lazy" />
                      ) : (
                        <span className="adm-rank-thumb" aria-hidden="true"><ShoppingBag size={14} /></span>
                      )}
                      <div className="adm-rank-info">
                        <strong>{item.product_name}</strong>
                        <span>{item.quantity} {item.quantity === 1 ? "pc" : "pcs"} sold</span>
                      </div>
                      <span className="adm-rank-amt">{formatBdt(item.revenue_bdt)}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </AdminState>
        </section>
      </div>

      {/* Row 2: Recent Orders + Recent Activity */}
      <div className="adm-dash-row">
        <section className="admin-panel" aria-labelledby="recent-orders-title">
          <div className="adm-panel-head">
            <div>
              <h2 id="recent-orders-title">Recent orders</h2>
              <p className="admin-note">Latest orders placed on your store.</p>
            </div>
            <Link to="/fitora/admin/orders" className="adm-text-link">
              All orders <ArrowRight size={13} />
            </Link>
          </div>
          <AdminState loading={orders.isPending} error={orders.error} retry={() => void orders.refetch()}>
            {!recentOrders.length ? (
              <AdminEmpty>No orders placed yet. Once customers check out, recent orders will appear here.</AdminEmpty>
            ) : (
              <>
                <div className="admin-table-wrap adm-desktop-orders">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Status</th>
                        <th>Payment</th>
                        <th>Total</th>
                        <th>Placed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map(order => (
                        <tr key={order.id}>
                          <td><Link to={`/fitora/admin/orders/${order.id}`}>#{order.id.slice(0, 8)}</Link></td>
                          <td><AdminBadge tone={statusTone(order.status)}>{order.status}</AdminBadge></td>
                          <td><AdminBadge tone={statusTone(order.payment_status)}>{order.payment_status}</AdminBadge></td>
                          <td className="tabular font-semibold">{formatBdt(order.total_bdt)}</td>
                          <td className="tabular">{new Date(order.created_at).toLocaleString("en-BD", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="adm-mobile-orders">
                  {recentOrders.map(order => (
                    <Link key={order.id} to={`/fitora/admin/orders/${order.id}`} className="adm-order-card">
                      <div className="adm-order-card-row"><span>Order</span><strong>#{order.id.slice(0, 8)}</strong></div>
                      <div className="adm-order-card-row"><span>Status</span><AdminBadge tone={statusTone(order.status)}>{order.status}</AdminBadge></div>
                      <div className="adm-order-card-row"><span>Total</span><strong className="tabular">{formatBdt(order.total_bdt)}</strong></div>
                      <div className="adm-order-card-row"><span>Placed</span><span>{new Date(order.created_at).toLocaleDateString("en-BD")}</span></div>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </AdminState>
        </section>

        <section className="admin-panel" aria-labelledby="recent-activity-title">
          <div className="adm-panel-head">
            <div>
              <h2 id="recent-activity-title">Recent activity</h2>
              <p className="admin-note">Customer messages and staff logs.</p>
            </div>
            {canReadMessages && <Link to="/fitora/admin/messages" className="adm-text-link">Inbox <ArrowRight size={13} /></Link>}
          </div>
          {!recentFeed.length ? (
            <AdminEmpty>
              <Activity size={18} style={{ margin: "0 auto 6px", display: "block", color: "var(--adm-subtle)" }} />
              No recent customer messages or staff activity yet.
            </AdminEmpty>
          ) : (
            <div className="adm-activity-list">
              {recentFeed.map(item => (
                <Link key={item.id} to={item.to} className="adm-activity-card">
                  <div className="adm-activity-head">
                    <strong style={{ display: "inline-flex", alignItems: "center", gap: 6, textTransform: "capitalize" }}>
                      {item.unread ? <MessageCircle size={13} color="var(--adm-brand)" /> : <Activity size={13} color="var(--adm-muted)" />}
                      {item.title}
                    </strong>
                    <span className="adm-activity-time">{new Date(item.time).toLocaleDateString("en-BD")}</span>
                  </div>
                  <p>{item.detail}</p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Row 3: Low & Unconfirmed Stock Alerts */}
      <section className="admin-section" aria-labelledby="stock-alerts-title">
        <div className="admin-section-head">
          <div>
            <h2 id="stock-alerts-title">Low &amp; unconfirmed stock</h2>
            <p className="admin-note">Active product variants that need inventory confirmation or restocking (5 units or fewer).</p>
          </div>
          <Link to="/fitora/admin/inventory" className="adm-soft-link">
            Open inventory <ArrowRight size={13} />
          </Link>
        </div>
        <AdminState loading={stock.isPending} error={stock.error} retry={() => void stock.refetch()}>
          {!stock.data?.length ? (
            <AdminEmpty>All active variants are confirmed and stocked above 5 units.</AdminEmpty>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Variant</th>
                    <th>Stock</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {stock.data.slice(0, 8).map(variant => {
                    const status = !variant.stock_confirmed
                      ? { label: "Unconfirmed", tone: "warn" as const }
                      : variant.stock === 0
                        ? { label: "Out of stock", tone: "danger" as const }
                        : { label: "Low stock", tone: "warn" as const };
                    return (
                      <tr key={variant.id}>
                        <td style={{ fontWeight: 600 }}>{variant.products.name}</td>
                        <td><code>{variant.sku}</code></td>
                        <td>{variant.size} / {variant.color}</td>
                        <td className="tabular">{variant.stock}</td>
                        <td><AdminBadge tone={status.tone}>{status.label}</AdminBadge></td>
                        <td>
                          <Link to={`/fitora/admin/products/${variant.product_id}/edit`}>
                            Manage <ArrowRight size={13} className="inline" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </AdminState>
      </section>
    </div>
  );
}
