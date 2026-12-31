import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatBdt } from "@/features/catalog/catalog-data";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { adminCoupons, adminCustomers, exportCsv } from "@/features/cms/cms-data";
import { adminOrders, adminProducts } from "./admin-data";
import { AdminHeading, AdminState } from "./admin-ui";

export function ReportsAdminPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const orders = useQuery({ queryKey: ["admin", "orders"], queryFn: ({ signal }) => adminOrders(signal) });
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: ({ signal }) => adminProducts(signal) });
  const customers = useQuery({ queryKey: ["admin", "customers"], queryFn: adminCustomers, enabled: mode.isSuccess && !mode.data, retry: 0 });
  const coupons = useQuery({ queryKey: ["admin", "coupons"], queryFn: ({ signal }) => adminCoupons(signal), enabled: mode.isSuccess && !mode.data, retry: 0 });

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

  return <div className="admin-page">
    <AdminHeading title="Reports & analytics" description="Export real sales, inventory, customer, and coupon reports as CSV." />
    <div className="admin-toolbar">
      <label className="admin-filter">From <input className="rounded border border-line bg-background px-2 py-2" type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label className="admin-filter">To <input className="rounded border border-line bg-background px-2 py-2" type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
    </div>

    <AdminState loading={orders.isPending || products.isPending} error={orders.error || products.error}>
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card"><span>Paid revenue</span><strong>{formatBdt(paidTotal)}</strong><small>Gross: {formatBdt(grossTotal)}</small></div>
        <div className="admin-kpi-card"><span>Orders in range</span><strong>{filteredOrders.length}</strong><small>{filteredOrders.filter(o => o.status === "cancelled").length} cancelled</small></div>
        <div className="admin-kpi-card"><span>Inventory units</span><strong>{totalUnits}</strong><small>{totalVariants} SKUs across {products.data?.length ?? 0} products</small></div>
        <div className="admin-kpi-card"><span>Customers</span><strong>{customers.data?.length ?? "—"}</strong><small>{coupons.data?.reduce((s, c) => s + c.usage_count, 0) ?? 0} coupon uses</small></div>
      </div>
    </AdminState>

    <div className="admin-two-col">
      <section className="admin-panel">
        <h2>Sales & orders export</h2>
        <p className="admin-note">Includes order ID, status, payment method/status, total (BDT), and timestamp.</p>
        <Button className="mt-3" variant="outline" disabled={!filteredOrders.length} onClick={() => exportCsv(
          `fitora-orders-${new Date().toISOString().slice(0, 10)}.csv`,
          ["Order_ID", "Status", "Payment_Method", "Payment_Status", "Total_BDT", "Created_At"],
          filteredOrders.map(o => [o.id, o.status, o.payment_method, o.payment_status, o.total_bdt, o.created_at]),
        )}><Download size={15} /> Export orders CSV</Button>
      </section>
      <section className="admin-panel">
        <h2>Inventory export</h2>
        <p className="admin-note">Exports every product variant SKU, price, stock quantity, and confirmation flag.</p>
        <Button className="mt-3" variant="outline" disabled={!products.data?.length} onClick={() => exportCsv(
          `fitora-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
          ["Product", "Brand", "SKU", "Size", "Color", "Price_BDT", "Stock", "Confirmed"],
          (products.data ?? []).flatMap(p => p.product_variants.map(v => [p.name, p.brand, v.sku, v.size, v.color, v.price_bdt, v.stock, v.stock_confirmed ? "Yes" : "No"])),
        )}><Download size={15} /> Export inventory CSV</Button>
      </section>
      <section className="admin-panel">
        <h2>Customers export</h2>
        <p className="admin-note">Aggregated customer order counts and lifetime spend (BDT).</p>
        <Button className="mt-3" variant="outline" disabled={!customers.data?.length} onClick={() => exportCsv(
          `fitora-customers-${new Date().toISOString().slice(0, 10)}.csv`,
          ["Name", "Phone", "Status", "Orders", "Total_Spent_BDT", "Joined"],
          (customers.data ?? []).map(c => [c.full_name ?? "", c.phone ?? "", c.account_status, c.order_count, c.total_spent_bdt, c.created_at]),
        )}><Download size={15} /> Export customers CSV</Button>
      </section>
      <section className="admin-panel">
        <h2>Coupon performance export</h2>
        <p className="admin-note">Usage count, limits, discount rules, and status for all coupons.</p>
        <Button className="mt-3" variant="outline" disabled={!coupons.data?.length} onClick={() => exportCsv(
          `fitora-coupons-${new Date().toISOString().slice(0, 10)}.csv`,
          ["Code", "Type", "Value", "Min_Purchase_BDT", "Usage_Count", "Usage_Limit", "Active"],
          (coupons.data ?? []).map(c => [c.code, c.discount_type, c.discount_value, c.min_purchase_bdt, c.usage_count, c.usage_limit ?? "", c.is_active ? "Yes" : "No"]),
        )}><Download size={15} /> Export coupons CSV</Button>
      </section>
    </div>
  </div>;
}
