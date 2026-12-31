import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { Check, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Tables } from "@/lib/database.types";
import { formatBdt } from "@/features/catalog/catalog-data";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { useDemoStore } from "@/features/catalog/demo-store";
import { useAuth } from "@/features/auth/auth-context";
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
      {order.tracking_number && order.tracking_carrier && <div className="order-panel" aria-label="Shipment tracking">
        <h3>Shipment tracking</h3><p>{order.tracking_carrier} · {order.tracking_number}</p>
        {order.tracking_url && (() => { try { const url = new URL(order.tracking_url); return url.protocol === "https:" ? <a href={url.href} target="_blank" rel="noopener noreferrer">Track with carrier</a> : null; } catch { return null; } })()}
      </div>}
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
  const { user, loading: authLoading } = useAuth();
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const orders = useDemoStore(state => state.orders);
  const live = useQuery({
    queryKey: ["orders", "mine", user?.uid ?? null],
    queryFn: async ({ signal }) => {
      if (!supabase) throw new Error("Order service is not configured.");
      const { data: profileId, error: profileError } = await supabase.rpc("fitora_ensure_profile");
      if (profileError || !profileId) throw profileError ?? new Error("Could not load customer profile.");
      const { data, error } = await supabase.from("orders").select("*,order_items(*)")
        .eq("user_id", profileId)
        .order("created_at", { ascending: false }).abortSignal(signal);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !authLoading && !!user && user.emailVerified && mode.isSuccess && !mode.data && !!supabase,
    retry: 1,
  });
  const rows = mode.data ? orders : live.data ?? [];
  return <div className="orders-page">
    <div className="page-kicker">Fitora / Account</div><h1>Order history</h1>
    {authLoading || mode.isPending || (!mode.data && live.isPending) ? <div className="order-panel" role="status">Loading orders…</div> :
    live.isError && !mode.data ? <div className="order-panel" role="alert">Order history could not be loaded. Please try again.</div> :
    rows.length ? <div className="order-panel">
      {mode.data && <p className="order-muted">Local demo orders on this device.</p>}
      {rows.map(order => <div className="order-item" key={order.id}>
        <Link to={`/fitora/account/orders/${order.id}`}>Order #{order.id.slice(0, 8)} · {order.status}</Link>
        <strong>{formatBdt(order.total_bdt)}</strong>
      </div>)}
    </div> : <div className="order-panel order-empty"><Package size={28} /><h2>{mode.data ? "No demo orders yet" : "No orders yet"}</h2>
      <p>{mode.data ? "Place a demo order to see it listed here." : "Your completed orders and tracking details will appear here."}</p>
      <Button asChild variant="outline"><Link to="/fitora/shop">Explore the shop</Link></Button>
    </div>}
  </div>;
}

export function OrderDetailsPage({ confirmation = false }: { confirmation?: boolean }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const paymentOutcome = params.get("payment");
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [cancelError, setCancelError] = useState("");
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const order = useDemoStore(state => state.orders.find(item => item.id === id));
  const live = useQuery({
    queryKey: ["orders", "detail", user?.uid ?? null, id],
    queryFn: async ({ signal }) => {
      if (!supabase || !id) throw new Error("Order service is not configured.");
      const { data, error } = await supabase.from("orders").select("*,order_items(*)").eq("id", id).abortSignal(signal).maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !authLoading && !!user && user.emailVerified && mode.isSuccess && !mode.data && !!supabase && !!id,
    retry: 1,
  });
  const cancelOrder = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error("Order ID is missing.");
      if (mode.data) {
        useDemoStore.getState().change(s => ({ orders: s.orders.map(item => item.id === id && item.status === "pending" ? { ...item, status: "cancelled" } : item) }));
        return;
      }
      if (!supabase) throw new Error("Order service is not configured.");
      const { error } = await supabase.rpc("fitora_cancel_own_order", { p_order_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setCancelError("");
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      void queryClient.invalidateQueries({ queryKey: ["catalog"] });
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: error => setCancelError(error instanceof Error ? error.message : "Could not cancel this order."),
  });
  const receipt = mode.data ? order : live.data;
  const canCancel = Boolean(receipt && receipt.status === "pending" && receipt.payment_status !== "paid");
  const paymentNote = paymentOutcome === "success"
    ? "Payment confirmed by the gateway."
    : paymentOutcome === "pending"
      ? "Payment is still being verified by the gateway. Refresh shortly for the latest status."
      : paymentOutcome === "failed"
        ? "Payment did not complete. Your order was not marked paid."
        : null;
  return <div className="orders-page">
    <div className="page-kicker">Fitora / Orders</div><h1>{confirmation ? "Order confirmation" : "Order details"}</h1>
    {paymentNote && <div className="order-panel" role="status">{paymentNote}</div>}
    {authLoading || mode.isPending || (!mode.data && !!user && user.emailVerified && live.isPending) ? <div className="order-panel" role="status">Loading order…</div> :
    !mode.data && !user ? <div className="order-panel">
      <h2>Sign in to view this order</h2>
      <p className="order-muted">Orders are protected and only visible to the customer who placed them.</p>
      <Button asChild><Link to={`/fitora/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`}>Sign in</Link></Button>
    </div> :
    mode.data && order || !mode.data && receipt ? <>
      {mode.data && <p className="order-muted">Local demo order. No shipment or payment has been created.</p>}
      <OrderReceipt order={receipt!} items={receipt!.order_items} />
      {cancelError && <p className="order-cancelled" role="alert">{cancelError}</p>}
      <div className="flex flex-wrap gap-3">
        {canCancel && <Button variant="outline" disabled={cancelOrder.isPending} onClick={() => cancelOrder.mutate()}>
          {cancelOrder.isPending ? "Cancelling…" : "Cancel pending order"}
        </Button>}
        <Button asChild variant="outline"><Link to={`/fitora/account/messages?order=${encodeURIComponent(receipt!.id)}`}>Ask about this order</Link></Button>
        <Button asChild variant="outline"><Link to="/fitora/account/orders">Order history</Link></Button>
      </div>
    </> : <div className="order-panel">
      <h2>{live.isError ? "Order information could not be loaded" : "Order not found"}</h2>
      {id && <p className="order-muted">Reference: {id}</p>}
      <p className="order-muted">{live.isError ? "Please check your connection and try again." : "This order could not be found in your account."}</p>
      {!confirmation && <OrderStatusTimeline />}
      <Button asChild variant="outline"><Link to="/fitora/account/orders">Order history</Link></Button>
    </div>}
  </div>;
}
export function OrderConfirmationPage() { return <OrderDetailsPage confirmation />; }
