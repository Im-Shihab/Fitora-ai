import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Boxes, ClipboardList, Download, TicketPercent, TrendingUp, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBdt } from "@/features/catalog/catalog-data";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { adminCoupons, adminCustomers, exportCsv } from "@/features/cms/cms-data";
import { adminOrders, adminProducts } from "./admin-data";
import { AdminHeading, AdminKpiCard, AdminState } from "./admin-ui";

export function ReportsAdminPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const orders = useQuery({ queryKey: ["admin", "orders"], queryFn: ({ signal }) => adminOrders(signal) });
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: ({ signal }) => adminProducts(signal) });
  const customers = useQuery({ queryKey: ["admin", "customers"], queryFn: adminCustomers, enabled: mode.isSuccess && !mode.data, retry: 0 });
  const coupons = useQuery({ queryKey: ["admin", "coupons"], queryFn: ({ signal }) => adminCoupons(signal), enabled: mode.isSuccess && !mode.data, retry: 0 });

  function applyPreset(days: number | null) {
    if (!days) { setFrom(""); setTo(""); return; }
    const end = new Date();
    const start = new Date(end.getTime() - days * 86_400_000);
    setFrom(start.toISOString().slice(0, 10));
    setTo(end.toISOString().slice(0, 10));
  }

  const filteredOrders = useMemo(() => {
    const start = from ? Date.parse(from) : -Infinity;
    const end = to ? Date.parse(to + "T23:59:59.999Z") : Infinity;
    return (orders.data ?? []).filter(o => {
      const ts = Date.parse(o.created_at);
      return ts >= start && ts <= end;
    });
  }, [orders.data, from, to]);

  const paidTotal = filteredOrders.filter(o => o.payment_status === "paid" && o.status !== "cancelled").reduce((s, o) => s + o.total_bdt, 0);
  const grossTotal = filteredOrders.filter(o => o.status !== "cancelled").reduce((s, o) => s + o.total_bdt, 0);
  const totalVariants = (products.data ?? []).reduce((n, p) => n + p.product_variants.length, 0);
  const totalUnits = (products.data ?? []).reduce((n, p) => n + p.product_variants.reduce((s, v) => s + v.stock, 0), 0);

  return (
    <div className="admin-page">
      <AdminHeading title="Reports &amp; analytics" description="Filter real sales, inventory, customer, and coupon records and export safe CSV files." />

      <div className="adm-filter-card">
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
          From <input className="adm-select" type="date" value={from} onChange={e => setFrom(e.target.value)} />
        </label>
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600 }}>
          To <input className="adm-select" type="date" value={to} onChange={e => setTo(e.target.value)} />
        </label>
        <div className="admin-actions">
          <Button type="button" size="sm" variant="outline" onClick={() => applyPreset(7)}>Last 7d</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => applyPreset(30)}>Last 30d</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => applyPreset(90)}>Last 90d</Button>
          {(from || to) && <Button type="button" size="sm" variant="ghost" onClick={() => applyPreset(null)}>All time</Button>}
        </div>
      </div>

      <AdminState loading={orders.isPending || products.isPending} error={orders.error || products.error}>
        <div className="adm-kpi-grid-4">
          <AdminKpiCard label="Paid revenue" value={formatBdt(paidTotal)} sublabel={`Gross: ${formatBdt(grossTotal)}`} icon={TrendingUp} tone="good" />
          <AdminKpiCard label="Orders in range" value={filteredOrders.length} sublabel={`${filteredOrders.filter(o => o.status === "cancelled").length} cancelled`} icon={ClipboardList} tone="info" />
          <AdminKpiCard label="Inventory units" value={totalUnits} sublabel={`${totalVariants} SKUs across ${products.data?.length ?? 0} products`} icon={Boxes} tone="brand" />
          <AdminKpiCard label="Customers" value={customers.data?.length ?? "—"} sublabel={`${coupons.data?.reduce((s, c) => s + c.usage_count, 0) ?? 0} coupon uses`} icon={Users} tone="warn" />
        </div>
      </AdminState>

      <div className="admin-two-col">
        <section className="admin-panel adm-report-card">
          <div>
            <span className="adm-report-icon" aria-hidden="true"><ClipboardList size={17} /></span>
            <h2>Sales &amp; orders export</h2>
            <p className="admin-note">Order ID, status, payment method/status, total (BDT), and timestamp ({filteredOrders.length} rows).</p>
          </div>
          <Button variant="outline" disabled={!filteredOrders.length} onClick={() => exportCsv(
            `fitora-orders-${new Date().toISOString().slice(0, 10)}.csv`,
            ["Order_ID", "Status", "Payment_Method", "Payment_Status", "Total_BDT", "Created_At"],
            filteredOrders.map(o => [o.id, o.status, o.payment_method, o.payment_status, o.total_bdt, o.created_at]),
          )}><Download size={15} /> Export orders CSV</Button>
        </section>

        <section className="admin-panel adm-report-card">
          <div>
            <span className="adm-report-icon" aria-hidden="true"><Boxes size={17} /></span>
            <h2>Inventory export</h2>
            <p className="admin-note">Every variant SKU, price, stock quantity, and confirmation flag ({totalVariants} SKUs).</p>
          </div>
          <Button variant="outline" disabled={!products.data?.length} onClick={() => exportCsv(
            `fitora-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
            ["Product", "Brand", "SKU", "Size", "Color", "Price_BDT", "Stock", "Confirmed"],
            (products.data ?? []).flatMap(p => p.product_variants.map(v => [p.name, p.brand, v.sku, v.size, v.color, v.price_bdt, v.stock, v.stock_confirmed ? "Yes" : "No"])),
          )}><Download size={15} /> Export inventory CSV</Button>
        </section>

        <section className="admin-panel adm-report-card">
          <div>
            <span className="adm-report-icon" aria-hidden="true"><Users size={17} /></span>
            <h2>Customers export</h2>
            <p className="admin-note">Aggregated customer order counts and lifetime spend in BDT ({customers.data?.length ?? 0} rows).</p>
          </div>
          <Button variant="outline" disabled={!customers.data?.length} onClick={() => exportCsv(
            `fitora-customers-${new Date().toISOString().slice(0, 10)}.csv`,
            ["Name", "Phone", "Status", "Orders", "Total_Spent_BDT", "Joined"],
            (customers.data ?? []).map(c => [c.full_name ?? "", c.phone ?? "", c.account_status, c.order_count, c.total_spent_bdt, c.created_at]),
          )}><Download size={15} /> Export customers CSV</Button>
        </section>

        <section className="admin-panel adm-report-card">
          <div>
            <span className="adm-report-icon" aria-hidden="true"><TicketPercent size={17} /></span>
            <h2>Coupon performance export</h2>
            <p className="admin-note">Usage count, limits, discount rules, and status for all coupons ({coupons.data?.length ?? 0} rows).</p>
          </div>
          <Button variant="outline" disabled={!coupons.data?.length} onClick={() => exportCsv(
            `fitora-coupons-${new Date().toISOString().slice(0, 10)}.csv`,
            ["Code", "Type", "Value", "Min_Purchase_BDT", "Usage_Count", "Usage_Limit", "Active"],
            (coupons.data ?? []).map(c => [c.code, c.discount_type, c.discount_value, c.min_purchase_bdt, c.usage_count, c.usage_limit ?? "", c.is_active ? "Yes" : "No"]),
          )}><Download size={15} /> Export coupons CSV</Button>
        </section>
      </div>
    </div>
  );
}
