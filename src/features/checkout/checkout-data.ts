import { supabase } from "@/lib/supabase";
import type { CartLine } from "@/stores/shopping";

export type DeliveryZone = { code: string; label: string; fee_bdt: number };
// Illustrative rates for the checkout preview when no database is connected.
export const previewZones: DeliveryZone[] = [
  { code: "dhaka", label: "Dhaka city", fee_bdt: 70 },
  { code: "outside-dhaka", label: "Outside Dhaka", fee_bdt: 130 },
];
export async function fetchDeliveryZones(signal: AbortSignal): Promise<DeliveryZone[]> {
  if (!supabase) throw new Error("Delivery rates are unavailable");
  const { data, error } = await supabase.from("delivery_zones").select("code,label,fee_bdt").order("fee_bdt").abortSignal(signal);
  if (error) throw error;
  return data ?? [];
}

export async function placeCodOrder(input: {
  recipient: string; phone: string; address: string; city: string; district: string;
  zone: string; cart: CartLine[]; couponCode?: string | null;
}, requestId: string): Promise<string> {
  if (!supabase) throw new Error("Checkout service is unavailable.");
  if (!input.cart.length || input.cart.length > 50) throw new Error("Your cart is empty or too large.");
  const { error: profileError } = await supabase.rpc("fitora_ensure_profile");
  if (profileError) throw new Error("Your account could not be prepared for checkout. Please sign in again.");
  const shippingAddress = {
    recipient_name: input.recipient.trim(), phone: input.phone.trim(),
    address_line: input.address.trim(), city: input.city.trim(), district: input.district.trim() || null,
  };
  const items = input.cart.map(line => ({ variant_id: line.variantId, quantity: line.quantity }));
  const cleanCoupon = input.couponCode?.trim().toUpperCase() || "";
  const { data, error } = cleanCoupon
    ? await supabase.rpc("fitora_create_cod_order_with_coupon", {
        p_request_id: requestId,
        p_shipping_address: shippingAddress,
        p_delivery_zone: input.zone,
        p_items: items,
        p_coupon_code: cleanCoupon,
      })
    : await supabase.rpc("fitora_create_cod_order_once", {
        p_request_id: requestId,
        p_shipping_address: shippingAddress,
        p_delivery_zone: input.zone,
        p_items: items,
      });
  if (error) throw new Error(error.message || "Could not place your order.");
  if (!data) throw new Error("The order service returned no confirmation.");
  return data;
}
