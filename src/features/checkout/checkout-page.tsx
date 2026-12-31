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
import { validateCouponRemote } from "@/features/cms/cms-data";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { useDemoStore } from "@/features/catalog/demo-store";
import { useAuth } from "@/features/auth/auth-context";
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
  const { user, loading: authLoading } = useAuth();
  const cart = useShopping(state => state.cart);
  const availability = useCartAvailability();
  const [review, setReview] = useState<CheckoutForm | null>(null);
  const [orderError, setOrderError] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; message: string } | null>(null);
  const [couponError, setCouponError] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const placingRef = useRef(false);
  const requestId = useRef(crypto.randomUUID());
  const onlineRequestId = useRef(crypto.randomUUID());
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const demo = mode.data === true;
  const rates = useQuery({
    queryKey: ["checkout", "delivery-zones"], queryFn: ({signal}) => fetchDeliveryZones(signal),
    enabled: !!supabase && mode.isSuccess && !demo, retry: 1, staleTime: 60_000,
  });
  const paymentReady = useQuery({
    queryKey:["checkout","online-payment-ready"],
    queryFn:async()=>{
      if(!supabase) return false;
      const {data,error}=await supabase.functions.invoke("fitora-payment?mode=ready",{method:"GET"});
      if(error) return false;
      return data?.ready===true;
    },enabled:!!supabase&&mode.isSuccess&&!demo,retry:false,staleTime:60_000,
  });
  const zones = demo ? previewZones : rates.data ?? [];
  const { register, handleSubmit, watch, formState: { errors } } = useForm<CheckoutForm>({
    resolver: zodResolver(schema),
    defaultValues: review ?? { recipient: "", phone: "", address: "", city: "", district: "", zone: "", payment: "cash_on_delivery" },
  });
  const subtotal = cartSubtotal(cart);
  const discount = appliedCoupon ? Math.min(appliedCoupon.discount, subtotal) : 0;
  const selectedZone = watch("zone");
  const zone = zones.find(z => z.code === (review?.zone ?? selectedZone));
  const blocked = availability.failed || cart.some(item => item.stock < item.quantity || item.stock < 1);
  async function applyCoupon() {
    setCouponError("");
    const code = couponInput.trim().toUpperCase();
    if (!code) { setCouponError("Enter a coupon code."); return; }
    setCheckingCoupon(true);
    try {
      const result = await validateCouponRemote(code, subtotal);
      if (!result.valid) {
        setAppliedCoupon(null);
        setCouponError(result.message);
      } else {
        setAppliedCoupon({ code: result.code, discount: Number(result.discount_bdt), message: result.message });
      }
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : "Could not validate coupon.");
    } finally { setCheckingCoupon(false); }
  }
  async function placeOrder() {
    if (placingRef.current || !review || !zone || blocked) return;
    placingRef.current = true;
    setPlacingOrder(true);
    setOrderError("");
    try {
      const address = {recipient_name:review.recipient,phone:review.phone,address_line:review.address,
        city:review.city,district:review.district,delivery_zone:review.zone};
      if (review.payment === "online") {
        if (demo || !supabase) throw new Error("Online payment is available for live checkout only.");
        const {data,error}=await supabase.functions.invoke("fitora-payment",{body:{
          requestId:onlineRequestId.current,shippingAddress:address,deliveryZone:review.zone,
          items:cart.map(item=>({variant_id:item.variantId,quantity:item.quantity})),customerEmail:user?.email,
        }});
        if (error) throw new Error(error.message || "Payment checkout could not start.");
        const gatewayUrl=typeof data?.gatewayUrl==="string"?new URL(data.gatewayUrl):null;
        if (!gatewayUrl || gatewayUrl.protocol!=="https:" || !["sandbox.sslcommerz.com","securepay.sslcommerz.com"].includes(gatewayUrl.hostname))
          throw new Error(typeof data?.error==="string"?data.error:"Payment provider returned an invalid checkout URL.");
        window.location.assign(gatewayUrl.href);
        return;
      }
      const id = demo ? useDemoStore.getState().placeOrder(cart,address,zone.fee_bdt)
        : await placeCodOrder({...review, cart, couponCode: appliedCoupon?.code ?? null}, requestId.current);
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
    <EmptyCatalog
      title="Your bag is empty"
      action={<Button asChild><Link to="/fitora/shop">Explore the collection</Link></Button>}
    >Add a piece to your shopping bag before continuing to checkout.</EmptyCatalog>
  </div>;
  if (!demo && !authLoading && (!user || !user.emailVerified)) return <div className="checkout-page">
    <Link className="checkout-back" to="/fitora/cart"><ArrowLeft size={16} /> Back to shopping bag</Link>
    <div className="page-kicker">Fitora / Checkout</div><h1>Checkout</h1>
    <div className="checkout-panel">
      <h2>{!user ? "Sign in to place your order" : "Verify your email to continue"}</h2>
      <p className="checkout-notice">{!user
        ? "Sign in with a verified Fitora account so your order, inventory reservation, and tracking details stay securely tied to your profile. Your bag is preserved."
        : `Open the verification link sent to ${user.email}, then return to checkout.`}</p>
      <Button asChild><Link to={`/fitora/login?next=${encodeURIComponent("/fitora/checkout")}`}>{!user ? "Sign in to continue" : "Go to sign in"}</Link></Button>
    </div>
  </div>;
  return <div className="checkout-page">
    <Link className="checkout-back" to="/fitora/cart"><ArrowLeft size={16} /> Back to shopping bag</Link>
    <div className="page-kicker">Fitora / Checkout</div><h1>{review ? "Review order" : "Checkout"}</h1>
    <div className="checkout-layout">
      <div className="checkout-panel">
        {review ? <>
          <h2>Delivery details</h2>
          <p>{review.recipient} · {review.phone}</p>
          <p>{review.address}, {review.city}{review.district && ", " + review.district}</p>
          <p>{zone?.label ?? "Delivery zone unavailable"}</p>
          <h2>Payment</h2><p>{review.payment === "cash_on_delivery" ? "Cash on delivery" : "Online payment via SSLCOMMERZ"}</p>
          {review.payment === "cash_on_delivery" && (demo || (supabase && rates.data?.length)) ?
            <><p className="checkout-notice">{demo ? "Local demo only. Use sample details. No real payment or shipment will occur." : "Order totals, stock, and delivery are rechecked securely when you place the order."}</p>
              <Button onClick={placeOrder} disabled={blocked || placingOrder}>{placingOrder ? "Placing order…" : demo ? "Place demo order" : "Place order"}</Button></> :
            review.payment === "online" && !demo && supabase && rates.data?.length && paymentReady.data ? <>
              <p className="checkout-notice">Fitora confirms payment only after validating the provider transaction on the server.</p>
              <Button onClick={placeOrder} disabled={blocked || placingOrder}>{placingOrder ? "Connecting to payment…" : "Continue to secure payment"}</Button>
            </> :
            <div className="checkout-notice" role="status">
              {review.payment === "online" ? "Online checkout is paused until the gateway service and merchant secrets are configured." : "Order submission is not connected."} No order has been placed.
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
            <label className="payment-choice"><input type="radio" value="online" {...register("payment")} disabled={demo||!supabase||rates.isError||!paymentReady.data} /> Online payment · SSLCOMMERZ{demo?" (live checkout only)":!paymentReady.data?" (setup pending)":""}</label>
            <p className="checkout-notice">{demo ? "Cash on delivery creates a local demo order. Online payment is available only for live orders." : rates.isError ? "Live delivery rates are unavailable. Checkout is paused." : "Online payment is validated with the gateway before an order is marked paid."}</p>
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
        {!demo && review?.payment !== "online" && <div className="mt-3 space-y-2">
          <div className="flex gap-2">
            <Input type="text" placeholder="Coupon code" aria-label="Coupon code" value={couponInput}
              onChange={e => setCouponInput(e.target.value.toUpperCase())} disabled={checkingCoupon || !!appliedCoupon} />
            {appliedCoupon ? (
              <Button type="button" variant="outline" size="sm" onClick={() => { setAppliedCoupon(null); setCouponInput(""); setCouponError(""); }}>Remove</Button>
            ) : (
              <Button type="button" variant="outline" size="sm" disabled={checkingCoupon || !couponInput.trim()} onClick={() => void applyCoupon()}>
                {checkingCoupon ? "…" : "Apply"}
              </Button>
            )}
          </div>
          {appliedCoupon && <p className="checkout-notice" role="status">{appliedCoupon.message}</p>}
          {couponError && <p className="checkout-error" role="alert">{couponError}</p>}
        </div>}
        {discount > 0 && <div className="checkout-summary-line"><span>Discount ({appliedCoupon?.code})</span><strong>-{formatBdt(discount)}</strong></div>}
        <div className="checkout-summary-line"><span>Delivery</span><strong>{zone ? formatBdt(zone.fee_bdt) : "At review"}</strong></div>
        {zone && <div className="checkout-summary-line checkout-total"><span>Estimated total</span><strong>{formatBdt(Math.max(0, subtotal - discount) + zone.fee_bdt)}</strong></div>}
        {demo && <p className="checkout-notice">Illustrative delivery rates for this local demo.</p>}
        {!demo && rates.isError && <p className="checkout-notice">Live delivery rates are unavailable. No illustrative rate will be used for an order.</p>}
        {availability.failed && <p className="checkout-notice">Stock couldn’t be refreshed. Prices and availability may have changed.</p>}
        {blocked && <p className="checkout-error" role="alert">Update unavailable items in your bag before continuing.</p>}
      </aside>
    </div>
  </div>;
}

