import { Link, useParams } from "react-router-dom";
import { Check, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Tables } from "@/lib/database.types";
import { formatBdt } from "@/features/catalog/catalog-data";
import "./orders.css";

const stages = [
  { key: "pending", label: "Pending" }, { key: "confirmed", label: "Confirmed" },
  { key: "processing", label: "Processing" }, { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
] as const;

export function OrderStatusTimeline({ status }: { status?: string }) {
  const current = stages.findIndex(stage => stage.key === status);
  return <div className="order-timeline">
    {current < 0 && status !== "cancelled" && <p className="order-muted">Tracking status is unavailable.</p>}
    {status === "cancelled" ? <p className="order-cancelled">Order cancelled</p> :
      <ol>{stages.map((stage, index) => <li key={stage.key} className={current >= index ? "stage-complete" : ""} aria-current={current === index ? "step" : undefined}>
        <span className="stage-dot">{current >= index ? <Check size={14} /> : index + 1}</span>{stage.label}
      </li>)}</ol>}
  </div>;
}

export function OrderReceipt({ order, items }: {
  order: Tables<"orders">; items: Tables<"order_items">[];
}) {
  return <div className="order-receipt">
    <div className="order-panel"><h2>Order #{order.id}</h2>
      <OrderStatusTimeline status={order.status} />
      <p className="order-muted">Payment: {order.payment_method === "cash_on_delivery" ? "Cash on delivery" : "Online"} · {order.payment_status}</p>
    </div>
    <div className="order-panel"><h2>Items</h2>
      {items.map(item => <div className="order-item" key={item.id}>
        <span>{item.product_name} · {item.size} / {item.color} × {item.quantity}</span><strong>{formatBdt(item.line_total_bdt)}</strong>
      </div>)}
      <div className="order-item"><span>Subtotal</span><strong>{formatBdt(order.subtotal_bdt)}</strong></div>
      <div className="order-item"><span>Delivery</span><strong>{formatBdt(order.shipping_bdt)}</strong></div>
      <div className="order-item"><span>Total</span><strong>{formatBdt(order.total_bdt)}</strong></div>
    </div>
  </div>;
}

export function OrderHistoryPage() {
  return <div className="orders-page">
    <div className="page-kicker">Fitora / Account</div><h1>Order history</h1>
    <div className="order-panel order-empty"><Package size={28} /><h2>Order history unavailable</h2>
      <p>Order history will appear when your account and order service are connected.</p>
      <Button asChild variant="outline"><Link to="/fitora/shop">Explore the shop</Link></Button>
    </div>
  </div>;
}

export function OrderDetailsPage({ confirmation = false }: { confirmation?: boolean }) {
  const { id } = useParams();
  return <div className="orders-page">
    <div className="page-kicker">Fitora / Orders</div><h1>{confirmation ? "Order confirmation" : "Order details"}</h1>
    <div className="order-panel">
      <h2>Order information unavailable</h2>
      {id && <p className="order-muted">Reference: {id}</p>}
      <p className="order-muted">The order service is not connected. No order status can be confirmed here.</p>
      {!confirmation && <OrderStatusTimeline />}
      <Button asChild variant="outline"><Link to="/fitora/account/orders">Order history</Link></Button>
    </div>
  </div>;
}
export function OrderConfirmationPage() { return <OrderDetailsPage confirmation />; }

