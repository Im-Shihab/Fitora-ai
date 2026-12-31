import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertTriangle, Boxes, CheckSquare, Download, PackageX, Warehouse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { adminInventoryMovements, exportCsv, logStaffAction } from "@/features/cms/cms-data";
import { adminProducts, saveBulkVariantStock, saveVariantStock } from "./admin-data";
import {
  AdminBadge, AdminConfirmDialog, AdminEmpty, AdminHeading, AdminKpiCard,
  AdminSearchInput, AdminState, AdminStatusTabs, useAdminRefresh,
} from "./admin-ui";

type FilterMode = "all" | "unconfirmed" | "low" | "out";

export function InventoryAdminPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkQty, setBulkQty] = useState("");
  const [bulkSuccess, setBulkSuccess] = useState("");
  const [editing, setEditing] = useState<{ productId: string; variantId: string; sku: string; stock: string } | null>(null);
  const refresh = useAdminRefresh();
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: ({ signal }) => adminProducts(signal) });
  const movements = useQuery({
    queryKey: ["admin", "inventory-movements"],
    queryFn: ({ signal }) => adminInventoryMovements(signal),
    enabled: mode.isSuccess && !mode.data,
    retry: 0,
  });

  const allEntries = useMemo(
    () => (products.data ?? []).flatMap(p => p.product_variants.map(v => ({ product: p, variant: v }))),
    [products.data],
  );

  const counts = useMemo(() => ({
    all: allEntries.length,
    unconfirmed: allEntries.filter(({ variant }) => !variant.stock_confirmed).length,
    low: allEntries.filter(({ variant }) => variant.stock_confirmed && variant.stock > 0 && variant.stock <= 5).length,
    out: allEntries.filter(({ variant }) => variant.stock_confirmed && variant.stock === 0).length,
  }), [allEntries]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEntries.filter(({ product, variant }) => {
      if (q && !`${product.name} ${variant.sku} ${variant.color} ${variant.size}`.toLowerCase().includes(q)) return false;
      if (filter === "low") return variant.stock_confirmed && variant.stock > 0 && variant.stock <= 5;
      if (filter === "out") return variant.stock_confirmed && variant.stock === 0;
      if (filter === "unconfirmed") return !variant.stock_confirmed;
      return true;
    });
  }, [allEntries, search, filter]);

  const visibleIds = useMemo(() => rows.map(r => r.variant.id), [rows]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selectedIds.includes(id));

  function toggleOne(id: string) {
    setBulkSuccess("");
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }
  function toggleAllVisible() {
    setBulkSuccess("");
    setSelectedIds(prev =>
      allVisibleSelected ? prev.filter(id => !visibleIds.includes(id)) : [...new Set([...prev, ...visibleIds])]
    );
  }
  function selectAllUnconfirmed() {
    setBulkSuccess("");
    setSelectedIds(allEntries.filter(({ variant }) => !variant.stock_confirmed).map(({ variant }) => variant.id));
  }

  const parsedBulkQty = bulkQty.trim() === "" ? NaN : Number(bulkQty);
  const validBulkQty = Number.isInteger(parsedBulkQty) && parsedBulkQty >= 0;

  const bulkUpdate = useMutation({
    mutationFn: async () => {
      if (!validBulkQty) throw new Error("Enter a nonnegative whole number for stock.");
      const updated = await saveBulkVariantStock(selectedIds, parsedBulkQty);
      void logStaffAction("bulk_stock_adjusted", "product_variant", `${updated}_skus`, { count: updated, stock: parsedBulkQty });
      return updated;
    },
    onSuccess: (updated) => {
      setBulkSuccess(`Confirmed stock = ${parsedBulkQty} for ${updated} SKU${updated === 1 ? "" : "s"}.`);
      setSelectedIds([]);
      setBulkQty("");
      refresh();
    },
  });

  const updateStock = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      const qty = Number(editing.stock);
      if (!Number.isInteger(qty) || qty < 0) throw new Error("Enter a nonnegative integer quantity.");
      await saveVariantStock(editing.productId, editing.variantId, qty);
      void logStaffAction("stock_adjusted", "product_variant", editing.variantId, { sku: editing.sku, stock: qty });
    },
    onSuccess: () => { setEditing(null); refresh(); },
  });

  function downloadCsv() {
    exportCsv(
      `fitora-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Product", "SKU", "Size", "Color", "Price_BDT", "Stock", "Confirmed"],
      rows.map(({ product, variant }) => [product.name, variant.sku, variant.size, variant.color, variant.price_bdt, variant.stock, variant.stock_confirmed ? "Yes" : "No"]),
    );
  }

  return (
    <div className="admin-page">
      <AdminHeading
        title="Inventory"
        description="Track variant SKUs, bulk-confirm stock counts in one click, review low/out-of-stock alerts, and audit stock movements."
        action={
          <div className="admin-actions">
            {counts.unconfirmed > 0 && (
              <Button variant="outline" onClick={selectAllUnconfirmed}>
                <CheckSquare size={15} /> Select unconfirmed ({counts.unconfirmed})
              </Button>
            )}
            <Button variant="outline" onClick={downloadCsv} disabled={!rows.length}><Download size={15} /> Export CSV</Button>
          </div>
        }
      />

      <div className="adm-kpi-grid-4">
        <AdminKpiCard label="Total SKUs" value={counts.all} icon={Warehouse} tone="brand" />
        <AdminKpiCard label="Needs confirmation" value={counts.unconfirmed} icon={AlertTriangle} tone="warn" />
        <AdminKpiCard label="Low stock (1–5)" value={counts.low} icon={Boxes} tone="info" />
        <AdminKpiCard label="Out of stock" value={counts.out} icon={PackageX} tone="danger" />
      </div>

      <div className="adm-filter-card">
        <AdminSearchInput value={search} onChange={setSearch} placeholder="Search SKU, product, color, size…" ariaLabel="Search inventory" />
      </div>

      <AdminStatusTabs<FilterMode>
        active={filter}
        onChange={setFilter}
        ariaLabel="Filter inventory by stock status"
        items={[
          { key: "all", label: "All SKUs", count: counts.all },
          { key: "unconfirmed", label: "Needs confirmation", count: counts.unconfirmed },
          { key: "low", label: "Low stock (1–5)", count: counts.low },
          { key: "out", label: "Out of stock", count: counts.out },
        ]}
      />

      {bulkSuccess && <p className="admin-note" role="status" style={{ color: "var(--adm-good)", marginBottom: 10 }}>{bulkSuccess}</p>}

      {selectedIds.length > 0 && (
        <div className="admin-bulk-bar" role="region" aria-label="Bulk stock update">
          <strong>{selectedIds.length} SKU{selectedIds.length === 1 ? "" : "s"} selected</strong>
          <Input
            type="number"
            min="0"
            step="1"
            value={bulkQty}
            onChange={e => setBulkQty(e.target.value)}
            placeholder="Stock qty (e.g. 10)"
            aria-label="Bulk confirmed stock quantity"
            style={{ width: 150, height: 34, background: "var(--adm-surface)" }}
          />
          <AdminConfirmDialog
            title={`Update ${selectedIds.length} SKU${selectedIds.length === 1 ? "" : "s"}?`}
            description={`Set confirmed stock to ${validBulkQty ? parsedBulkQty : "—"} pcs for all ${selectedIds.length} selected product variants and mark them ready for Cash on Delivery ordering.`}
            confirmLabel={bulkUpdate.isPending ? "Updating…" : `Confirm ${validBulkQty ? parsedBulkQty : ""} pcs`}
            destructive={false}
            disabled={!validBulkQty || bulkUpdate.isPending}
            onConfirm={() => bulkUpdate.mutate()}
            trigger={<Button type="button" size="sm" disabled={!validBulkQty || bulkUpdate.isPending}>Apply stock to selected</Button>}
          />
          <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedIds([])}>Clear</Button>
          {bulkUpdate.error && <span className="admin-error" role="alert">{bulkUpdate.error.message}</span>}
        </div>
      )}

      {editing && (
        <form className="admin-panel admin-form" onSubmit={e => { e.preventDefault(); updateStock.mutate(); }}>
          <h3>Adjust stock · <code>{editing.sku}</code></h3>
          <p className="admin-note">Saving confirms this exact stock count in Postgres and logs an inventory movement.</p>
          <label>Confirmed stock quantity<Input type="number" min="0" step="1" required value={editing.stock} onChange={e => setEditing({ ...editing, stock: e.target.value })} /></label>
          {updateStock.error && <p className="admin-error" role="alert">{updateStock.error.message}</p>}
          <div className="admin-actions">
            <Button type="submit" disabled={updateStock.isPending}>{updateStock.isPending ? "Saving…" : "Confirm stock"}</Button>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </form>
      )}

      <AdminState loading={products.isPending} error={products.error} retry={() => void products.refetch()}>
        {!rows.length ? <AdminEmpty>No matching variants found.</AdminEmpty> : (
          <>
            <div className="admin-table-wrap adm-desktop-orders">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: 36 }}>
                      <input type="checkbox" aria-label="Select all visible SKUs" checked={allVisibleSelected} onChange={toggleAllVisible} />
                    </th>
                    <th>Product</th><th>SKU</th><th>Variant</th><th>Stock</th><th>Status</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ product, variant }) => (
                    <tr key={variant.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${variant.sku}`}
                          checked={selectedIds.includes(variant.id)}
                          onChange={() => toggleOne(variant.id)}
                        />
                      </td>
                      <td><Link to={`/fitora/admin/products/${product.id}/edit`}>{product.name}</Link></td>
                      <td><code>{variant.sku}</code></td>
                      <td>{variant.size} / {variant.color}</td>
                      <td className="tabular font-semibold">{variant.stock}</td>
                      <td>
                        <AdminBadge tone={!variant.stock_confirmed ? "warn" : variant.stock === 0 ? "danger" : variant.stock <= 5 ? "warn" : "good"}>
                          {!variant.stock_confirmed ? "Unconfirmed" : variant.stock === 0 ? "Out of stock" : variant.stock <= 5 ? "Low stock" : "In stock"}
                        </AdminBadge>
                      </td>
                      <td><Button size="sm" variant="outline" onClick={() => setEditing({ productId: product.id, variantId: variant.id, sku: variant.sku, stock: String(variant.stock) })}>Adjust</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="adm-mobile-orders">
              {rows.map(({ product, variant }) => (
                <div key={variant.id} className="adm-order-card">
                  <div className="adm-order-card-row">
                    <label className="admin-checkbox" style={{ fontWeight: 600 }}>
                      <input type="checkbox" checked={selectedIds.includes(variant.id)} onChange={() => toggleOne(variant.id)} />
                      <span>{product.name}</span>
                    </label>
                    <AdminBadge tone={!variant.stock_confirmed ? "warn" : variant.stock === 0 ? "danger" : variant.stock <= 5 ? "warn" : "good"}>
                      {!variant.stock_confirmed ? "Unconfirmed" : variant.stock === 0 ? "Out of stock" : variant.stock <= 5 ? "Low stock" : "In stock"}
                    </AdminBadge>
                  </div>
                  <div className="adm-order-card-row"><span>SKU</span><code>{variant.sku}</code></div>
                  <div className="adm-order-card-row"><span>Variant</span><span>{variant.size} / {variant.color}</span></div>
                  <div className="adm-order-card-row"><span>Stock</span><strong className="tabular">{variant.stock}</strong></div>
                  <Button size="sm" variant="outline" onClick={() => setEditing({ productId: product.id, variantId: variant.id, sku: variant.sku, stock: String(variant.stock) })}>Adjust stock</Button>
                </div>
              ))}
            </div>
          </>
        )}
      </AdminState>

      {!mode.data && (
        <section className="admin-section" style={{ marginTop: 18 }}>
          <h2>Movement history</h2>
          <AdminState loading={movements.isPending} error={movements.error}>
            {!movements.data?.length ? <AdminEmpty>No stock movements recorded yet.</AdminEmpty> : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>When</th><th>Product / SKU</th><th>Delta</th><th>Before → After</th><th>Reason</th></tr></thead>
                  <tbody>
                    {movements.data.map(m => (
                      <tr key={m.id}>
                        <td className="tabular">{new Date(m.created_at).toLocaleString("en-BD")}</td>
                        <td>{m.products?.name ?? "—"} · <code>{m.product_variants?.sku ?? "—"}</code></td>
                        <td><span className={m.delta >= 0 ? "adm-delta-pos" : "adm-delta-neg"}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span></td>
                        <td className="tabular">{m.previous_stock} → {m.new_stock}</td>
                        <td>{m.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AdminState>
        </section>
      )}
    </div>
  );
}
