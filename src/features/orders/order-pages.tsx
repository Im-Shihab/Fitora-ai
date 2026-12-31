import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Check, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Tables } from "@/lib/database.types";
import { formatBdt } from "@/features/catalog/catalog-data";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { useDemoStore } from "@/features/catalog/demo-store";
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
  const mode = useQuery({queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity});
  const orders = useDemoStore(state => state.orders);
  const live = useQuery({
    queryKey: ["orders", "mine"],
    queryFn: async ({signal}) => {
      if (!supabase) throw new Error("Order service is not configured.");
      const {data,error} = await supabase.from("orders").select("*,order_items(*)")
        .order("created_at",{ascending:false}).abortSignal(signal);
      if (error) throw error;
      return data ?? [];
    }, enabled: mode.isSuccess && !mode.data && !!supabase, retry: 1,
  });
  const rows = mode.data ? orders : live.data ?? [];
  return <div className="orders-page">
    <div className="page-kicker">Fitora / Account</div><h1>Order history</h1>
    {mode.isPending || (!mode.data && live.isPending) ? <div className="order-panel" role="status">Loading orders…</div> :
    live.isError && !mode.data ? <div className="order-panel" role="alert">Order history could not be loaded. Please try again.</div> :
    rows.length ? <div className="order-panel">
      {mode.data && <p className="order-muted">Local demo orders on this device.</p>}
      {rows.map(order => <div className="order-item" key={order.id}>
        <Link to={`/fitora/account/orders/${order.id}`}>Order #{order.id.slice(0, 8)} · {order.status}</Link>
        <strong>{formatBdt(order.total_bdt)}</strong>
      </div>)}
    </div> : <div className="order-panel order-empty"><Package size={28} /><h2>{mode.data ? "No demo orders yet" : "Order history unavailable"}</h2>
      <p>Order history will appear when your account and order service are connected.</p>
      <Button asChild variant="outline"><Link to="/fitora/shop">Explore the shop</Link></Button>
    </div>}
  </div>;
}

export function OrderDetailsPage({ confirmation = false }: { confirmation?: boolean }) {
  const { id } = useParams();
  const mode = useQuery({queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity});
  const order = useDemoStore(state => state.orders.find(item => item.id === id));
  const live = useQuery({
    queryKey: ["orders", "detail", id],
    queryFn: async ({signal}) => {
      if (!supabase || !id) throw new Error("Order service is not configured.");
      const {data,error} = await supabase.from("orders").select("*,order_items(*)").eq("id",id).abortSignal(signal).maybeSingle();
      if (error) throw error;
      return data;
    }, enabled: mode.isSuccess && !mode.data && !!supabase && !!id, retry: 1,
  });
  const receipt = mode.data ? order : live.data;
  return <div className="orders-page">
    <div className="page-kicker">Fitora / Orders</div><h1>{confirmation ? "Order confirmation" : "Order details"}</h1>
    {mode.isPending || (!mode.data && live.isPending) ? <div className="order-panel" role="status">Loading order…</div> :
    mode.data && order || !mode.data && receipt ? <>
      {mode.data && <p className="order-muted">Local demo order. No shipment or payment has been created.</p>}
      <OrderReceipt order={receipt!} items={receipt!.order_items} />
      <Button asChild variant="outline"><Link to={`/fitora/account/messages?order=${encodeURIComponent(receipt!.id)}`}>Ask about this order</Link></Button>
      <Button asChild variant="outline"><Link to="/fitora/account/orders">Order history</Link></Button>
    </> : <div className="order-panel">
      <h2>{live.isError ? "Order information could not be loaded" : "Order information unavailable"}</h2>
      {id && <p className="order-muted">Reference: {id}</p>}
      <p className="order-muted">The order service is not connected. No order status can be confirmed here.</p>
      {!confirmation && <OrderStatusTimeline />}
      <Button asChild variant="outline"><Link to="/fitora/account/orders">Order history</Link></Button>
    </div>}
  </div>;
}
export function OrderConfirmationPage() { return <OrderDetailsPage confirmation />; }

