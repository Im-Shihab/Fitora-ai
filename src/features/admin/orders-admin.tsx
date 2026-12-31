import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBdt } from "@/features/catalog/catalog-data";
import { OrderStatusTimeline } from "@/features/orders/order-pages";
import {
  adminOrder, adminOrderHistory, adminOrders, markCodOrderPaid, nextOrderStatuses,
  orderStatuses, updateOrderNotes, updateOrderStatus, updateOrderTracking, type AdminOrderDetail,
} from "./admin-data";
import {
  AdminBadge, AdminEmpty, AdminHeading, AdminSearchInput, AdminState,
  AdminStatusTabs, statusTone, useAdminRefresh,
} from "./admin-ui";

export function OrdersAdminPage() {
  const orders = useQuery({ queryKey: ["admin", "orders"], queryFn: ({ signal }) => adminOrders(signal) });
  const [status, setStatus] = useState("all");
  const [payment, setPayment] = useState("");
  const [search, setSearch] = useState("");

  const all = orders.data ?? [];
  const counts = useMemo(() => {
    const map: Record<string, number> = { all: all.length };
    for (const s of orderStatuses) map[s] = all.filter(o => o.status === s).length;
    return map;
  }, [all]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(o =>
      (status === "all" || o.status === status) &&
      (!payment || o.payment_status === payment) &&
      (!q || o.id.toLowerCase().includes(q))
    );
  }, [all, status, payment, search]);

  return (
    <div className="admin-page">
      <AdminHeading title="Orders" description="Review orders, search by ID, filter by status or payment, and manage fulfillment." />

      <div className="adm-filter-card">
        <AdminSearchInput value={search} onChange={setSearch} placeholder="Search order ID…" ariaLabel="Search orders" />
        <select className="adm-select" aria-label="Filter by payment status" value={payment} onChange={e => setPayment(e.target.value)}>
          <option value="">All payments</option>
          <option value="pending">Pending</option>
          <option value="paid">Paid</option>
          <option value="failed">Failed</option>
        </select>
        {(search || payment || status !== "all") && (
          <Button type="button" variant="ghost" size="sm" onClick={() => { setSearch(""); setPayment(""); setStatus("all"); }}>Reset</Button>
        )}
      </div>

      <AdminStatusTabs
        active={status}
        onChange={setStatus}
        ariaLabel="Filter orders by status"
        items={[
          { key: "all", label: "All", count: counts.all },
          ...orderStatuses.map(s => ({ key: s, label: s.charAt(0).toUpperCase() + s.slice(1), count: counts[s] ?? 0 })),
        ]}
      />

      <AdminState loading={orders.isPending} error={orders.error} retry={() => void orders.refetch()}>
        {!filtered.length ? (
          <AdminEmpty>No orders match the current filters.</AdminEmpty>
        ) : (
          <>
            <div className="admin-table-wrap adm-desktop-orders">
              <table className="admin-table">
                <thead>
                  <tr><th>Order</th><th>Method</th><th>Status</th><th>Payment</th><th>Total</th><th>Placed</th><th></th></tr>
                </thead>
                <tbody>
                  {filtered.map(o => (
                    <tr key={o.id}>
                      <td><Link to={`/fitora/admin/orders/${o.id}`}>#{o.id.slice(0, 8)}</Link></td>
                      <td className="capitalize">{o.payment_method.replaceAll("_", " ")}</td>
                      <td><AdminBadge tone={statusTone(o.status)}>{o.status}</AdminBadge></td>
                      <td><AdminBadge tone={statusTone(o.payment_status)}>{o.payment_status}</AdminBadge></td>
                      <td className="tabular font-semibold">{formatBdt(o.total_bdt)}</td>
                      <td className="tabular">{new Date(o.created_at).toLocaleString("en-BD", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
                      <td><Link to={`/fitora/admin/orders/${o.id}`}>View <ArrowRight size={13} className="inline" /></Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="adm-mobile-orders">
              {filtered.map(o => (
                <Link key={o.id} to={`/fitora/admin/orders/${o.id}`} className="adm-order-card">
                  <div className="adm-order-card-row"><span>Order</span><strong>#{o.id.slice(0, 8)}</strong></div>
                  <div className="adm-order-card-row"><span>Status</span><AdminBadge tone={statusTone(o.status)}>{o.status}</AdminBadge></div>
                  <div className="adm-order-card-row"><span>Payment</span><AdminBadge tone={statusTone(o.payment_status)}>{o.payment_status}</AdminBadge></div>
                  <div className="adm-order-card-row"><span>Total</span><strong className="tabular">{formatBdt(o.total_bdt)}</strong></div>
                  <div className="adm-order-card-row"><span>Placed</span><span>{new Date(o.created_at).toLocaleDateString("en-BD")}</span></div>
                </Link>
              ))}
            </div>
          </>
        )}
      </AdminState>
    </div>
  );
}

function OrderEditor({ order }: { order: AdminOrderDetail }) {
  const [status, setStatus] = useState(order.status);
  const refresh = useAdminRefresh();
  const save = useMutation({ mutationFn: () => updateOrderStatus(order.id, status, order.status), onSuccess: refresh });
  const [carrier, setCarrier] = useState(order.tracking_carrier ?? "");
  const [trackingNumber, setTrackingNumber] = useState(order.tracking_number ?? "");
  const [trackingUrl, setTrackingUrl] = useState(order.tracking_url ?? "");
  const [notes, setNotes] = useState((order as { admin_notes?: string | null }).admin_notes ?? "");
  const tracking = useMutation({ mutationFn: () => updateOrderTracking(order.id, carrier, trackingNumber, trackingUrl), onSuccess: refresh });
  const saveNotes = useMutation({ mutationFn: () => updateOrderNotes(order.id, notes), onSuccess: refresh });
  const markPaid = useMutation({ mutationFn: () => markCodOrderPaid(order.id), onSuccess: refresh });
  const history = useQuery({
    queryKey: ["admin", "order-history", order.id],
    queryFn: ({ signal }) => adminOrderHistory(order.id, signal),
    retry: 0,
  });
  const address = order.shipping_address;
  const addressText = address && typeof address === "object" && !Array.isArray(address)
    ? ["recipient_name", "phone", "address_line", "city", "district", "delivery_zone"].map(k => address[k]).filter(v => typeof v === "string" && v).join(" · ")
    : "";

  return (
    <div className="adm-dash-row">
      <div className="space-y-4">
        <section className="admin-panel">
          <div className="adm-panel-head">
            <h2>Fulfillment</h2>
            <AdminBadge tone={statusTone(order.status)}>{order.status}</AdminBadge>
          </div>
          <OrderStatusTimeline status={order.status} />
          <form className="admin-form" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
            <label>Status<select value={status} onChange={e => setStatus(e.target.value)}>
              {[order.status, ...nextOrderStatuses(order.status)].map(s => <option key={s} value={s}>{s}</option>)}
            </select></label>
            {status === "cancelled" && <p className="admin-note">Canceling restores reserved stock in the same database transaction.</p>}
            <Button type="submit" disabled={save.isPending || status === order.status}>Update status</Button>
            {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
            {save.isSuccess && <p className="admin-note" role="status">Status updated.</p>}
          </form>
        </section>

        <section className="admin-panel">
          <h2>Items summary</h2>
          {order.order_items.map(i => (
            <div className="admin-item-row" key={i.id}>
              <span>{i.product_name} · {i.size} / {i.color} × {i.quantity}</span>
              <strong className="tabular">{formatBdt(i.line_total_bdt)}</strong>
            </div>
          ))}
          <div className="admin-item-row"><span>Delivery</span><strong className="tabular">{formatBdt(order.shipping_bdt)}</strong></div>
          {order.discount_bdt > 0 && (
            <div className="admin-item-row"><span>Coupon discount ({order.coupon_code || "—"})</span><strong className="tabular">-{formatBdt(order.discount_bdt)}</strong></div>
          )}
          <div className="admin-item-row"><strong>Total</strong><strong className="tabular">{formatBdt(order.final_total_bdt ?? order.total_bdt)}</strong></div>
        </section>

        <section className="admin-panel">
          <h2>Status history</h2>
          {history.isPending ? <p className="admin-note">Loading history…</p> :
            !history.data?.length ? <p className="admin-note">No status transitions recorded yet.</p> : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>When</th><th>From</th><th>To</th></tr></thead>
                  <tbody>
                    {history.data.map(h => (
                      <tr key={h.id}>
                        <td className="tabular">{new Date(h.created_at).toLocaleString("en-BD")}</td>
                        <td>{h.from_status ?? "created"}</td>
                        <td><AdminBadge tone={statusTone(h.to_status)}>{h.to_status}</AdminBadge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </section>
      </div>

      <div className="space-y-4">
        <section className="admin-panel">
          <div className="adm-panel-head">
            <h2>Delivery &amp; payment</h2>
            <AdminBadge tone={statusTone(order.payment_status)}>{order.payment_status}</AdminBadge>
          </div>
          <p style={{ fontSize: 13.5, lineHeight: 1.5, margin: "0 0 8px" }}>{addressText || "Address unavailable"}</p>
          <p className="admin-note capitalize">Method: {order.payment_method.replaceAll("_", " ")}</p>
          {order.payment_method === "cash_on_delivery" && order.status === "delivered" && order.payment_status === "pending" && (
            <div className="admin-form">
              <Button type="button" disabled={markPaid.isPending} onClick={() => markPaid.mutate()}>
                {markPaid.isPending ? "Saving…" : "Mark COD payment received"}
              </Button>
              {markPaid.error && <p className="admin-error" role="alert">{markPaid.error.message}</p>}
            </div>
          )}
          {(order.status === "shipped" || order.status === "delivered") && (
            <form className="admin-form" onSubmit={event => { event.preventDefault(); tracking.mutate(); }}>
              <h3>Shipment tracking</h3>
              <label>Carrier<Input required minLength={2} maxLength={80} value={carrier} onChange={event => setCarrier(event.target.value)} placeholder="Courier name" /></label>
              <label>Tracking number<Input required minLength={2} maxLength={120} value={trackingNumber} onChange={event => setTrackingNumber(event.target.value)} /></label>
              <label>Tracking link (HTTPS)<Input type="url" pattern="https://.*" value={trackingUrl} onChange={event => setTrackingUrl(event.target.value)} placeholder="https://courier.example/track/…" /></label>
              {tracking.error && <p className="admin-error" role="alert">{tracking.error.message}</p>}
              {tracking.isSuccess && <p className="admin-note" role="status">Tracking details saved.</p>}
              <Button type="submit" disabled={tracking.isPending}>{tracking.isPending ? "Saving…" : "Save tracking"}</Button>
            </form>
          )}
        </section>

        <section className="admin-panel">
          <h2>Internal order notes</h2>
          <form className="admin-form" onSubmit={e => { e.preventDefault(); saveNotes.mutate(); }}>
            <textarea rows={3} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Add internal fulfillment or customer support notes…" />
            {saveNotes.error && <p className="admin-error" role="alert">{saveNotes.error.message}</p>}
            {saveNotes.isSuccess && <p className="admin-note" role="status">Notes saved.</p>}
            <Button type="submit" disabled={saveNotes.isPending}>{saveNotes.isPending ? "Saving…" : "Save notes"}</Button>
          </form>
        </section>
      </div>
    </div>
  );
}

export function OrderAdminDetailPage() {
  const { id = "" } = useParams();
  const order = useQuery({ queryKey: ["admin", "order", id], queryFn: ({ signal }) => adminOrder(id, signal), enabled: !!id });
  return (
    <div className="admin-page">
      <AdminHeading
        title="Order details"
        description={`Order #${id.slice(0, 8)}`}
        action={<Button asChild variant="outline"><Link to="/fitora/admin/orders">Back to orders</Link></Button>}
      />
      <AdminState loading={order.isPending} error={order.error} retry={() => void order.refetch()}>
        {order.data ? <OrderEditor key={order.data.id} order={order.data} /> : <AdminEmpty>Order not found.</AdminEmpty>}
      </AdminState>
    </div>
  );
}
