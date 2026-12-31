import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowRight, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBdt } from "@/features/catalog/catalog-data";
import { EmptyCatalog } from "@/features/catalog/catalog-components";
import { useCartAvailability } from "@/features/cart/cart-availability";
import { cartSubtotal, useShopping } from "@/stores/shopping";
import { supabase } from "@/lib/supabase";
import { fetchDeliveryZones, placeCodOrder, previewZones } from "./checkout-data";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { useDemoStore } from "@/features/catalog/demo-store";
import "./checkout.css";

const schema = z.object({
  recipient: z.string().trim().min(2, "Enter the recipient’s name.").max(100),
  phone: z.string().trim().regex(/^(?:\+8801|01)[3-9]\d{8}$/, "Enter a Bangladesh mobile number."),
  address: z.string().trim().min(5, "Enter your full street address.").max(250),
  city: z.string().trim().min(2, "Enter your city.").max(100),
  district: z.string().trim().max(100),
  zone: z.string().min(1, "Choose a delivery zone."),
  payment: z.enum(["cash_on_delivery", "online"]),
});
type CheckoutForm = z.infer<typeof schema>;

export function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const cart = useShopping(state => state.cart);
  const availability = useCartAvailability();
  const [review, setReview] = useState<CheckoutForm | null>(null);
  const [orderError, setOrderError] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);
  const placingRef = useRef(false);
  const requestId = useRef(crypto.randomUUID());
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const demo = mode.data === true;
  const rates = useQuery({
    queryKey: ["checkout", "delivery-zones"], queryFn: ({signal}) => fetchDeliveryZones(signal),
    enabled: !!supabase && mode.isSuccess && !demo, retry: 1, staleTime: 60_000,
  });
  const zones = demo ? previewZones : rates.data ?? [];
  const { register, handleSubmit, watch, formState: { errors } } = useForm<CheckoutForm>({
    resolver: zodResolver(schema),
    defaultValues: review ?? { recipient: "", phone: "", address: "", city: "", district: "", zone: "", payment: "cash_on_delivery" },
  });
  const subtotal = cartSubtotal(cart);
  const selectedZone = watch("zone");
  const zone = zones.find(z => z.code === (review?.zone ?? selectedZone));
  const blocked = availability.failed || cart.some(item => item.stock < item.quantity || item.stock < 1);
  async function placeOrder() {
    if (placingRef.current || !review || !zone || review.payment !== "cash_on_delivery" || blocked) return;
    placingRef.current = true;
    setPlacingOrder(true);
    setOrderError("");
    try {
      const id = demo ? useDemoStore.getState().placeOrder(cart, {
        recipient_name: review.recipient, phone: review.phone, address_line: review.address,
        city: review.city, district: review.district, delivery_zone: review.zone,
      }, zone.fee_bdt) : await placeCodOrder({...review, cart}, requestId.current);
      useShopping.setState({cart: []});
      void queryClient.invalidateQueries({queryKey: ["catalog"]});
      void queryClient.invalidateQueries({queryKey: ["admin"]});
      void queryClient.invalidateQueries({queryKey: ["orders"]});
      navigate("/fitora/orders/" + encodeURIComponent(id) + "/confirmation");
    } catch (error) {
      setOrderError(error instanceof Error ? error.message : "Couldn’t create the demo order.");
    } finally {
      placingRef.current = false;
      setPlacingOrder(false);
    }
  }
  function error(message?: string) { return message ? <span className="checkout-error" role="alert">{message}</span> : null; }
  if (!cart.length) return <div className="checkout-page"><h1>Checkout</h1>
    <EmptyCatalog title="Your cart is empty">Add a product before continuing to checkout.</EmptyCatalog>
    <Button asChild variant="outline"><Link to="/fitora/shop">Explore the shop</Link></Button>
  </div>;
  return <div className="checkout-page">
    <Link className="checkout-back" to="/fitora/cart"><ArrowLeft size={16} /> Back to cart</Link>
    <div className="page-kicker">Fitora / Checkout</div><h1>{review ? "Review order" : "Checkout"}</h1>
    <div className="checkout-layout">
      <div className="checkout-panel">
        {review ? <>
          <h2>Delivery details</h2>
          <p>{review.recipient} · {review.phone}</p>
          <p>{review.address}, {review.city}{review.district && ", " + review.district}</p>
          <p>{zone?.label ?? "Delivery zone unavailable"}</p>
          <h2>Payment</h2><p>{review.payment === "cash_on_delivery" ? "Cash on delivery" : "Online payment · unavailable"}</p>
          {review.payment === "cash_on_delivery" && (demo || (supabase && rates.data?.length)) ?
            <><p className="checkout-notice">{demo ? "Local demo only. Use sample details. No real payment or shipment will occur." : "Order totals, stock, and delivery are rechecked securely when you place the order."}</p>
              <Button onClick={placeOrder} disabled={blocked || placingOrder}>{placingOrder ? "Placing order…" : demo ? "Place demo order" : "Place order"}</Button></> :
            <div className="checkout-notice" role="status">
              {review.payment === "online" ? "Online payment is not connected." : "Order submission is not connected."} No order has been placed.
            </div>}
          {orderError && <p className="checkout-error" role="alert">{orderError}</p>}
          <Button variant="outline" onClick={() => setReview(null)}>Edit details</Button>
        </> : <form className="checkout-form" onSubmit={handleSubmit(setReview)} noValidate>
          <h2>Shipping address</h2>
          <label>Recipient name<Input autoComplete="name" {...register("recipient")} aria-invalid={!!errors.recipient} />{error(errors.recipient?.message)}</label>
          <label>Mobile number<Input type="tel" autoComplete="tel" placeholder="01712345678" {...register("phone")} aria-invalid={!!errors.phone} />{error(errors.phone?.message)}</label>
          <label>Street address<Input autoComplete="street-address" {...register("address")} aria-invalid={!!errors.address} />{error(errors.address?.message)}</label>
          <div className="checkout-fields">
            <label>City<Input autoComplete="address-level2" {...register("city")} aria-invalid={!!errors.city} />{error(errors.city?.message)}</label>
            <label>District (optional)<Input autoComplete="address-level1" {...register("district")} /></label>
          </div>
          <label>Delivery zone<select {...register("zone")} aria-invalid={!!errors.zone}>
            <option value="">Choose a zone</option>{zones.map(z => <option key={z.code} value={z.code}>{z.label} · {formatBdt(z.fee_bdt)}</option>)}
          </select>{error(errors.zone?.message)}</label>
          <fieldset><legend>Payment method</legend>
            <label className="payment-choice"><input type="radio" value="cash_on_delivery" {...register("payment")} /> Cash on delivery</label>
            <label className="payment-choice"><input type="radio" value="online" {...register("payment")} /> Online payment (not available yet)</label>
            <p className="checkout-notice">{demo ? "Cash on delivery creates a local demo order. Online payment is unavailable." : rates.isError ? "Live delivery rates are unavailable. Checkout is paused." : "Cash on delivery is available after live delivery rates load. Online payment is unavailable."}</p>
          </fieldset>
          <Button type="submit" disabled={blocked}>Review order <ArrowRight size={16} /></Button>
        </form>}
      </div>
      <aside className="checkout-panel checkout-summary">
        <h2><ShoppingBag size={19} /> Order summary</h2>
        {cart.map(item => <div className="checkout-summary-line" key={item.variantId}>
          <span>{item.name} · {item.size} / {item.color} × {item.quantity}</span>
          <strong>{formatBdt(Math.round(item.unitPrice * 100) * item.quantity / 100)}</strong>
        </div>)}
        <div className="checkout-summary-line"><span>Subtotal</span><strong>{formatBdt(subtotal)}</strong></div>
        <div className="checkout-summary-line"><span>Delivery</span><strong>{zone ? formatBdt(zone.fee_bdt) : "At review"}</strong></div>
        {zone && <div className="checkout-summary-line checkout-total"><span>Estimated total</span><strong>{formatBdt(subtotal + zone.fee_bdt)}</strong></div>}
        {demo && <p className="checkout-notice">Illustrative delivery rates for this local demo.</p>}
        {!demo && rates.isError && <p className="checkout-notice">Live delivery rates are unavailable. No illustrative rate will be used for an order.</p>}
        {availability.failed && <p className="checkout-notice">Stock couldn’t be refreshed. Prices and availability may have changed.</p>}
        {blocked && <p className="checkout-error" role="alert">Update unavailable items in your cart before continuing.</p>}
      </aside>
    </div>
  </div>;
}

