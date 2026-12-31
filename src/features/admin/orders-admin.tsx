import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBdt } from "@/features/catalog/catalog-data";
import { OrderStatusTimeline } from "@/features/orders/order-pages";
import { adminOrder, adminOrders, markCodOrderPaid, nextOrderStatuses, orderStatuses, updateOrderStatus, updateOrderTracking, type AdminOrderDetail } from "./admin-data";
import { AdminEmpty, AdminHeading, AdminState, useAdminRefresh } from "./admin-ui";

export function OrdersAdminPage() {
  const orders = useQuery({queryKey:["admin","orders"], queryFn:({signal}) => adminOrders(signal)});
  const [status,setStatus] = useState("");
  const filtered = orders.data?.filter(o => !status || o.status === status) ?? [];
  return <div className="admin-page"><AdminHeading title="Orders" description="Review orders and update fulfillment status." />
    <label className="admin-filter">Status <select value={status} onChange={e => setStatus(e.target.value)}>
      <option value="">All statuses</option>{orderStatuses.map(s => <option key={s} value={s}>{s}</option>)}
    </select></label>
    <AdminState loading={orders.isPending} error={orders.error} retry={() => void orders.refetch()}>
      {!filtered.length ? <AdminEmpty>No matching orders.</AdminEmpty> :
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Status</th><th>Payment</th><th>Total</th><th>Created</th></tr></thead>
          <tbody>{filtered.map(o => <tr key={o.id}><td><Link to={`/fitora/admin/orders/${o.id}`}>#{o.id.slice(0,8)}</Link></td>
            <td>{o.status}</td><td>{o.payment_status}</td><td>{formatBdt(o.total_bdt)}</td><td>{new Date(o.created_at).toLocaleDateString("en-BD")}</td></tr>)}</tbody>
        </table></div>}
    </AdminState>
  </div>;
}
function OrderEditor({order}:{order:AdminOrderDetail}) {
  const [status,setStatus] = useState(order.status);
  const refresh = useAdminRefresh();
  const save = useMutation({mutationFn:() => updateOrderStatus(order.id,status,order.status), onSuccess:refresh});
  const [carrier,setCarrier] = useState(order.tracking_carrier??"");
  const [trackingNumber,setTrackingNumber] = useState(order.tracking_number??"");
  const [trackingUrl,setTrackingUrl] = useState(order.tracking_url??"");
  const tracking = useMutation({mutationFn:() => updateOrderTracking(order.id,carrier,trackingNumber,trackingUrl),onSuccess:refresh});
  const markPaid = useMutation({mutationFn:() => markCodOrderPaid(order.id),onSuccess:refresh});
  const address = order.shipping_address;
  const addressText = address && typeof address === "object" && !Array.isArray(address)
    ? ["recipient_name","phone","address_line","city","district","delivery_zone"].map(k => address[k]).filter(v => typeof v === "string" && v).join(" · ")
    : "";
  return <>
    <section className="admin-panel"><h2>Fulfillment</h2><OrderStatusTimeline status={order.status} />
      <form className="admin-form" onSubmit={e => {e.preventDefault();save.mutate();}}>
        <label>Status<select value={status} onChange={e => setStatus(e.target.value)}>
          {[order.status, ...nextOrderStatuses(order.status)].map(s => <option key={s} value={s}>{s}</option>)}
        </select></label>
        {status === "cancelled" && <p className="admin-note">Canceling restores reserved stock in the same database transaction.</p>}
        <Button type="submit" disabled={save.isPending || status === order.status}>Update status</Button>
        {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
        {save.isSuccess && <p className="admin-note" role="status">Status updated.</p>}
      </form>
    </section>
    <section className="admin-panel"><h2>Delivery</h2><p>{addressText || "Address unavailable"}</p>
      <p className="admin-note">Payment: {order.payment_method} · {order.payment_status}</p>
      {order.payment_method === "cash_on_delivery" && order.status === "delivered" && order.payment_status === "pending" && <div className="admin-form">
        <Button type="button" disabled={markPaid.isPending} onClick={() => markPaid.mutate()}>
          {markPaid.isPending ? "Saving…" : "Mark COD payment received"}
        </Button>
        {markPaid.error && <p className="admin-error" role="alert">{markPaid.error.message}</p>}
      </div>}
      {(order.status === "shipped" || order.status === "delivered") && <form className="admin-form" onSubmit={event=>{event.preventDefault();tracking.mutate();}}>
        <h3>Shipment tracking</h3>
        <label>Carrier<Input required minLength={2} maxLength={80} value={carrier} onChange={event=>setCarrier(event.target.value)} placeholder="Courier name" /></label>
        <label>Tracking number<Input required minLength={2} maxLength={120} value={trackingNumber} onChange={event=>setTrackingNumber(event.target.value)} /></label>
        <label>Tracking link (HTTPS)<Input type="url" pattern="https://.*" value={trackingUrl} onChange={event=>setTrackingUrl(event.target.value)} placeholder="https://courier.example/track/…" /></label>
        {tracking.error&&<p className="admin-error" role="alert">{tracking.error.message}</p>}
        {tracking.isSuccess&&<p className="admin-note" role="status">Tracking details saved.</p>}
        <Button type="submit" disabled={tracking.isPending}>{tracking.isPending?"Saving…":"Save tracking"}</Button>
      </form>}</section>
    <section className="admin-panel"><h2>Items</h2>
      {order.order_items.map(i => <div className="admin-item-row" key={i.id}><span>{i.product_name} · {i.size} / {i.color} × {i.quantity}</span><strong>{formatBdt(i.line_total_bdt)}</strong></div>)}
      <div className="admin-item-row"><span>Delivery</span><strong>{formatBdt(order.shipping_bdt)}</strong></div>
      <div className="admin-item-row"><span>Total</span><strong>{formatBdt(order.total_bdt)}</strong></div>
    </section>
  </>;
}
export function OrderAdminDetailPage() {
  const {id = ""} = useParams();
  const order = useQuery({queryKey:["admin","order",id], queryFn:({signal}) => adminOrder(id,signal), enabled:!!id});
  return <div className="admin-page"><AdminHeading title="Order details" description={`Order #${id.slice(0,8)}`}
    action={<Button asChild variant="outline"><Link to="/fitora/admin/orders">Back to orders</Link></Button>} />
    <AdminState loading={order.isPending} error={order.error} retry={() => void order.refetch()}>
      {order.data ? <OrderEditor key={order.data.id} order={order.data} /> : <AdminEmpty>Order not found.</AdminEmpty>}
    </AdminState>
  </div>;
}

