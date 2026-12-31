import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBdt } from "@/features/catalog/catalog-data";
import { adminCoupons, deleteCoupon, saveCoupon, type Coupon } from "@/features/cms/cms-data";
import { AdminEmpty, AdminHeading, AdminState } from "./admin-ui";

export function CouponsAdminPage() {
  const qc = useQueryClient();
  const coupons = useQuery({ queryKey: ["admin", "coupons"], queryFn: ({ signal }) => adminCoupons(signal) });
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "", description: "", discount_type: "percent" as "percent" | "fixed",
    discount_value: "10", min_purchase_bdt: "0", max_discount_bdt: "",
    starts_at: "", expires_at: "", usage_limit: "", per_customer_limit: "1", is_active: true,
  });

  function openNew() {
    setEditing("new");
    setForm({ code: "", description: "", discount_type: "percent", discount_value: "10", min_purchase_bdt: "0", max_discount_bdt: "", starts_at: "", expires_at: "", usage_limit: "", per_customer_limit: "1", is_active: true });
  }
  function openEdit(c: Coupon) {
    setEditing(c.id);
    setForm({
      code: c.code, description: c.description, discount_type: c.discount_type as "percent" | "fixed",
      discount_value: String(c.discount_value), min_purchase_bdt: String(c.min_purchase_bdt),
      max_discount_bdt: c.max_discount_bdt === null ? "" : String(c.max_discount_bdt),
      starts_at: c.starts_at ? c.starts_at.slice(0, 16) : "",
      expires_at: c.expires_at ? c.expires_at.slice(0, 16) : "",
      usage_limit: c.usage_limit === null ? "" : String(c.usage_limit),
      per_customer_limit: c.per_customer_limit === null ? "" : String(c.per_customer_limit),
      is_active: c.is_active,
    });
  }

  const save = useMutation({
    mutationFn: () => saveCoupon({
      code: form.code.trim().toUpperCase(),
      description: form.description.trim(),
      discount_type: form.discount_type,
      discount_value: Number(form.discount_value),
      min_purchase_bdt: Number(form.min_purchase_bdt) || 0,
      max_discount_bdt: form.max_discount_bdt ? Number(form.max_discount_bdt) : null,
      starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
      expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
      usage_limit: form.usage_limit ? Number(form.usage_limit) : null,
      per_customer_limit: form.per_customer_limit ? Number(form.per_customer_limit) : null,
      is_active: form.is_active,
    }, editing === "new" ? undefined : editing ?? undefined),
    onSuccess: () => { setEditing(null); void qc.invalidateQueries({ queryKey: ["admin", "coupons"] }); },
  });
  const del = useMutation({ mutationFn: deleteCoupon, onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin", "coupons"] }) });

  return <div className="admin-page">
    <AdminHeading title="Coupons & discounts" description="Server-validated percentage and fixed discounts with usage and expiry limits."
      action={<Button onClick={openNew}>Add coupon</Button>} />
    {editing && (
      <form className="admin-panel admin-form" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
        <h2>{editing === "new" ? "New coupon" : "Edit coupon"}</h2>
        <div className="admin-field-grid">
          <label>Code (A–Z, 0–9, _, -)<Input required pattern="[A-Za-z0-9_-]{3,40}" value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="EID20" /></label>
          <label>Discount type<select value={form.discount_type} onChange={e => setForm({ ...form, discount_type: e.target.value as "percent" | "fixed" })}>
            <option value="percent">Percentage (%)</option><option value="fixed">Fixed amount (BDT)</option>
          </select></label>
          <label>Discount value<Input required type="number" min="0.01" step="0.01" value={form.discount_value} onChange={e => setForm({ ...form, discount_value: e.target.value })} /></label>
          <label>Min purchase (BDT)<Input type="number" min="0" step="0.01" value={form.min_purchase_bdt} onChange={e => setForm({ ...form, min_purchase_bdt: e.target.value })} /></label>
          <label>Max discount (optional BDT)<Input type="number" min="0" step="0.01" value={form.max_discount_bdt} onChange={e => setForm({ ...form, max_discount_bdt: e.target.value })} /></label>
          <label>Total usage limit (optional)<Input type="number" min="1" step="1" value={form.usage_limit} onChange={e => setForm({ ...form, usage_limit: e.target.value })} /></label>
          <label>Per-customer limit (optional)<Input type="number" min="1" step="1" value={form.per_customer_limit} onChange={e => setForm({ ...form, per_customer_limit: e.target.value })} /></label>
          <label>Starts at (optional)<Input type="datetime-local" value={form.starts_at} onChange={e => setForm({ ...form, starts_at: e.target.value })} /></label>
          <label>Expires at (optional)<Input type="datetime-local" value={form.expires_at} onChange={e => setForm({ ...form, expires_at: e.target.value })} /></label>
        </div>
        <label>Description<Input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
        <label className="admin-checkbox"><input type="checkbox" checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} /> Active</label>
        {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
        <div className="admin-actions"><Button type="submit" disabled={save.isPending}>Save coupon</Button><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button></div>
      </form>
    )}
    <AdminState loading={coupons.isPending} error={coupons.error} retry={() => void coupons.refetch()}>
      {!coupons.data?.length ? <AdminEmpty>No coupons created yet.</AdminEmpty> : (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Code</th><th>Discount</th><th>Min order</th><th>Usage</th><th>Expires</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{coupons.data.map(c => <tr key={c.id}>
            <td><code><strong>{c.code}</strong></code></td>
            <td>{c.discount_type === "percent" ? `${c.discount_value}%` : formatBdt(c.discount_value)}{c.max_discount_bdt ? ` (max ${formatBdt(c.max_discount_bdt)})` : ""}</td>
            <td>{formatBdt(c.min_purchase_bdt)}</td>
            <td>{c.usage_count}{c.usage_limit ? ` / ${c.usage_limit}` : ""}</td>
            <td>{c.expires_at ? new Date(c.expires_at).toLocaleDateString("en-BD") : "No expiry"}</td>
            <td><span className={`admin-badge ${c.is_active ? "admin-badge-good" : "admin-badge-warn"}`}>{c.is_active ? "Active" : "Inactive"}</span></td>
            <td><div className="admin-actions"><Button size="sm" variant="outline" onClick={() => openEdit(c)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => del.mutate(c.id)}>Delete</Button></div></td>
          </tr>)}</tbody>
        </table></div>
      )}
    </AdminState>
  </div>;
}
